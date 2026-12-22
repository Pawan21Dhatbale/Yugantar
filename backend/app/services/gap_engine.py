"""Deterministic skill-gap & readiness intelligence engine.

Fixes the earlier priority bug (`gap * importance * confidence`), which buried
unverified required skills at priority=0.

New transparent formulas (matching `docs/reference/system-architecture.webp`):
  - effective_level       = clamp(current_level * confidence, 0, 5)
  - raw_gap               = max(0, required_level - current_level)
  - learning_gap          = max(0, required_level - effective_level)
  - learning_priority     = importance_weight * learning_gap * unlock_weight
  - verification_priority = importance_weight * (1 - confidence) * max(current_level, required_level * 0.5)

And two overall role readiness percentages (0-100%):
  - claimed_readiness     = weighted average of min(current_level, required_level) / required_level
  - verified_readiness    = weighted average of min(effective_level, required_level) / required_level
"""

from __future__ import annotations

from typing import Any

from app.schemas.analysis import (
    ActionBucket,
    SkillGapInput,
    SkillGapItem,
    SkillGapRequest,
    SkillGapResponse,
)
from app.services.skill_graph import build_skill_graph, get_prereq_unlock_weight


def _classify_bucket(
    *,
    required_level: float,
    current_level: float,
    effective_level: float,
    confidence: float,
) -> ActionBucket:
    if required_level <= 0:
        return "met"
    if effective_level >= required_level * 0.78 and confidence >= 0.55:
        return "met"
    if current_level >= required_level * 0.72 and confidence < 0.55:
        return "verify"
    if confidence < 0.50 and current_level >= 1.5:
        return "learn_and_verify"
    return "learn"


def calculate_skill_gaps(payload: SkillGapRequest, *, role_id: str | None = None) -> SkillGapResponse:
    """Calculate deterministic, explainable gaps and separate learning vs verification priority."""
    items: list[SkillGapItem] = []
    claimed_num = 0.0
    verified_num = 0.0
    denom = 0.0

    for skill in payload.skills:
        effective = round(max(0.0, min(5.0, skill.current_level * skill.confidence)), 2)
        raw_gap = round(max(0.0, skill.required_level - skill.current_level), 2)
        learning_gap = round(max(0.0, skill.required_level - effective), 2)
        unlock_weight = max(1.0, skill.unlock_weight)

        learning_priority = round(skill.importance_weight * learning_gap * unlock_weight, 3)
        verification_priority = round(
            skill.importance_weight * (1.0 - skill.confidence) * max(skill.current_level, skill.required_level * 0.5),
            3,
        )
        bucket = _classify_bucket(
            required_level=skill.required_level,
            current_level=skill.current_level,
            effective_level=effective,
            confidence=skill.confidence,
        )

        # Accumulate weighted role readiness scores
        w = max(0.0, skill.importance_weight)
        if skill.required_level > 0 and w > 0:
            claimed_num += w * min(skill.current_level, skill.required_level)
            verified_num += w * min(effective, skill.required_level)
            denom += w * skill.required_level

        if bucket == "met":
            explanation = (
                f"{skill.skill_name}: proven level {effective:g}/5 meets the job goal of {skill.required_level:g}/5 "
                f"(trust {round(skill.confidence * 100)}%)."
            )
        elif bucket == "verify":
            explanation = (
                f"{skill.skill_name}: you listed {skill.current_level:g}/5, but proof is still low "
                f"({round(skill.confidence * 100)}%). Take a quick quiz, connect GitHub, or try a practice interview to prove it."
            )
        else:
            unlock_note = (
                f" Learning this helps unlock {skill.unlock_count} more skill(s)."
                if skill.unlock_count > 0
                else ""
            )
            explanation = (
                f"{skill.skill_name}: job needs {skill.required_level:g}/5, you have {skill.current_level:g}/5 claimed "
                f"and {effective:g}/5 proven (gap {learning_gap:g}).{unlock_note}"
            )

        items.append(
            SkillGapItem(
                skill_id=skill.skill_id,
                skill_name=skill.skill_name,
                required_level=skill.required_level,
                current_level=skill.current_level,
                effective_level=effective,
                gap=learning_gap,
                raw_gap=raw_gap,
                learning_gap=learning_gap,
                importance_weight=skill.importance_weight,
                confidence=round(skill.confidence, 3),
                unlock_weight=unlock_weight,
                unlock_count=skill.unlock_count,
                priority_score=learning_priority,
                learning_priority=learning_priority,
                verification_priority=verification_priority,
                action_bucket=bucket,
                verification_status=skill.verification_status,
                discrepancy_flag=skill.discrepancy_flag,
                discrepancy_note=skill.discrepancy_note,
                explanation=explanation,
            )
        )

    items.sort(key=lambda item: (item.learning_priority, item.verification_priority), reverse=True)
    claimed_readiness = round((claimed_num / denom) * 100.0, 1) if denom > 0 else 0.0
    verified_readiness = round((verified_num / denom) * 100.0, 1) if denom > 0 else 0.0
    total_gap = round(sum(x.learning_gap for x in items), 2)
    unverified_count = sum(1 for x in items if x.action_bucket in {"verify", "learn_and_verify"})
    met_count = sum(1 for x in items if x.action_bucket == "met")

    next_best_action = None
    verify_candidates = [x for x in items if x.action_bucket in {"verify", "learn_and_verify"}]
    if verify_candidates:
        top_v = max(verify_candidates, key=lambda x: x.verification_priority)
        next_best_action = {
            "type": "verify",
            "skill_id": top_v.skill_id,
            "skill_name": top_v.skill_name,
            "title": f"Take a quick check for {top_v.skill_name}",
            "reason": top_v.explanation,
            "cta_label": f"Check {top_v.skill_name}",
        }
    elif items and items[0].learning_gap > 0:
        top_l = items[0]
        next_best_action = {
            "type": "learn",
            "skill_id": top_l.skill_id,
            "skill_name": top_l.skill_name,
            "title": f"Start with {top_l.skill_name}",
            "reason": top_l.explanation,
            "cta_label": "See study plan",
        }

    return SkillGapResponse(
        target_role=payload.target_role,
        role_id=role_id,
        items=items,
        total_gap=total_gap,
        total_learning_gap=total_gap,
        claimed_readiness=claimed_readiness,
        verified_readiness=verified_readiness,
        unverified_count=unverified_count,
        met_count=met_count,
        next_best_action=next_best_action,
    )


