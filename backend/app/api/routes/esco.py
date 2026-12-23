from collections import Counter
from typing import Any
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials

from app.core.auth import bearer_scheme, get_current_user, load_user_profile, require_faculty_or_hod
from app.integrations.supabase_client import get_supabase_admin
from app.schemas.dashboard import UserProfile
from app.schemas.esco import (
    EscoGapAnalysisRequest,
    EscoGapAnalysisResponse,
    EscoNormalizeRequest,
    EscoOccupationSummary,
    EscoProjectLinkExtractRequest,
    EscoSaveTargetRoleRequest,
    EscoSkillSummary,
    EscoTextExtractRequest,
)
from app.services.esco_service import get_dataset_stats, search_occupations, search_skills
from app.services.occupation_service import get_occupation_details
from app.services.recommendation_engine import build_learning_roadmap
from app.services.skill_extractor import (
    extract_skills_from_csv,
    extract_skills_from_pdf,
    extract_skills_from_project_link,
    extract_skills_from_text,
)
from app.services.skill_gap_engine import analyze_esco_skill_gap
from app.services.skill_normalizer import normalize_skill

router = APIRouter()


def _optional_auth_profile(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> UserProfile | None:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        return None
    try:
        client = get_supabase_admin()
        user_resp = client.auth.get_user(credentials.credentials)
        user = getattr(user_resp, "user", None)
        if not user:
            return None
        profile, schema_ready = load_user_profile(client, user)
        return profile if schema_ready else None
    except Exception:
        return None


def _load_supabase_student_skills(student_id: str) -> list[dict[str, Any]]:
    """Collect real student skills from Supabase profile, evidence, and assessments."""
    items: list[dict[str, Any]] = []
    try:
        client = get_supabase_admin()
        skills_res = client.table("skills").select("id, canonical_name").execute()
        skill_names = {row["id"]: row["canonical_name"] for row in (skills_res.data or [])}

        # 1. Assessed/mapped student skill profiles
        sp_res = (
            client.table("student_skill_profiles")
            .select("skill_id, proficiency_level, confidence")
            .eq("student_id", student_id)
            .execute()
        )
        for row in sp_res.data or []:
            name = skill_names.get(row.get("skill_id") or "")
            if name:
                items.append(
                    {
                        "name": name,
                        "source": "profile",
                        "proficiency_level": float(row.get("proficiency_level") or 0),
                        "verification_status": "assessed" if float(row.get("confidence") or 0) >= 0.7 else "mapped",
                    }
                )

        # 2. Evidence items (resume, github, certificate, coursework, project, etc.)
        ev_res = (
            client.table("evidence_items")
            .select("skill_id, title, source_type, verification_status")
            .eq("student_id", student_id)
            .execute()
        )
        for row in ev_res.data or []:
            name = skill_names.get(row.get("skill_id") or "")
            if name:
                items.append(
                    {
                        "name": name,
                        "source": row.get("source_type") or "evidence",
                        "proficiency_level": None,
                        "verification_status": row.get("verification_status"),
                    }
                )

        # 3. Completed assessment results
        asmt_res = (
            client.table("assessments")
            .select("id")
            .eq("student_id", student_id)
            .execute()
        )
        asmt_ids = [r["id"] for r in (asmt_res.data or [])]
        if asmt_ids:
            ar_res = (
                client.table("assessment_results")
                .select("assessment_id, skill_id, proficiency_observed")
                .in_("assessment_id", asmt_ids)
                .execute()
            )
            for row in ar_res.data or []:
                name = skill_names.get(row.get("skill_id") or "")
                if name:
                    items.append(
                        {
                            "name": name,
                            "source": "assessment",
                            "proficiency_level": float(row.get("proficiency_observed") or 0),
                            "verification_status": "verified",
                        }
                    )
    except Exception:
        return items
    return items


def _load_resource_links_map() -> dict[str, list[dict[str, str]]]:
    """Load real curated resource links from Supabase learning_resources if any exist."""
    mapping: dict[str, list[dict[str, str]]] = {}
    try:
        client = get_supabase_admin()
        res = (
            client.table("learning_resources")
            .select("title, url, provider, resource_type, metadata")
            .execute()
        )
        for row in res.data or []:
            if not row.get("url"):
                continue
            meta = row.get("metadata") or {}
            skill_label = str(meta.get("skill_name") or "").strip().lower()
            if not skill_label:
                continue
            mapping.setdefault(skill_label, []).append(
                {
                    "title": row["title"],
                    "url": row["url"],
                    "provider": row.get("provider") or "Curated",
                    "type": row.get("resource_type") or "resource",
                }
            )
    except Exception:
        pass
    return mapping


@router.get("/stats")
async def esco_stats():
    try:
        return get_dataset_stats()
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/occupations", response_model=list[EscoOccupationSummary])
async def esco_search_occupations(
    q: str = Query(default=""),
    limit: int = Query(default=20, ge=1, le=100),
):
    try:
        return search_occupations(q, limit=limit)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.get("/occupations/details")
async def esco_occupation_details(uri: str = Query(min_length=10)):
    try:
        details = get_occupation_details(uri)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    if not details:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ESCO occupation URI not found.")
    return details


@router.get("/skills", response_model=list[EscoSkillSummary])
async def esco_search_skills(
    q: str = Query(default=""),
    limit: int = Query(default=25, ge=1, le=100),
    digital_only: bool = Query(default=False),
):
    try:
        return search_skills(q, limit=limit, digital_only=digital_only)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/normalize")
async def esco_normalize_skills(payload: EscoNormalizeRequest):
    try:
        return [normalize_skill(s) for s in payload.skills]
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/extract/text")
async def esco_extract_from_text(payload: EscoTextExtractRequest):
    try:
        return extract_skills_from_text(payload.text, source=payload.source)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/extract/csv")
async def esco_extract_from_csv(file: UploadFile = File(...)):
    filename = file.filename or "skills.csv"
    if not filename.lower().endswith(".csv"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a .csv file.")
    content = await file.read()
    try:
        return extract_skills_from_csv(content, filename=filename)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/extract/pdf")
async def esco_extract_from_pdf(file: UploadFile = File(...)):
    filename = file.filename or "resume.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please upload a .pdf file.")
    content = await file.read()
    try:
        return extract_skills_from_pdf(content, filename=filename)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc


@router.post("/extract/project-link")
async def esco_extract_from_project_link(payload: EscoProjectLinkExtractRequest):
    try:
        return await extract_skills_from_project_link(payload.url)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Failed to fetch repository details from GitHub API.",
        ) from exc


