"""Adaptive MCQ and Judge0 coding assessment routes."""

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.demo_store import DEMO_USER_ID, demo_store
from app.integrations.judge0_client import Judge0NotConfiguredError, run_submission
from app.services.assessment_engine import complete_mcq_assessment, start_mcq_assessment

router = APIRouter()


def _resolve_student_id(x_user_id: str | None) -> str:
    return (x_user_id or "").strip() or DEMO_USER_ID


class StartMCQRequest(BaseModel):
    skill_id: str


class CompleteMCQRequest(BaseModel):
    answers: dict[str, int]
    role_id: str = "role-backend"


class CodingStartRequest(BaseModel):
    skill_id: str = "python"


class CodingSubmitRequest(BaseModel):
    language: str = "python"
    source_code: str = Field(min_length=1)
    stdin: str = ""
    expected_output: str = ""


@router.post("/mcq/start")
async def start_mcq(payload: StartMCQRequest, x_user_id: str | None = Header(default=None)):
    try:
        return await start_mcq_assessment(demo_store, _resolve_student_id(x_user_id), payload.skill_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{assessment_id}/complete")
async def complete_mcq(assessment_id: str, payload: CompleteMCQRequest):
    try:
        return complete_mcq_assessment(demo_store, assessment_id, payload.answers, role_id=payload.role_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/coding/start")
async def start_coding(payload: CodingStartRequest):
    """Return a sample coding prompt + honest Judge0 configuration status."""
    return {
        "skill_id": payload.skill_id,
        "judge0_configured": settings.is_judge0_configured,
        "title": "Validate Unique Skill Tags (Python)",
        "prompt": (
            "Write a function that reads a comma-separated line of skill tags from stdin, "
            "normalizes them to lowercase trimmed strings, removes duplicates preserving order, "
            "and prints them joined by ', '."
        ),
        "sample_input": "Python,  sql , python, REST APIs, SQL",
        "expected_output": "python, sql, rest apis",
        "starter_code": (
            "import sys\n"
            "line = sys.stdin.read().strip()\n"
            "seen = []\n"
            "for tag in line.split(','):\n"
            "    clean = tag.strip().lower()\n"
            "    if clean and clean not in seen:\n"
            "        seen.append(clean)\n"
            "print(', '.join(seen))\n"
        ),
        "message": (
            "Judge0 is configured; run a submission to confirm the sandbox is reachable."
            if settings.is_judge0_configured
            else "Judge0 is not configured yet (add JUDGE0_API_URL and JUDGE0_API_KEY in backend/.env). Use MCQ or Mock Interview for live scoring today."
        ),
    }


@router.post("/coding/submit")
async def submit_coding(payload: CodingSubmitRequest):
    try:
        result = await run_submission(
            source_code=payload.source_code,
            language=payload.language,
            stdin=payload.stdin,
            expected_output=payload.expected_output,
        )
        return {"configured": True, "result": result}
    except Judge0NotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc
