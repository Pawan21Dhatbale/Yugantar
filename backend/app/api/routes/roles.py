"""Target job roles and requirements routes."""

import logging

from fastapi import APIRouter, HTTPException, status

from app.core.config import settings
from app.core.demo_store import demo_store
from app.integrations.supabase_client import get_supabase_admin, is_supabase_configured
from app.schemas.role import (
    JobRequirementRead,
    JobRoleListResponse,
    JobRoleRead,
    JobRoleRequirementsResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/", response_model=JobRoleListResponse)
async def list_roles():
    """List available target job roles from Supabase or local prototype store."""
    if not is_supabase_configured():
        if settings.demo_mode:
            items = [JobRoleRead(**row) for row in demo_store.roles]
            return JobRoleListResponse(
                items=items,
                count=len(items),
                configured=True,
                message="Local prototype mode (curated roles + any custom JDs you paste).",
            )
        return JobRoleListResponse(
            items=[],
            count=0,
            configured=False,
            message="Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )

    try:
        client = get_supabase_admin()
        resp = (
            client.table("job_roles")
            .select("id, title, normalized_title, department_id, description, source_name, source_url")
            .order("title")
            .execute()
        )
        items = [JobRoleRead(**row) for row in (resp.data or [])]
        return JobRoleListResponse(items=items, count=len(items), configured=True)
    except Exception as exc:
        logger.exception("Failed to list job roles")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not fetch job roles from database.",
        ) from exc


@router.get("/{role_id}/requirements", response_model=JobRoleRequirementsResponse)
async def get_role_requirements(role_id: str):
    """Fetch a single job role along with all of its canonical skill requirements."""
    if not is_supabase_configured():
        if settings.demo_mode:
            role_row = demo_store.get_role(role_id)
            if not role_row:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Job role '{role_id}' not found.",
                )
            skills_map = demo_store.skills_by_id()
            requirements = [
                JobRequirementRead(
                    id=req["id"],
                    job_role_id=req["job_role_id"],
                    skill_id=req["skill_id"],
                    skill_name=skills_map.get(req["skill_id"], {}).get("canonical_name", req["skill_id"]),
                    skill_category=skills_map.get(req["skill_id"], {}).get("category", "technical"),
                    required_level=float(req["required_level"]),
                    importance_weight=float(req["importance_weight"]),
                    requirement_type=req["requirement_type"],
                    source_excerpt=req.get("source_excerpt"),
                )
                for req in demo_store.get_role_requirements(role_id)
            ]
            requirements.sort(key=lambda r: r.importance_weight, reverse=True)
            return JobRoleRequirementsResponse(
                role=JobRoleRead(**role_row),
                requirements=requirements,
                count=len(requirements),
            )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )

    try:
        client = get_supabase_admin()
        role_resp = (
            client.table("job_roles")
            .select("id, title, normalized_title, department_id, description, source_name, source_url")
            .eq("id", role_id)
            .maybe_single()
            .execute()
        )
        if not role_resp or not role_resp.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Job role '{role_id}' not found.",
            )

        req_resp = (
            client.table("job_requirements")
            .select(
                "id, job_role_id, skill_id, required_level, importance_weight, "
                "requirement_type, source_excerpt, skills(canonical_name, category)"
            )
            .eq("job_role_id", role_id)
            .execute()
        )
        requirements: list[JobRequirementRead] = []
        for row in req_resp.data or []:
            skill_meta = row.get("skills") or {}
            requirements.append(
                JobRequirementRead(
                    id=row["id"],
                    job_role_id=row["job_role_id"],
                    skill_id=row["skill_id"],
                    skill_name=skill_meta.get("canonical_name"),
                    skill_category=skill_meta.get("category"),
                    required_level=float(row["required_level"]),
                    importance_weight=float(row["importance_weight"]),
                    requirement_type=row["requirement_type"],
                    source_excerpt=row.get("source_excerpt"),
                )
            )
        requirements.sort(key=lambda r: r.importance_weight, reverse=True)
        return JobRoleRequirementsResponse(
            role=JobRoleRead(**role_resp.data),
            requirements=requirements,
            count=len(requirements),
        )
    except HTTPException:
        raise
    except Exception as exc:
        logger.exception("Failed to fetch requirements for role %s", role_id)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not fetch job role requirements from database.",
        ) from exc
