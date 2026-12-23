from typing import Any
from pydantic import BaseModel, Field


class EscoOccupationSummary(BaseModel):
    uri: str
    preferred_label: str
    code: str
    isco_group: str
    description: str
    alt_labels: list[str] = Field(default_factory=list)
    essential_count: int
    optional_count: int
    match_score: int | None = None


class EscoSkillSummary(BaseModel):
    uri: str
    preferred_label: str
    skill_type: str
    reuse_level: str
    description: str
    alt_labels: list[str] = Field(default_factory=list)
    is_digital: bool = False
    broader_categories: list[str] = Field(default_factory=list)
    match_score: int | None = None


class EscoNormalizeRequest(BaseModel):
    skills: list[str] = Field(min_length=1, max_length=100)


class EscoStudentSkillInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    source: str = Field(default="manual", max_length=40)
    proficiency_level: float | None = Field(default=None, ge=0, le=5)
    verification_status: str | None = None


class EscoGapAnalysisRequest(BaseModel):
    occupation_uri: str = Field(min_length=10)
    manual_skills: list[EscoStudentSkillInput] = Field(default_factory=list)
    include_student_profile: bool = True


class EscoSaveTargetRoleRequest(BaseModel):
    occupation_uri: str = Field(min_length=10)
    include_optional: bool = True


class EscoTextExtractRequest(BaseModel):
    text: str = Field(min_length=1, max_length=10000)
    source: str = Field(default="text", max_length=40)


class EscoProjectLinkExtractRequest(BaseModel):
    url: str = Field(min_length=8, max_length=500)


class EscoGapAnalysisResponse(BaseModel):
    occupation: dict[str, Any]
    metrics: dict[str, Any]
    matched_essential: list[dict[str, Any]]
    missing_essential: list[dict[str, Any]]
    matched_optional: list[dict[str, Any]]
    missing_optional: list[dict[str, Any]]
    normalization_details: list[dict[str, Any]]
    unmatched_student_skills: list[dict[str, Any]]
    roadmap: list[dict[str, Any]]
    student_sources_used: dict[str, int]
