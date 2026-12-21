"""Pydantic schemas for target job roles and their skill requirements."""

from typing import Literal

from pydantic import BaseModel, Field

RequirementType = Literal["must_have", "good_to_have", "nice_to_have"]


class JobRoleRead(BaseModel):
    id: str
    title: str
    normalized_title: str
    department_id: str | None = None
    description: str | None = None
    source_name: str | None = None
    source_url: str | None = None


class JobRoleListResponse(BaseModel):
    items: list[JobRoleRead]
    count: int
    configured: bool = True
    message: str | None = None


class JobRequirementRead(BaseModel):
    id: str
    job_role_id: str
    skill_id: str
    skill_name: str | None = None
    skill_category: str | None = None
    required_level: float = Field(ge=0, le=5)
    importance_weight: float = Field(ge=0, le=5)
    requirement_type: RequirementType = "must_have"
    source_excerpt: str | None = None


class JobRoleRequirementsResponse(BaseModel):
    role: JobRoleRead
    requirements: list[JobRequirementRead]
    count: int
