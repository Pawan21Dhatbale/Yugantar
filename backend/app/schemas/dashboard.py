from typing import Literal
from pydantic import BaseModel, Field
from app.schemas.analysis import SkillGapResponse

UserRole = Literal["student", "faculty", "hod", "admin"]
PortalRole = Literal["student", "faculty", "hod"]


class UserProfile(BaseModel):
    id: str
    email: str | None = None
    full_name: str | None = None
    role: UserRole
    department_id: str | None = None
    department_name: str | None = None
    roll_number: str | None = None
    designation: str | None = None
    graduation_year: int | None = None


class ProfileUpsertRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=120)
    role: PortalRole | None = None
    department_name: str | None = Field(default=None, max_length=120)
    roll_number: str | None = Field(default=None, max_length=50)
    designation: str | None = Field(default=None, max_length=100)
    graduation_year: int | None = Field(default=None, ge=2000, le=2050)


class StudentSkillRow(BaseModel):
    skill_id: str
    skill_name: str
    category: str = "technical"
    proficiency_level: float = Field(ge=0, le=5)
    confidence: float = Field(ge=0, le=1)
    required_level: float | None = Field(default=None, ge=0, le=5)
    importance_weight: float | None = Field(default=None, ge=0, le=5)
    last_assessed_at: str | None = None


class JobRoleSummary(BaseModel):
    id: str
    title: str
    description: str | None = None
    requirement_count: int = 0


class EvidenceItemSummary(BaseModel):
    id: str
    student_id: str
    student_name: str | None = None
    skill_id: str | None = None
    skill_name: str | None = None
    source_type: str
    title: str
    source_reference: str | None = None
    verification_status: str
    confidence: float | None = Field(default=None, ge=0, le=1)
    created_at: str | None = None


class EvidenceCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    source_type: Literal[
        "resume",
        "github",
        "certificate",
        "coursework",
        "assessment",
        "interview",
        "project",
        "faculty_review",
        "other",
    ]
    skill_id: str | None = None
    source_reference: str | None = Field(default=None, max_length=500)
    description: str | None = Field(default=None, max_length=1000)


class EvidenceVerifyRequest(BaseModel):
    verification_status: Literal["unverified", "partially_verified", "verified", "rejected"]
    confidence: float | None = Field(default=None, ge=0, le=1)


class AssessmentSummary(BaseModel):
    id: str
    title: str
    assessment_type: str
    status: str
    started_at: str | None = None
    completed_at: str | None = None
    created_at: str | None = None


class RecommendationSummary(BaseModel):
    id: str
    skill_id: str | None = None
    skill_name: str | None = None
    resource_title: str | None = None
    resource_url: str | None = None
    reason: str
    priority_score: float | None = None
    status: str


class StudentDashboardResponse(BaseModel):
    schema_ready: bool
    profile: UserProfile
    data_status: str
    selected_role: JobRoleSummary | None = None
    available_roles: list[JobRoleSummary] = Field(default_factory=list)
    readiness_score: float | None = None
    skills_mapped_count: int = 0
    evidence_total_count: int = 0
    evidence_verified_count: int = 0
    target_roles_count: int = 0
    skill_items: list[StudentSkillRow] = Field(default_factory=list)
    gap_analysis: SkillGapResponse | None = None
    recent_evidence: list[EvidenceItemSummary] = Field(default_factory=list)
    recent_assessments: list[AssessmentSummary] = Field(default_factory=list)
    recommendations: list[RecommendationSummary] = Field(default_factory=list)


class DepartmentSkillGapRow(BaseModel):
    skill_id: str
    skill_name: str
    category: str = "technical"
    student_count: int = 0
    avg_proficiency: float = 0.0
    avg_confidence: float = 0.0
    target_level: float | None = None
    avg_gap: float | None = None


class FacultyStudentRow(BaseModel):
    id: str
    full_name: str | None = None
    email: str | None = None
    roll_number: str | None = None
    department_name: str | None = None
    graduation_year: int | None = None
    skills_mapped: int = 0
    avg_proficiency: float | None = None
    avg_confidence: float | None = None
    evidence_total: int = 0
    evidence_verified: int = 0


class FacultyDashboardResponse(BaseModel):
    schema_ready: bool
    profile: UserProfile
    data_status: str
    department_name: str | None = None
    total_students: int = 0
    total_skills: int = 0
    total_job_roles: int = 0
    pending_evidence_count: int = 0
    verified_evidence_count: int = 0
    avg_proficiency: float | None = None
    avg_confidence: float | None = None
    department_skill_gaps: list[DepartmentSkillGapRow] = Field(default_factory=list)
    students: list[FacultyStudentRow] = Field(default_factory=list)
    evidence_queue: list[EvidenceItemSummary] = Field(default_factory=list)
    job_roles: list[JobRoleSummary] = Field(default_factory=list)
