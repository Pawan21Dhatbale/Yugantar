from pydantic import BaseModel, Field

class SkillCreate(BaseModel):
    canonical_name: str = Field(min_length=1, max_length=120)
    category: str = Field(default="technical", max_length=60)
    aliases: list[str] = []

class SkillRead(SkillCreate):
    id: str
