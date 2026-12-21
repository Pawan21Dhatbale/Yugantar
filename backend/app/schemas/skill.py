"""Pydantic schemas for canonical skills."""

from pydantic import BaseModel, Field


class SkillCreate(BaseModel):
    canonical_name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="technical", max_length=60)
    aliases: list[str] = Field(default_factory=list)
    ontology_source: str | None = Field(default=None, max_length=60)
    ontology_reference: str | None = Field(default=None, max_length=120)
    description: str | None = None


class SkillRead(SkillCreate):
    id: str
    normalized_name: str | None = None


class SkillListResponse(BaseModel):
    items: list[SkillRead]
    count: int
    configured: bool = True
    message: str | None = None
