from pydantic import BaseModel, Field

class SkillGapInput(BaseModel):
    skill_id: str
    skill_name: str
    required_level: float = Field(ge=0, le=5)
    current_level: float = Field(ge=0, le=5)
    importance_weight: float = Field(default=1, ge=0, le=5)
    confidence: float = Field(default=1, ge=0, le=1)

class SkillGapRequest(BaseModel):
    target_role: str
    skills: list[SkillGapInput]

class SkillGapItem(BaseModel):
    skill_id: str
    skill_name: str
    required_level: float
    current_level: float
    gap: float
    importance_weight: float
    confidence: float
    priority_score: float
    explanation: str

class SkillGapResponse(BaseModel):
    target_role: str
    items: list[SkillGapItem]
    total_gap: float
