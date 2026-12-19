from fastapi import APIRouter
from app.schemas.analysis import SkillGapRequest, SkillGapResponse
from app.services.gap_engine import calculate_skill_gaps
router = APIRouter()

@router.post("/skill-gaps", response_model=SkillGapResponse)
async def skill_gaps(payload: SkillGapRequest):
    return calculate_skill_gaps(payload)