@router.get("/student-sources")
async def esco_student_skill_sources(
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
):
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        return {"schema_ready": False, "skills": [], "sources_count": {}}
    skills = _load_supabase_student_skills(profile.id)
    counts = dict(Counter(item["source"] for item in skills))
    return {"schema_ready": True, "skills": skills, "sources_count": counts}


@router.post("/gap-analysis", response_model=EscoGapAnalysisResponse)
async def esco_gap_analysis(
    payload: EscoGapAnalysisRequest,
    profile: UserProfile | None = Depends(_optional_auth_profile),
):
    combined: list[dict[str, Any]] = [m.model_dump() for m in payload.manual_skills]
    if payload.include_student_profile and profile:
        combined.extend(_load_supabase_student_skills(profile.id))

    try:
        analysis = analyze_esco_skill_gap(payload.occupation_uri, combined)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    resource_links = _load_resource_links_map()
    roadmap = build_learning_roadmap(
        analysis["occupation"]["preferred_label"],
        analysis["missing_essential"],
        analysis["missing_optional"],
        resource_links_by_label=resource_links,
    )
    sources_used = dict(Counter(item["source"] for item in combined))
    return {
        **analysis,
        "roadmap": roadmap,
        "student_sources_used": sources_used,
    }


@router.post("/save-target-role")
async def save_esco_role_to_supabase(
    payload: EscoSaveTargetRoleRequest,
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(require_faculty_or_hod),
):
    """Sync an official ESCO occupation and its essential/optional skills into Supabase."""
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase tables are not ready yet.",
        )

    details = get_occupation_details(payload.occupation_uri)
    if not details:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ESCO occupation URI not found.")

    client = get_supabase_admin()
    # 1. Upsert occupation skills into public.skills keyed by normalized_name
    to_sync = list(details["essential_skills"])
    if payload.include_optional:
        to_sync.extend(details["optional_skills"])

    skill_rows = []
    for sk in to_sync:
        cat = "digital" if sk.get("is_digital") else (sk.get("skill_type") or "technical")
        skill_rows.append(
            {
                "canonical_name": sk["preferred_label"],
                "normalized_name": sk["preferred_label"].strip().lower(),
                "category": cat,
                "aliases": sk.get("alt_labels", [])[:10],
                "ontology_source": "ESCO v1.2.1",
                "ontology_reference": sk["uri"],
                "description": sk.get("description") or None,
            }
        )

    skill_id_by_uri: dict[str, str] = {}
    # Batch upsert in chunks of 100
    for i in range(0, len(skill_rows), 100):
        chunk = skill_rows[i : i + 100]
        res = client.table("skills").upsert(chunk, on_conflict="normalized_name").execute()
        for row in res.data or []:
            if row.get("ontology_reference"):
                skill_id_by_uri[row["ontology_reference"]] = row["id"]

    # 2. Find or create job_role in Supabase
    title = details["preferred_label"]
    norm_title = title.strip().lower()
    existing_role = (
        client.table("job_roles")
        .select("id")
        .eq("normalized_title", norm_title)
        .limit(1)
        .execute()
    )
    if existing_role.data:
        role_id = existing_role.data[0]["id"]
    else:
        role_res = (
            client.table("job_roles")
            .insert(
                {
                    "title": title,
                    "normalized_title": norm_title,
                    "department_id": profile.department_id,
                    "description": details.get("description") or None,
                    "source_name": "ESCO v1.2.1",
                    "source_url": details["uri"],
                }
            )
            .execute()
        )
        role_id = role_res.data[0]["id"]

    # 3. Upsert job_requirements (essential = must_have lvl 4 / weight 4, optional = good_to_have lvl 2.5 / weight 2)
    req_rows = []
    for sk in to_sync:
        sid = skill_id_by_uri.get(sk["uri"])
        if not sid:
            continue
        is_essential = sk["relation_type"] == "essential"
        req_rows.append(
            {
                "job_role_id": role_id,
                "skill_id": sid,
                "required_level": 4.0 if is_essential else 2.5,
                "importance_weight": 4.0 if is_essential else 2.0,
                "requirement_type": "must_have" if is_essential else "good_to_have",
                "source_excerpt": f"ESCO v1.2.1 relation: {sk['relation_type']} ({sk['uri']})",
            }
        )

    for i in range(0, len(req_rows), 100):
        client.table("job_requirements").upsert(
            req_rows[i : i + 100], on_conflict="job_role_id,skill_id"
        ).execute()

    return {
        "job_role_id": role_id,
        "title": title,
        "esco_uri": details["uri"],
        "skills_synced": len(skill_id_by_uri),
        "requirements_synced": len(req_rows),
    }