def analyze_student_role(store: Any, student_id: str, role_id: str) -> dict[str, Any]:
    """Run full graph-aware gap analysis for a student against a role inside a store."""
    role = store.get_role(role_id)
    if not role:
        raise ValueError(f"Job role '{role_id}' not found.")

    reqs = store.get_role_requirements(role_id)
    skills_map = store.skills_by_id()
    graph = build_skill_graph(store.skills, store.relationships)

    # Identify missing skills for unlock-weight calculation
    student_profiles = store.get_student_profiles(student_id)
    missing_ids: list[str] = []
    for req in reqs:
        prof = student_profiles.get(req["skill_id"], {})
        eff = float(prof.get("effective_level", 0.0))
        if eff < float(req["required_level"]) * 0.78:
            missing_ids.append(req["skill_id"])

    gap_inputs: list[SkillGapInput] = []
    for req in reqs:
        sid = req["skill_id"]
        prof = student_profiles.get(sid, {})
        unlock_weight = get_prereq_unlock_weight(graph, sid, missing_ids)
        unlock_count = round((unlock_weight - 1.0) / 0.25) if unlock_weight > 1.0 else 0

        gap_inputs.append(
            SkillGapInput(
                skill_id=sid,
                skill_name=skills_map.get(sid, {}).get("canonical_name", sid),
                required_level=float(req["required_level"]),
                current_level=float(prof.get("proficiency_level", 0.0)),
                importance_weight=float(req["importance_weight"]),
                confidence=float(prof.get("confidence", 0.0)),
                unlock_weight=unlock_weight,
                unlock_count=unlock_count,
                verification_status=str(prof.get("verification_status", "unverified")),
                discrepancy_flag=bool(prof.get("discrepancy_flag", False)),
                discrepancy_note=prof.get("discrepancy_note"),
            )
        )

    response = calculate_skill_gaps(SkillGapRequest(target_role=role["title"], skills=gap_inputs), role_id=role_id)
    return response.model_dump()
