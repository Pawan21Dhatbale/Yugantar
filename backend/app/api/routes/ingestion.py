"""Ingestion routes for resumes (PDF), job descriptions, and academic syllabi.

Anti-keyword-stuffing rules enforced here:
- Resume evidence is ALWAYS saved as `verification_status='unverified'`
  and confidence is capped at `<= 0.30` (from `SOURCE_CONFIDENCE_CAPS`).
- Raw extracted phrase and source excerpt are always stored for provenance.
- Uncertain semantic matches (0.65 - 0.82) go to `skill_normalization_reviews`.
- BackgroundTasks handles follow-up profile/snapshot refresh hooks without Redis/Celery.
"""

import logging
import re
import uuid
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile, status

from app.core.auth import AuthenticatedUser, get_current_user, require_role
from app.core.config import settings
from app.core.constants import SOURCE_CONFIDENCE_CAPS, cap_confidence
from app.integrations.gemini_client import (
    GeminiNotConfiguredError,
    GeminiRequestError,
    embed_texts,
)
from app.integrations.supabase_client import get_supabase_admin, is_supabase_configured
from app.schemas.ingestion import (
    IngestionJobStatus,
    JobDescriptionIngestRequest,
    JobDescriptionIngestResponse,
    NormalizedSkillResult,
    ResumeIngestResponse,
    SyllabusIngestRequest,
    SyllabusIngestResponse,
)
from app.services.document_parser import (
    DocumentValidationError,
    ScannedPDFError,
    extract_pdf_text_from_bytes,
)
from app.services.skill_extractor import extract_skills_from_text
from app.services.skill_normalizer import normalize_skill_text, normalize_skills

logger = logging.getLogger(__name__)
router = APIRouter()

# Simple in-memory job status tracker (initial FastAPI BackgroundTasks implementation).
# NOTE: Single-process only — move to a DB table if scaling to multiple backend workers.
_INGESTION_JOBS: dict[str, IngestionJobStatus] = {}


def _safe_filename(name: str) -> str:
    """Strip unsafe characters from uploaded filenames before creating storage paths."""
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", name or "resume.pdf")
    return cleaned[-80:]


def _require_external_services() -> None:
    """Return honest 503 errors if Supabase or Gemini are unconfigured."""
    if not is_supabase_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is unconfigured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )
    if not settings.is_gemini_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Gemini API is unconfigured. Set GEMINI_API_KEY in backend/.env.",
        )


def _fetch_skill_catalogue(client) -> list[dict[str, Any]]:
    resp = client.table("skills").select("id, canonical_name, normalized_name, category, aliases").execute()
    return resp.data or []


async def _vector_match_rpc(
    query_embedding: list[float],
    threshold: float,
    count: int,
) -> list[dict[str, Any]]:
    client = get_supabase_admin()
    resp = client.rpc(
        "match_skills",
        {
            "query_embedding": query_embedding,
            "match_threshold": threshold,
            "match_count": count,
        },
    ).execute()
    return resp.data or []


def _queue_normalization_reviews(
    client,
    normalized_skills: list[NormalizedSkillResult],
    source_context: str,
) -> None:
    """Insert uncertain (0.65 - 0.82) matches into `skill_normalization_reviews`."""
    rows = [
        {
            "raw_phrase": item.raw_phrase,
            "suggested_skill_id": item.canonical_skill_id,
            "similarity_score": item.similarity_score,
            "source_context": source_context,
            "status": "pending",
        }
        for item in normalized_skills
        if item.status == "needs_review"
    ]
    if rows:
        try:
            client.table("skill_normalization_reviews").insert(rows).execute()
        except Exception as exc:
            logger.warning("Could not save normalization review items: %s", exc)


def _count_normalization_buckets(items: list[NormalizedSkillResult]) -> tuple[int, int, int]:
    mapped = sum(1 for x in items if x.status in {"auto_exact", "auto_alias", "auto_vector"})
    review = sum(1 for x in items if x.status == "needs_review")
    unmapped = sum(1 for x in items if x.status == "unmapped")
    return mapped, review, unmapped


def _post_resume_recalibration_task(job_id: str, student_id: str, mapped_count: int) -> None:
    """Background hook executed after resume evidence is saved.

    Workstream 3's `profile_recalibrator` will plug in here to re-aggregate
    `student_skill_profiles` and trigger Workstream 2 readiness snapshots.
    """
    try:
        try:
            from app.services import profile_recalibrator  # type: ignore[attr-defined]

            if hasattr(profile_recalibrator, "recalibrate_student"):
                profile_recalibrator.recalibrate_student(student_id, trigger_event="resume_upload")
        except ImportError:
            logger.info("Profile recalibrator not yet wired; skipping auto-recalibration for %s.", student_id)

        _INGESTION_JOBS[job_id] = IngestionJobStatus(
            job_id=job_id,
            job_type="resume",
            status="completed",
            detail="Resume evidence recorded and queued recalibration check finished.",
            summary={"student_id": student_id, "mapped_count": mapped_count},
        )
    except Exception as exc:
        logger.exception("Background task failed for job %s", job_id)
        _INGESTION_JOBS[job_id] = IngestionJobStatus(
            job_id=job_id,
            job_type="resume",
            status="failed",
            detail=str(exc),
        )


