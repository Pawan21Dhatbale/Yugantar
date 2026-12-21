"""Pydantic schemas for resume, job description, and syllabus ingestion."""

from typing import Literal

from pydantic import BaseModel, Field

SkillSectionType = Literal[
    "skills_list",
    "project",
    "experience",
    "internship",
    "coursework",
    "certification",
    "education",
    "requirement",
    "outcome",
    "other",
]

NormalizationStatus = Literal["auto_exact", "auto_alias", "auto_vector", "needs_review", "unmapped"]


class ExtractedSkill(BaseModel):
    """Untrusted raw skill extracted by Gemini from a resume, JD, or syllabus."""

    raw_phrase: str = Field(min_length=1, max_length=120)
    category: str = Field(default="technical", max_length=60)
    section_type: SkillSectionType = "other"
    claimed_level_hint: float = Field(
        default=2.0,
        ge=0.0,
        le=5.0,
        description="Informational hint only; deterministic Python caps real proficiency/confidence.",
    )
    source_excerpt: str = Field(default="", max_length=400)


class ExtractedSkillList(BaseModel):
    """Wrapper schema passed to Gemini `response_schema` for strict JSON validation."""

    skills: list[ExtractedSkill] = Field(default_factory=list)


class NormalizedSkillResult(BaseModel):
    """Result of 3-tier canonical skill mapping."""

    raw_phrase: str
    category: str
    section_type: SkillSectionType
    claimed_level_hint: float
    source_excerpt: str
    status: NormalizationStatus
    canonical_skill_id: str | None = None
    canonical_name: str | None = None
    similarity_score: float | None = None


class JobDescriptionIngestRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    text: str = Field(min_length=20, max_length=40000)
    department_id: str | None = None
    source_name: str = Field(default="Pasted Job Description", max_length=160)
    source_url: str | None = Field(default=None, max_length=500)


class SyllabusIngestRequest(BaseModel):
    department_id: str
    code: str = Field(min_length=2, max_length=32)
    title: str = Field(min_length=2, max_length=160)
    semester: int | None = Field(default=None, ge=1, le=8)
    syllabus_text: str = Field(min_length=20, max_length=50000)
    source_name: str = Field(default="Uploaded Syllabus", max_length=160)


class IngestionJobStatus(BaseModel):
    job_id: str
    job_type: Literal["resume", "job_description", "syllabus"]
    status: Literal["queued", "processing", "completed", "failed"]
    detail: str | None = None
    summary: dict | None = None


class ResumeIngestResponse(BaseModel):
    job_id: str
    status: str
    filename: str
    storage_path: str | None = None
    extracted_count: int
    mapped_count: int
    review_count: int
    unmapped_count: int
    confidence_cap_applied: float
    skills: list[NormalizedSkillResult]
    message: str


class JobDescriptionIngestResponse(BaseModel):
    role_id: str
    title: str
    extracted_count: int
    mapped_requirements_count: int
    review_count: int
    unmapped_count: int
    recalculation_triggered: bool = False
    skills: list[NormalizedSkillResult]
    message: str


class SyllabusIngestResponse(BaseModel):
    course_id: str
    code: str
    title: str
    extracted_count: int
    mapped_outcomes_count: int
    review_count: int
    unmapped_count: int
    skills: list[NormalizedSkillResult]
    message: str
