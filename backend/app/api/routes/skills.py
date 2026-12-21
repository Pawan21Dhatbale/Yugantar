"""Canonical skills catalogue routes."""

import logging

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.auth import AuthenticatedUser, require_role
from app.core.config import settings
from app.core.demo_store import demo_store
from app.integrations.supabase_client import (
    SupabaseNotConfiguredError,
    get_supabase_admin,
    is_supabase_configured,
)
from app.schemas.skill import SkillCreate, SkillListResponse, SkillRead
from app.services.skill_normalizer import normalize_skill_text

logger = logging.getLogger(__name__)
router = APIRouter()


@router.get("/", response_model=SkillListResponse)
async def list_skills(
    category: str | None = Query(default=None, description="Optional category filter"),
    search: str | None = Query(default=None, description="Optional name substring filter"),
):
    """List canonical skills from Supabase, or local curated demo store in prototype mode."""
    if not is_supabase_configured():
        if settings.demo_mode:
            rows = demo_store.skills
            if category:
                rows = [r for r in rows if r.get("category") == category]
            if search:
                needle = search.strip().lower()
                rows = [r for r in rows if needle in r.get("canonical_name", "").lower()]
            items = [SkillRead(**r) for r in sorted(rows, key=lambda x: x["canonical_name"])]
            return SkillListResponse(
                items=items,
                count=len(items),
                configured=True,
                message="Local prototype mode (curated ESCO/O*NET/SFIA demo catalogue).",
            )
        return SkillListResponse(
            items=[],
            count=0,
            configured=False,
            message="Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )

    try:
        client = get_supabase_admin()
        query = client.table("skills").select(
            "id, canonical_name, normalized_name, category, aliases, "
            "ontology_source, ontology_reference, description"
        )
        if category:
            query = query.eq("category", category)
        if search:
            query = query.ilike("canonical_name", f"%{search.strip()}%")
        resp = query.order("canonical_name").execute()
        rows = resp.data or []
        items = [SkillRead(**row) for row in rows]
        return SkillListResponse(items=items, count=len(items), configured=True)
    except SupabaseNotConfiguredError as exc:
        return SkillListResponse(items=[], count=0, configured=False, message=str(exc))
    except Exception as exc:
        logger.exception("Failed to list canonical skills")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not fetch skills from database.",
        ) from exc


@router.post("/", response_model=SkillRead, status_code=status.HTTP_201_CREATED)
async def create_skill(
    payload: SkillCreate,
    _user: AuthenticatedUser = Depends(require_role("faculty", "admin")),
):
    """Create a canonical skill (faculty/admin only)."""
    if not is_supabase_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase is not configured.",
        )

    normalized_name = normalize_skill_text(payload.canonical_name)
    record = {
        **payload.model_dump(),
        "normalized_name": normalized_name,
    }
    try:
        client = get_supabase_admin()
        resp = client.table("skills").insert(record).execute()
        if not resp.data:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Skill insert returned no data.",
            )
        return SkillRead(**resp.data[0])
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Failed to create skill '%s': %s", payload.canonical_name, exc)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Could not create skill '{payload.canonical_name}'. It may already exist.",
        ) from exc
