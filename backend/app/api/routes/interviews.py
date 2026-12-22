"""Turn-based AI / rubric technical mock interview routes."""

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.demo_store import DEMO_USER_ID, demo_store
from app.services.interview_engine import finish_interview, reply_interview, start_interview

router = APIRouter()


def _resolve_student_id(x_user_id: str | None) -> str:
    return (x_user_id or "").strip() or DEMO_USER_ID


class StartInterviewRequest(BaseModel):
    skill_id: str


class ReplyInterviewRequest(BaseModel):
    answer: str = Field(min_length=3, max_length=3000)


class FinishInterviewRequest(BaseModel):
    role_id: str = "role-backend"


@router.post("/start")
async def start_mock_interview(payload: StartInterviewRequest, x_user_id: str | None = Header(default=None)):
    try:
        return start_interview(demo_store, _resolve_student_id(x_user_id), payload.skill_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc


@router.post("/{interview_id}/reply")
async def reply_mock_interview(interview_id: str, payload: ReplyInterviewRequest):
    try:
        return await reply_interview(demo_store, interview_id, payload.answer)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/{interview_id}/finish")
async def finish_mock_interview(interview_id: str, payload: FinishInterviewRequest):
    try:
        return finish_interview(demo_store, interview_id, role_id=payload.role_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
