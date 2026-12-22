"""Prerequisite-aware study plan routes (per logged-in student)."""

from fastapi import APIRouter, Header, HTTPException, status

from app.core.config import settings
from app.core.demo_store import DEMO_USER_ID, demo_store
from app.services.recommender import build_role_roadmap

router = APIRouter()


@router.get("/{role_id}")
async def get_roadmap(role_id: str, x_user_id: str | None = Header(default=None)):
    if not settings.is_supabase_configured and settings.demo_mode:
        if not demo_store.get_role(role_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Job role '{role_id}' not found.")
        student_id = (x_user_id or "").strip() or DEMO_USER_ID
        roadmap = build_role_roadmap(demo_store, student_id, role_id)
        return {**roadmap, "is_demo_data": False}
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Supabase roadmap query not configured.",
    )
