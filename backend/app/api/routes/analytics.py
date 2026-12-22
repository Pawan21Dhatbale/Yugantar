"""Faculty cohort heatmap and curriculum-drift analytics routes."""

from fastapi import APIRouter, Query

from app.core.config import settings
from app.core.demo_store import demo_store
from app.services.analytics import compute_curriculum_drift, compute_department_heatmap

router = APIRouter()


@router.get("/department/{dept_id}/heatmap")
async def department_heatmap(dept_id: str, role_id: str = Query(default="role-backend")):
    if not settings.is_supabase_configured and settings.demo_mode:
        return compute_department_heatmap(demo_store, dept_id, role_id)
    return {"department_id": dept_id, "role_id": role_id, "is_synthetic_demo_data": False, "skills": [], "heatmap_data": []}


@router.get("/department/{dept_id}/curriculum-drift")
async def department_curriculum_drift(dept_id: str, role_id: str = Query(default="role-backend")):
    if not settings.is_supabase_configured and settings.demo_mode:
        return compute_curriculum_drift(demo_store, dept_id, role_id)
    return {"department_id": dept_id, "role_id": role_id, "is_synthetic_demo_data": False, "items": []}
