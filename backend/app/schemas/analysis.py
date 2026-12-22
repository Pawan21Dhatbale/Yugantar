"""Pydantic schemas for deterministic skill-gap analysis."""

from typing import Literal

from pydantic import BaseModel, Field

ActionBucket = Literal["met", "verify", "learn", "learn_and_verify"]


class SkillGapInput(BaseModel):
    skill_id: str
    skill_name: str
    required_level: float = Field(ge=0, le=5)
    current_level: float = Field(ge=0, le=5)
    importance_weight: float = Field(default=1.0, ge=0, le=5)
    confidence: float = Field(default=1.0, ge=0, le=1)
    unlock_weight: float = Field(default=1.0, ge=1, le=5)
    unlock_count: int = Field(default=0, ge=0)
    verification_status: str = "unverified"
    discrepancy_flag: bool = False
    discrepancy_note: str | None = None


class SkillGapRequest(BaseModel):
    target_role: str
    skills: list[SkillGapInput]


class SkillGapItem(BaseModel):
    skill_id: str
    skill_name: str
    required_level: float
    current_level: float
    effective_level: float
    gap: float  # alias for learning_gap (kept for backwards compatibility)
    raw_gap: float
    learning_gap: float
    importance_weight: float
    confidence: float
    unlock_weight: float
    unlock_count: int
    priority_score: float  # alias for learning_priority
    learning_priority: float
    verification_priority: float
    action_bucket: ActionBucket
    verification_status: str
    discrepancy_flag: bool = False
    discrepancy_note: str | None = None
    explanation: str


class SkillGapResponse(BaseModel):
    target_role: str
    role_id: str | None = None
    items: list[SkillGapItem]
    total_gap: float
    total_learning_gap: float
    claimed_readiness: float
    verified_readiness: float
    unverified_count: int
    met_count: int
    next_best_action: dict | None = None
