"""Manual skill entries, proof list, real GitHub check, and clear-my-data routes."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from fastapi import APIRouter, Header, HTTPException, status
from pydantic import BaseModel, Field

from app.core.constants import SOURCE_CONFIDENCE_CAPS, cap_confidence
from app.core.demo_store import DEMO_USER_ID, demo_store
from app.integrations.github_client import GitHubAPIError
from app.services.github_verifier import sync_github_evidence

router = APIRouter()


def _resolve_student_id(x_user_id: str | None) -> str:
    return (x_user_id or "").strip() or DEMO_USER_ID


class ManualSkillRequest(BaseModel):
    skill_id: str = Field(min_length=1)
    level: float = Field(ge=0.5, le=5.0)
    note: str = Field(default="", max_length=300)
    role_id: str = "role-backend"


class GitHubSyncRequest(BaseModel):
    username: str = Field(min_length=1, max_length=100)
    role_id: str = "role-backend"
    # Honest default: never inject fake repo data unless explicitly requested
    allow_demo_fallback: bool = False


@router.get("/me")
async def get_my_evidence(x_user_id: str | None = Header(default=None)):
    student_id = _resolve_student_id(x_user_id)
    skills_map = demo_store.skills_by_id()
    profiles_map = demo_store.get_student_profiles(student_id)
    profiles = [
        {
            **prof,
            "skill_name": skills_map.get(sid, {}).get("canonical_name", sid),
            "category": skills_map.get(sid, {}).get("category", "technical"),
        }
        for sid, prof in sorted(
            profiles_map.items(),
            key=lambda kv: (kv[1]["effective_level"], kv[1]["proficiency_level"]),
            reverse=True,
        )
    ]

    evidence = [
        {
            **item,
            "skill_name": skills_map.get(item.get("skill_id") or "", {}).get(
                "canonical_name", item.get("skill_id") or "Not matched"
            ),
        }
        for item in demo_store.evidence_items
        if item["student_id"] == student_id
    ]
    return {
        "student_id": student_id,
        "is_demo_data": False,
        "profiles": profiles,
        "evidence_items": evidence,
        "evidence_count": len(evidence),
        "verified_count": sum(1 for e in evidence if e.get("verification_status") == "verified"),
        "partially_verified_count": sum(1 for e in evidence if e.get("verification_status") == "partially_verified"),
        "unverified_count": sum(1 for e in evidence if e.get("verification_status") == "unverified"),
    }


@router.post("/manual")
async def add_manual_skill(payload: ManualSkillRequest, x_user_id: str | None = Header(default=None)):
    student_id = _resolve_student_id(x_user_id)
    skills_map = demo_store.skills_by_id()
    if payload.skill_id not in skills_map:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found.")

    skill_name = skills_map[payload.skill_id]["canonical_name"]
    now = datetime.now(UTC).isoformat()
    cap = SOURCE_CONFIDENCE_CAPS["resume"]

    demo_store.add_or_update_evidence(
        {
            "id": f"ev-{uuid.uuid4().hex[:8]}",
            "student_id": student_id,
            "skill_id": payload.skill_id,
            "source_type": "resume",
            "source_reference": "self-entered",
            "title": f"Added by you: {skill_name} ({payload.level:g}/5)",
            "description": payload.note.strip() or "Self-added skill — take a quick test or link GitHub to prove it.",
            "verification_status": "unverified",
            "claimed_level": payload.level,
            "confidence": cap_confidence("resume", 0.25),
            "metadata": {"entry_type": "manual"},
            "created_at": now,
            "verified_at": None,
        }
    )
    profile = demo_store.recalibrate_skill(student_id, payload.skill_id)
    snapshot = demo_store.record_snapshot(student_id, payload.role_id, f"added_{payload.skill_id}")
    return {
        "profile": profile,
        "new_snapshot": snapshot,
        "message": (
            f"Added {skill_name} ({payload.level:g}/5) as 'Not proven yet' "
            f"(trust starts at {round(profile['confidence'] * 100)}%, max {round(cap * 100)}% without proof)."
        ),
    }


@router.delete("/{evidence_id}")
async def delete_evidence_item(evidence_id: str, role_id: str = "role-backend", x_user_id: str | None = Header(default=None)):
    student_id = _resolve_student_id(x_user_id)
    ok = demo_store.delete_evidence(student_id, evidence_id)
    if not ok:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    if demo_store.get_student_profiles(student_id):
        demo_store.record_snapshot(student_id, role_id, "removed_skill")
    return {"deleted": True, "message": "Removed item and updated your score."}


@router.post("/github/sync")
async def sync_github(payload: GitHubSyncRequest, x_user_id: str | None = Header(default=None)):
    student_id = _resolve_student_id(x_user_id)
    try:
        result = await sync_github_evidence(
            payload.username,
            allow_demo_fallback=payload.allow_demo_fallback,
        )
    except GitHubAPIError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc

    updated_skill_ids = []
    for item in result["evidence_items"]:
        item["student_id"] = student_id
        demo_store.add_or_update_evidence(item)
        if item.get("skill_id"):
            demo_store.recalibrate_skill(student_id, item["skill_id"])
            updated_skill_ids.append(item["skill_id"])

    snapshot = demo_store.record_snapshot(student_id, payload.role_id, f"github_{payload.username}")
    return {
        "mode": result["mode"],
        "username": result["username"],
        "repos_analyzed": result["repos_analyzed"],
        "skills_updated": sorted(set(updated_skill_ids)),
        "message": result["message"],
        "new_snapshot": snapshot,
    }


@router.post("/clear")
async def clear_my_data(x_user_id: str | None = Header(default=None)):
    student_id = _resolve_student_id(x_user_id)
    demo_store.clear_student_data(student_id)
    return {"status": "cleared", "message": "Cleared all of your skills, proof items, and progress history."}
