from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.auth import is_missing_table_error, require_faculty_or_hod
from app.integrations.supabase_client import get_supabase_admin
from app.schemas.dashboard import UserProfile
from app.schemas.skill import SkillCreate, SkillRead

router = APIRouter()


@router.get("/", response_model=list[SkillRead])
async def list_skills():
    try:
        client = get_supabase_admin()
        res = (
            client.table("skills")
            .select("id, canonical_name, category, aliases, ontology_source, description")
            .order("canonical_name")
            .execute()
        )
        return [
            SkillRead(
                id=row["id"],
                canonical_name=row["canonical_name"],
                category=row.get("category") or "technical",
                aliases=row.get("aliases") or [],
                ontology_source=row.get("ontology_source"),
                description=row.get("description"),
            )
            for row in (res.data or [])
        ]
    except RuntimeError:
        return []
    except Exception as exc:
        if is_missing_table_error(exc):
            return []
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load skills catalogue from Supabase.",
        ) from exc


@router.post("/", response_model=SkillRead, status_code=status.HTTP_201_CREATED)
async def create_skill(
    payload: SkillCreate,
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(require_faculty_or_hod),
):
    _, schema_ready, _ = auth_ctx
    if not schema_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase tables are not created yet. Run the SQL migrations first.",
        )

    client = get_supabase_admin()
    normalized = payload.canonical_name.strip().lower()
    row_in = {
        "canonical_name": payload.canonical_name.strip(),
        "normalized_name": normalized,
        "category": payload.category.strip() or "technical",
        "aliases": payload.aliases,
        "ontology_source": payload.ontology_source,
        "description": payload.description,
    }
    try:
        res = client.table("skills").insert(row_in).execute()
    except Exception as exc:
        if "duplicate" in str(exc).lower() or "23505" in str(exc):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Skill '{payload.canonical_name}' already exists.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save skill to Supabase.",
        ) from exc

    row = res.data[0]
    return SkillRead(
        id=row["id"],
        canonical_name=row["canonical_name"],
        category=row.get("category") or "technical",
        aliases=row.get("aliases") or [],
        ontology_source=row.get("ontology_source"),
        description=row.get("description"),
    )
