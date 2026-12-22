"""Simple local login, custom skills, and college subject management routes.

Used in local mode (no Supabase login required) so Student and Faculty roles
stay clearly separated while saving real entries per student.
"""

from __future__ import annotations

import re
from typing import Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field

from app.core.demo_store import demo_store

router = APIRouter()


class LocalLoginRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: str = Field(default="", max_length=120)
    role: Literal["student", "faculty"]


class AddCustomSkillRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    category: str = "technical"
    description: str = ""


class AddCourseRequest(BaseModel):
    code: str = Field(min_length=2, max_length=20)
    title: str = Field(min_length=2, max_length=120)
    semester: int = Field(default=5, ge=1, le=8)
    outcomes: dict[str, float] = Field(default_factory=dict)


@router.post("/login")
async def local_login(payload: LocalLoginRequest):
    base = (payload.email.strip().lower() or payload.name.strip().lower())
    slug = re.sub(r"[^a-z0-9]+", "-", base).strip("-") or "user"
    user_id = f"{payload.role}-{slug}"
    user = demo_store.ensure_user(
        user_id,
        name=payload.name.strip(),
        email=payload.email.strip(),
        role=payload.role,
    )
    return {"user": user}


@router.get("/students")
async def list_real_students():
    """Return all real students who have logged in or entered skills."""
    return {"items": demo_store.cohort, "count": len(demo_store.cohort)}


@router.post("/skills")
async def add_custom_skill(payload: AddCustomSkillRequest):
    skill = demo_store.add_custom_skill(payload.name, payload.category, payload.description)
    return {"skill": skill, "message": f"Added skill '{skill['canonical_name']}' to the list."}


@router.get("/courses")
async def list_courses():
    return {"items": demo_store.courses, "count": len(demo_store.courses)}


@router.post("/courses")
async def add_course(payload: AddCourseRequest):
    cleaned_outcomes = {
        sid: max(0.5, min(5.0, float(lvl))) for sid, lvl in payload.outcomes.items() if float(lvl) > 0
    }
    course = demo_store.add_course(payload.code, payload.title, payload.semester, cleaned_outcomes)
    return {"course": course, "message": f"Saved subject {course['code']} — {course['title']}."}


@router.delete("/courses/{course_id}")
async def delete_course(course_id: str):
    if not demo_store.delete_course(course_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    return {"deleted": True}
