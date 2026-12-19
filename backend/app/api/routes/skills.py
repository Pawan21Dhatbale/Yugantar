from fastapi import APIRouter
from app.schemas.skill import SkillCreate, SkillRead
router = APIRouter()

@router.get("/", response_model=list[SkillRead])
async def list_skills():
    # Replace with Supabase repository query when persistence is wired.
    return []

@router.post("/", response_model=SkillRead, status_code=201)
async def create_skill(payload: SkillCreate):
    # Validated preview only; deliberately not persisted yet.
    return SkillRead(id="preview", **payload.model_dump())
