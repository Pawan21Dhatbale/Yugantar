"""Skill-gap analysis and readiness history routes (per logged-in student)."""

from fastapi import APIRouter, Header, HTTPException, status

from app.core.config import settings
from app.core.demo_store import DEMO_USER_ID, demo_store
from app.schemas.analysis import SkillGapRequest, SkillGapResponse
from app.services.gap_engine import analyze_student_role, calculate_skill_gaps

router = APIRouter()


def _resolve_student_id(x_user_id: str | None) -> str:
    return (x_user_id or "").strip() or DEMO_USER_ID


@router.post("/skill-gaps", response_model=SkillGapResponse)
async def skill_gaps(payload: SkillGapRequest):
    """Stateless simple skill-gap calculator."""
    return calculate_skill_gaps(payload)


@router.get("/me/{role_id}")
async def my_role_analysis(role_id: str, x_user_id: str | None = Header(default=None)):
    """Compute live gap analysis strictly from the student's entered skills and proof."""
    if not settings.is_supabase_configured and settings.demo_mode:
        student_id = _resolve_student_id(x_user_id)
        try:
            result = analyze_student_role(demo_store, student_id, role_id)
            return {
                **result,
                "student_id": student_id,
                "has_entries": bool(demo_store.get_student_profiles(student_id)),
                "is_demo_data": False,
            }
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="Authenticated Supabase analysis query is not yet wired for this environment.",
    )


@router.get("/history/{role_id}")
async def my_readiness_history(role_id: str, x_user_id: str | None = Header(default=None)):
    """Return real saved progress snapshots for the active student."""
    if not settings.is_supabase_configured and settings.demo_mode:
        student_id = _resolve_student_id(x_user_id)
        snaps = [
            s
            for s in demo_store.readiness_snapshots
            if s["student_id"] == student_id and s["job_role_id"] == role_id
        ]
        return {"role_id": role_id, "is_demo_data": False, "snapshots": snaps}
    return {"role_id": role_id, "is_demo_data": False, "snapshots": []}