@router.get("/jobs/{job_id}", response_model=IngestionJobStatus)
async def get_ingestion_job_status(
    job_id: str,
    _user: AuthenticatedUser = Depends(get_current_user),
):
    """Check the status of an ingestion background job."""
    job = _INGESTION_JOBS.get(job_id)
    if not job:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Ingestion job '{job_id}' not found.",
        )
    return job


@router.post("/resume", response_model=ResumeIngestResponse, status_code=status.HTTP_201_CREATED)
async def ingest_resume(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Upload a PDF resume, extract & normalize skills, and record unverified evidence."""
    _require_external_services()

    raw_bytes = await file.read()
    filename = _safe_filename(file.filename or "resume.pdf")

    try:
        extracted_text = extract_pdf_text_from_bytes(
            raw_bytes,
            filename=filename,
            content_type=file.content_type,
        )
    except ScannedPDFError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except DocumentValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    job_id = str(uuid.uuid4())
    _INGESTION_JOBS[job_id] = IngestionJobStatus(
        job_id=job_id,
        job_type="resume",
        status="processing",
        detail="Extracting and normalizing skills from resume.",
    )

    client = get_supabase_admin()

    # Upload original PDF to private Supabase Storage (best-effort if bucket not created yet).
    storage_path: str | None = f"{user.user_id}/{job_id}_{filename}"
    try:
        client.storage.from_(settings.supabase_storage_bucket).upload(
            path=storage_path,
            file=raw_bytes,
            file_options={"content-type": "application/pdf"},
        )
    except Exception as exc:
        logger.warning("Private storage upload failed (continuing without file archive): %s", exc)
        storage_path = None

    try:
        extracted_skills = await extract_skills_from_text(extracted_text, document_kind="resume")
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    catalogue = _fetch_skill_catalogue(client)
    normalized = await normalize_skills(
        extracted_skills,
        catalogue,
        embed_fn=embed_texts,
        vector_match_fn=_vector_match_rpc,
    )

    resume_cap = SOURCE_CONFIDENCE_CAPS["resume"]
    evidence_rows = []
    for item in normalized:
        mapped_id = item.canonical_skill_id if item.status in {"auto_exact", "auto_alias", "auto_vector"} else None
        # Resume mentions NEVER prove proficiency — confidence is strictly capped <= 0.30.
        base_confidence = 0.28 if item.section_type in {"project", "experience", "internship"} else 0.18
        evidence_rows.append(
            {
                "student_id": user.user_id,
                "skill_id": mapped_id,
                "source_type": "resume",
                "source_reference": filename,
                "title": f"Resume mention: {item.raw_phrase}",
                "description": item.source_excerpt or f"Mentioned in {item.section_type} section.",
                "storage_path": storage_path,
                "verification_status": "unverified",
                "confidence": cap_confidence("resume", base_confidence),
                "metadata": {
                    "raw_phrase": item.raw_phrase,
                    "section_type": item.section_type,
                    "claimed_level_hint": item.claimed_level_hint,
                    "normalization_status": item.status,
                    "similarity_score": item.similarity_score,
                    "ingestion_job_id": job_id,
                },
            }
        )

    if evidence_rows:
        client.table("evidence_items").insert(evidence_rows).execute()

    _queue_normalization_reviews(client, normalized, source_context=f"resume:{filename}")
    mapped_count, review_count, unmapped_count = _count_normalization_buckets(normalized)

    background_tasks.add_task(_post_resume_recalibration_task, job_id, user.user_id, mapped_count)

    return ResumeIngestResponse(
        job_id=job_id,
        status="processing",
        filename=filename,
        storage_path=storage_path,
        extracted_count=len(normalized),
        mapped_count=mapped_count,
        review_count=review_count,
        unmapped_count=unmapped_count,
        confidence_cap_applied=resume_cap,
        skills=normalized,
        message=(
            f"Recorded {len(evidence_rows)} unverified resume skill mentions "
            f"(confidence capped at {resume_cap}). Verify via GitHub or assessments to raise trust."
        ),
    )


@router.post(
    "/job-description",
    response_model=JobDescriptionIngestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def ingest_job_description(
    payload: JobDescriptionIngestRequest,
    user: AuthenticatedUser = Depends(get_current_user),
):
    """Parse a pasted job description into a `job_role` + `job_requirements`."""
    _require_external_services()

    try:
        extracted_skills = await extract_skills_from_text(payload.text, document_kind="job_description")
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    client = get_supabase_admin()
    catalogue = _fetch_skill_catalogue(client)
    normalized = await normalize_skills(
        extracted_skills,
        catalogue,
        embed_fn=embed_texts,
        vector_match_fn=_vector_match_rpc,
    )

    role_record = {
        "title": payload.title.strip(),
        "normalized_title": normalize_skill_text(payload.title),
        "department_id": payload.department_id or user.department_id,
        "description": payload.text[:1000],
        "source_name": payload.source_name,
        "source_url": payload.source_url,
    }
    role_resp = client.table("job_roles").insert(role_record).execute()
    role_id = role_resp.data[0]["id"]

    # Deduplicate by canonical skill_id (keep highest implied required level)
    req_by_skill: dict[str, dict[str, Any]] = {}
    for item in normalized:
        if item.status not in {"auto_exact", "auto_alias", "auto_vector"} or not item.canonical_skill_id:
            continue
        req_level = round(max(1.0, min(5.0, item.claimed_level_hint)), 2)
        importance = 2.0 if req_level >= 4.0 else (1.5 if req_level >= 3.0 else 1.0)
        req_type = "must_have" if req_level >= 3.5 else ("good_to_have" if req_level >= 2.5 else "nice_to_have")

        existing = req_by_skill.get(item.canonical_skill_id)
        if existing is None or req_level > existing["required_level"]:
            req_by_skill[item.canonical_skill_id] = {
                "job_role_id": role_id,
                "skill_id": item.canonical_skill_id,
                "required_level": req_level,
                "importance_weight": importance,
                "requirement_type": req_type,
                "source_excerpt": item.source_excerpt or f"Extracted from JD: {item.raw_phrase}",
            }

    if req_by_skill:
        client.table("job_requirements").upsert(
            list(req_by_skill.values()),
            on_conflict="job_role_id,skill_id",
        ).execute()

    _queue_normalization_reviews(client, normalized, source_context=f"jd:{payload.title}")
    _, review_count, unmapped_count = _count_normalization_buckets(normalized)

    return JobDescriptionIngestResponse(
        role_id=role_id,
        title=payload.title.strip(),
        extracted_count=len(normalized),
        mapped_requirements_count=len(req_by_skill),
        review_count=review_count,
        unmapped_count=unmapped_count,
        recalculation_triggered=False,
        skills=normalized,
        message=(
            f"Created role '{payload.title.strip()}' with {len(req_by_skill)} canonical skill requirements. "
            "Query /api/v1/analysis/me/{role_id} to run live gap recalculation."
        ),
    )


@router.post(
    "/syllabus",
    response_model=SyllabusIngestResponse,
    status_code=status.HTTP_201_CREATED,
)
async def ingest_syllabus(
    payload: SyllabusIngestRequest,
    _user: AuthenticatedUser = Depends(require_role("faculty", "admin")),
):
    """Ingest a course syllabus (faculty/admin only) into `courses` + `course_outcomes`."""
    _require_external_services()

    try:
        extracted_skills = await extract_skills_from_text(
            payload.syllabus_text,
            document_kind="syllabus",
        )
    except GeminiNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except GeminiRequestError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    client = get_supabase_admin()
    catalogue = _fetch_skill_catalogue(client)
    normalized = await normalize_skills(
        extracted_skills,
        catalogue,
        embed_fn=embed_texts,
        vector_match_fn=_vector_match_rpc,
    )

    course_resp = (
        client.table("courses")
        .upsert(
            {
                "department_id": payload.department_id,
                "code": payload.code.strip().upper(),
                "title": payload.title.strip(),
                "semester": payload.semester,
                "syllabus_text": payload.syllabus_text,
                "source_name": payload.source_name,
            },
            on_conflict="department_id,code",
        )
        .execute()
    )
    course_id = course_resp.data[0]["id"]

    outcomes_by_skill: dict[str, dict[str, Any]] = {}
    for item in normalized:
        if item.status not in {"auto_exact", "auto_alias", "auto_vector"} or not item.canonical_skill_id:
            continue
        coverage = round(max(0.5, min(5.0, item.claimed_level_hint)), 2)
        existing = outcomes_by_skill.get(item.canonical_skill_id)
        if existing is None or coverage > existing["coverage_level"]:
            outcomes_by_skill[item.canonical_skill_id] = {
                "course_id": course_id,
                "skill_id": item.canonical_skill_id,
                "coverage_level": coverage,
                "source_excerpt": item.source_excerpt or f"Syllabus mention: {item.raw_phrase}",
            }

    if outcomes_by_skill:
        client.table("course_outcomes").upsert(
            list(outcomes_by_skill.values()),
            on_conflict="course_id,skill_id",
        ).execute()

    _queue_normalization_reviews(client, normalized, source_context=f"syllabus:{payload.code}")
    _, review_count, unmapped_count = _count_normalization_buckets(normalized)

    return SyllabusIngestResponse(
        course_id=course_id,
        code=payload.code.strip().upper(),
        title=payload.title.strip(),
        extracted_count=len(normalized),
        mapped_outcomes_count=len(outcomes_by_skill),
        review_count=review_count,
        unmapped_count=unmapped_count,
        skills=normalized,
        message=(
            f"Saved syllabus for {payload.code.strip().upper()} with "
            f"{len(outcomes_by_skill)} mapped course outcomes."
        ),
    )
