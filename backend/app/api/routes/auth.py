from typing import Any
from fastapi import APIRouter, Depends, HTTPException, status
from app.core.auth import get_current_user, is_missing_table_error, load_user_profile
from app.integrations.supabase_client import get_supabase_admin
from app.schemas.dashboard import ProfileUpsertRequest, UserProfile

router = APIRouter()


@router.get("/me", response_model=UserProfile)
async def read_me(
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
):
    profile, _, _ = auth_ctx
    return profile


@router.post("/profile", response_model=UserProfile)
async def upsert_own_profile(
    payload: ProfileUpsertRequest,
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
):
    profile, schema_ready, user = auth_ctx
    if not schema_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Supabase tables are not created yet. Run supabase/migrations/"
                "202612190001_initial_schema.sql and 202612190002_auth_roles_and_faculty_rls.sql "
                "in Supabase SQL Editor."
            ),
        )

    client = get_supabase_admin()
    department_id = profile.department_id
    if payload.department_name and payload.department_name.strip():
        dept_res = (
            client.table("departments")
            .upsert({"name": payload.department_name.strip()}, on_conflict="name")
            .execute()
        )
        if dept_res.data:
            department_id = dept_res.data[0]["id"]

    existing_res = (
        client.table("profiles").select("id, role").eq("id", user.id).limit(1).execute()
    )
    existing = existing_res.data[0] if existing_res.data else None

    if existing:
        # Never allow privilege escalation via profile update.
        updates: dict[str, Any] = {}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip() or None
        if department_id is not None:
            updates["department_id"] = department_id
        if payload.roll_number is not None:
            updates["roll_number"] = payload.roll_number.strip() or None
        if payload.designation is not None:
            updates["designation"] = payload.designation.strip() or None
        if payload.graduation_year is not None:
            updates["graduation_year"] = payload.graduation_year
        if updates:
            try:
                client.table("profiles").update(updates).eq("id", user.id).execute()
            except Exception as exc:
                if is_missing_table_error(exc):
                    raise HTTPException(status_code=503, detail="Profiles table missing.") from exc
                raise
    else:
        insert_row: dict[str, Any] = {
            "id": user.id,
            "email": getattr(user, "email", None),
            "full_name": (payload.full_name or "").strip() or profile.full_name,
            "role": payload.role or profile.role or "student",
            "department_id": department_id,
            "roll_number": (payload.roll_number or "").strip() or profile.roll_number,
            "designation": (payload.designation or "").strip() or profile.designation,
            "graduation_year": payload.graduation_year or profile.graduation_year,
        }
        try:
            client.table("profiles").insert(insert_row).execute()
        except Exception as exc:
            if is_missing_table_error(exc):
                raise HTTPException(status_code=503, detail="Profiles table missing.") from exc
            raise

    updated_profile, _ = load_user_profile(client, user)
    return updated_profile
