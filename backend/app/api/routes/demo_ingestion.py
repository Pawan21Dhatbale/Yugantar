"""Prototype-mode ingestion endpoints (PDF/text resume & dynamic JD parsing).

Works immediately without Supabase/Gemini keys using PyMuPDF + deterministic alias
matching, and automatically upgrades to Gemini structured extraction if
GEMINI_API_KEY is configured.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, File, Header, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.constants import SOURCE_CONFIDENCE_CAPS, cap_confidence
from app.core.demo_store import DEMO_USER_ID, demo_store
from app.services.document_parser import (
    DocumentValidationError,
    ScannedPDFError,
    extract_pdf_text_from_bytes,
)
from app.services.gap_engine import analyze_student_role
from app.services.local_skill_matcher import match_skills_in_text
from app.services.skill_extractor import extract_skills_from_text
from app.services.skill_normalizer import build_exact_lookup, match_exact_or_alias

logger = logging.getLogger(__name__)
router = APIRouter()


class ResumeTextRequest(BaseModel):
    text: str = Field(min_length=10, max_length=25000)
    filename: str = "pasted_resume.txt"
    role_id: str = "role-backend"


class DemoJDIngestRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    text: str = Field(min_length=15, max_length=25000)
    source_name: str = "Live Pasted Job Description"


async def _extract_and_map(text: str, *, mode: str) -> tuple[list[dict], str]:
    extraction_mode = "local_alias_matcher"
    if settings.is_gemini_configured:
        try:
            extracted = await extract_skills_from_text(
                text,
                document_kind="job_description" if mode == "job_description" else "resume",
            )
            by_name, by_alias = build_exact_lookup(demo_store.skills)
            mapped: list[dict] = []
            seen: set[str] = set()
            for item in extracted:
                matched, _st, _sim = match_exact_or_alias(item.raw_phrase, by_name, by_alias)
                if matched and matched["id"] not in seen:
                    seen.add(matched["id"])
                    lvl = round(max(1.0, min(5.0, item.claimed_level_hint)), 2)
                    mapped.append(
                        {
                            "skill_id": matched["id"],
                            "canonical_name": matched["canonical_name"],
                            "raw_phrase": item.raw_phrase,
                            "category": matched.get("category", item.category),
                            "source_excerpt": item.source_excerpt,
                            "level_hint": lvl,
                            "importance_weight": 2.0 if lvl >= 4.0 else (1.5 if lvl >= 3.0 else 1.0),
                            "requirement_type": "must_have" if lvl >= 3.5 else ("good_to_have" if lvl >= 2.5 else "nice_to_have"),
                        }
                    )
            if mapped:
                return mapped, "gemini_structured"
        except Exception as exc:
            logger.warning("Gemini extraction failed in demo mode; falling back to alias matcher: %s", exc)
    return match_skills_in_text(text, demo_store.skills, mode=mode), extraction_mode


def _record_resume_claims(mapped: list[dict], filename: str, role_id: str, mode: str, student_id: str) -> dict:
    now = datetime.now(UTC).isoformat()
    resume_cap = SOURCE_CONFIDENCE_CAPS["resume"]
    for item in mapped:
        demo_store.add_or_update_evidence(
            {
                "id": f"ev-{uuid.uuid4().hex[:8]}",
                "student_id": student_id,
                "skill_id": item["skill_id"],
                "source_type": "resume",
                "source_reference": filename,
                "title": f"From resume: {item['raw_phrase']}",
                "description": item["source_excerpt"],
                "verification_status": "unverified",
                "claimed_level": item["level_hint"],
                "confidence": cap_confidence("resume", 0.28 if item["level_hint"] >= 3.2 else 0.18),
                "metadata": {"raw_phrase": item["raw_phrase"], "extraction_mode": mode},
                "created_at": now,
                "verified_at": None,
            }
        )
        demo_store.recalibrate_skill(student_id, item["skill_id"])

    snapshot = demo_store.record_snapshot(student_id, role_id, f"resume_{filename[:20]}")
    analysis = analyze_student_role(demo_store, student_id, role_id)
    return {
        "mode": mode,
        "filename": filename,
        "skills_extracted": len(mapped),
        "confidence_cap_applied": resume_cap,
        "skills": mapped,
        "claimed_readiness": analysis["claimed_readiness"],
        "verified_readiness": analysis["verified_readiness"],
        "new_snapshot": snapshot,
        "message": (
            f"Added {len(mapped)} skill(s) from your resume as 'Not proven yet' "
            f"(trust stays under {round(resume_cap * 100)}% until you test or connect GitHub)."
        ),
    }


@router.post("/resume-text")
async def ingest_resume_text(payload: ResumeTextRequest, x_user_id: str | None = Header(default=None)):
    student_id = (x_user_id or "").strip() or DEMO_USER_ID
    mapped, mode = await _extract_and_map(payload.text, mode="resume")
    if not mapped:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No matching skills found in that text. Try listing skills like Python, SQL, React, Git, etc.",
        )
    return _record_resume_claims(mapped, payload.filename, payload.role_id, mode, student_id)


@router.post("/resume")
async def ingest_resume_pdf(
    file: UploadFile = File(...),
    role_id: str = "role-backend",
    x_user_id: str | None = Header(default=None),
):
    student_id = (x_user_id or "").strip() or DEMO_USER_ID
    raw_bytes = await file.read()
    try:
        text = extract_pdf_text_from_bytes(
            raw_bytes,
            filename=file.filename or "resume.pdf",
            content_type=file.content_type,
        )
    except ScannedPDFError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except DocumentValidationError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    mapped, mode = await _extract_and_map(text, mode="resume")
    if not mapped:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="PDF text was read, but no matching skills were found from the skill list.",
        )
    return _record_resume_claims(mapped, file.filename or "resume.pdf", role_id, mode, student_id)


@router.post("/job-description")
async def ingest_job_description_demo(payload: DemoJDIngestRequest, x_user_id: str | None = Header(default=None)):
    student_id = (x_user_id or "").strip() or DEMO_USER_ID
    mapped, mode = await _extract_and_map(payload.text, mode="job_description")
    if not mapped:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No matching skills found in the pasted job posting.",
        )

    requirements = [
        {
            "skill_id": item["skill_id"],
            "required_level": item["level_hint"],
            "importance_weight": item["importance_weight"],
            "requirement_type": item["requirement_type"],
            "source_excerpt": item["source_excerpt"],
        }
        for item in mapped
    ]
    role = demo_store.create_custom_role(
        title=payload.title,
        description=payload.text,
        requirements=requirements,
        source_name=payload.source_name,
        created_by_student_id=student_id,
    )
    analysis = analyze_student_role(demo_store, student_id, role["id"])
    return {
        "mode": mode,
        "role": role,
        "requirements_count": len(requirements),
        "skills": mapped,
        "claimed_readiness": analysis["claimed_readiness"],
        "verified_readiness": analysis["verified_readiness"],
        "message": (
            f"Saved '{role['title']}' with {len(requirements)} required skill(s) and updated your match score."
        ),
    }
