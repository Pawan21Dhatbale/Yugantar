"""Email-only domain-based login, custom skills, and college subject routes.

Prototype login rule (plain English):
- Emails ending in a student domain (e.g. `@student.dnyansetu.edu`, `@student.*`)
  automatically enter **Student View**.
- Emails ending in a teacher domain (e.g. `@faculty.dnyansetu.edu`, `@faculty.*`,
  `@teacher.*`) automatically enter **Teacher (Faculty) View**.
- No password or extra form needed for prototyping!
- When Supabase is configured, we also record the email/role mapping in Supabase;
  otherwise we store cleanly in local memory and report `storage: "local_memory"`.
"""

from __future__ import annotations

import logging
import re
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.core.demo_store import demo_store
from app.integrations.supabase_client import get_supabase_admin, is_supabase_configured

logger = logging.getLogger(__name__)
router = APIRouter()

STUDENT_EMAIL_EXAMPLE = "om.patil@student.dnyansetu.edu"
FACULTY_EMAIL_EXAMPLE = "prof.kulkarni@faculty.dnyansetu.edu"

STUDENT_DOMAIN_MARKERS = ("@student.", "@students.")
FACULTY_DOMAIN_MARKERS = ("@faculty.", "@teacher.", "@teachers.", "@staff.")


def detect_role_from_email(email: str) -> Literal["student", "faculty"] | None:
    """Return 'student' or 'faculty' based on the email domain, or None if unrecognized."""
    clean = email.strip().lower()
    if "@" not in clean or "." not in clean.split("@", 1)[1]:
        return None
    if any(marker in clean for marker in STUDENT_DOMAIN_MARKERS):
        return "student"
    if any(marker in clean for marker in FACULTY_DOMAIN_MARKERS):
        return "faculty"
    return None


def name_from_email(email: str) -> str:
    """Turn 'om.patil@student.dnyansetu.edu' into 'Om Patil'."""
    local = email.strip().split("@", 1)[0]
    cleaned = re.sub(r"[._-]+", " ", local).strip()
    if not cleaned:
        return "User"
    return " ".join(part.capitalize() for part in cleaned.split())


class EmailLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=160)


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=160)
    role: Literal["student", "faculty"] = "student"
    department: str | None = Field(default=None, max_length=120)
    roll_number: str | None = Field(default=None, max_length=50)


_BASIC_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class AddCustomSkillRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    category: str = "technical"
    description: str = ""


class AddCourseRequest(BaseModel):
    code: str = Field(min_length=2, max_length=20)
    title: str = Field(min_length=2, max_length=120)
    semester: int = Field(default=5, ge=1, le=8)
    outcomes: dict[str, float] = Field(default_factory=dict)
    department_id: str = Field(default="dept-main", min_length=3, max_length=120)


@router.get("/login-hints")
async def login_hints():
    """Return prototype example emails and accepted domain endings."""
    return {
        "student_example": STUDENT_EMAIL_EXAMPLE,
        "faculty_example": FACULTY_EMAIL_EXAMPLE,
        "student_domains": ["@student.dnyansetu.edu", "@student.<college>.edu"],
        "faculty_domains": ["@faculty.dnyansetu.edu", "@faculty.<college>.edu"],
        "supabase_connected": is_supabase_configured(),
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_user(payload: RegisterRequest):
    """Register a new Student or Teacher account with any valid email address."""
    email = payload.email.strip().lower()
    if not _BASIC_EMAIL_RE.match(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address (for example: rahul.patil@gmail.com).",
        )

    display_name = payload.full_name.strip()
    if len(display_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter your full name.",
        )

    role = payload.role
    slug = re.sub(r"[^a-z0-9]+", "-", email).strip("-") or "user"
    user_id = f"{role}-{slug}"
    user = demo_store.ensure_user(
        user_id,
        name=display_name,
        email=email,
        role=role,
        department=payload.department,
        roll_number=payload.roll_number,
    )

    storage = "local_memory"
    if is_supabase_configured():
        try:
            client = get_supabase_admin()
            client.table("prototype_users").upsert(
                {"email": email, "full_name": display_name, "role": role},
                on_conflict="email",
            ).execute()
            storage = "supabase"
        except Exception as exc:
            logger.warning("Supabase registration sync skipped for %s: %s", email, exc)
            storage = "local_memory_supabase_error"

    return {
        "user": user,
        "role_detected": role,
        "storage": storage,
        "message": f"Welcome, {display_name}! Your {role} account is ready.",
    }


@router.post("/login")
async def email_only_login(payload: EmailLoginRequest):
    email = payload.email.strip().lower()
    existing_user = demo_store.find_user_by_email(email)
    if existing_user:
        role = existing_user["role"]
        display_name = existing_user["name"]
        user = existing_user
    else:
        role = detect_role_from_email(email)
        if role is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    "Email not registered yet. Click 'New Registration' above to register "
                    "with any email, or use a @student.* / @faculty.* email."
                ),
            )
        display_name = name_from_email(email)
        slug = re.sub(r"[^a-z0-9]+", "-", email).strip("-") or "user"
        user_id = f"{role}-{slug}"
        user = demo_store.ensure_user(user_id, name=display_name, email=email, role=role)

    # Best-effort Supabase sync when credentials are configured
    storage = "local_memory"
    if is_supabase_configured():
        try:
            client = get_supabase_admin()
            client.table("prototype_users").upsert(
                {"email": email, "full_name": display_name, "role": role},
                on_conflict="email",
            ).execute()
            storage = "supabase"
        except Exception as exc:
            logger.warning("Supabase profile sync skipped for %s: %s", email, exc)
            storage = "local_memory_supabase_error"

    return {
        "user": user,
        "role_detected": role,
        "storage": storage,
    }


@router.get("/students")
async def list_real_students():
    """Return all real students who have logged in or entered skills."""
    return {"items": demo_store.cohort, "count": len(demo_store.cohort)}


@router.post("/skills")
async def add_custom_skill(payload: AddCustomSkillRequest):
    skill = demo_store.add_custom_skill(payload.name, payload.category, payload.description)
    return {"skill": skill, "message": f"Added skill '{skill['canonical_name']}' to the list."}


@router.get("/courses")
async def list_courses(department_id: str = Query(default="dept-main")):
    items = [
        course
        for course in demo_store.courses
        if course.get("department_id", "dept-main") == department_id
    ]
    return {"items": items, "count": len(items)}


@router.post("/courses")
async def add_course(payload: AddCourseRequest):
    cleaned_outcomes = {
        sid: max(0.5, min(5.0, float(lvl))) for sid, lvl in payload.outcomes.items() if float(lvl) > 0
    }
    course = demo_store.add_course(
        payload.code,
        payload.title,
        payload.semester,
        cleaned_outcomes,
        payload.department_id,
    )
    return {"course": course, "message": f"Saved subject {course['code']} — {course['title']}."}


@router.delete("/courses/{course_id}")
async def delete_course(course_id: str, department_id: str = Query(default="dept-main")):
    if not demo_store.delete_course(course_id, department_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subject not found in this department or it is a protected reference course.",
        )
    return {"deleted": True}
