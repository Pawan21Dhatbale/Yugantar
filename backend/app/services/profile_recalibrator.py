"""Deterministic anti-keyword-stuffing profile recalibrator.

Combines all evidence items (resume, GitHub, coursework, certificate) and active
assessment results (MCQ, coding, technical interview) for a single (student, skill).

Key rules enforced in plain Python (never decided by an LLM):
1. Confidence is strictly capped by the STRONGEST source type present.
   (e.g., 10 duplicate resume bullets STILL cap at confidence <= 0.30.)
2. Independent source types reinforce confidence with diminishing returns:
       combined_conf = min(max_cap, 1 - product(1 - weight_i))
3. Active assessments override contradicting resume claims and record a
   discrepancy flag so students and faculty see honest evidence.
"""

from __future__ import annotations

import math
from datetime import UTC, datetime
from typing import Any

from app.core.constants import SOURCE_CONFIDENCE_CAPS, cap_confidence

# Relative reliability weight when combining skill proficiency estimates
SOURCE_RELIABILITY_WEIGHT: dict[str, float] = {
    "resume": 0.25,
    "certificate": 0.45,
    "coursework": 0.55,
    "project": 0.65,
    "github": 0.80,
    "mcq": 1.25,
    "assessment": 1.25,
    "coding": 1.60,
    "technical_interview": 1.75,
    "interview": 1.75,
    "faculty_review": 1.80,
    "other": 0.20,
}

# Contribution factor toward independent confidence accumulation (per unique source type)
SOURCE_CONF_STRENGTH: dict[str, float] = {
    "resume": 0.22,
    "certificate": 0.35,
    "coursework": 0.40,
    "project": 0.45,
    "github": 0.55,
    "mcq": 0.72,
    "assessment": 0.72,
    "coding": 0.82,
    "technical_interview": 0.88,
    "interview": 0.88,
    "faculty_review": 0.88,
    "other": 0.15,
}


def _days_since(iso_ts: str | None) -> float:
    if not iso_ts:
        return 0.0
    try:
        dt = datetime.fromisoformat(iso_ts)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=UTC)
        delta = (datetime.now(UTC) - dt).total_seconds() / 86400.0
        return max(0.0, delta)
    except ValueError:
        return 0.0


def _recency_decay(iso_ts: str | None, half_life_days: float = 180.0) -> float:
    """Gentle decay so recent evidence counts slightly more than stale evidence."""
    age = _days_since(iso_ts)
    return max(0.55, math.exp(-math.log(2) * (age / half_life_days)))


def aggregate_skill_evidence(
    skill_id: str,
    evidence_items: list[dict[str, Any]],
    assessment_results: list[dict[str, Any]],
) -> dict[str, Any]:
    """Deterministically compute (proficiency_level, confidence, status, discrepancy) for one skill."""
    observations: list[dict[str, Any]] = []
    strongest_resume_claim: float | None = None
    strongest_active_score: float | None = None

    for item in evidence_items:
        if item.get("verification_status") == "rejected":
            continue
        stype = str(item.get("source_type", "other"))
        raw_lvl = item.get("claimed_level")
        if raw_lvl is None:
            raw_lvl = (item.get("metadata") or {}).get("claimed_level_hint", 2.0)
        lvl = max(0.0, min(5.0, float(raw_lvl)))
        conf = cap_confidence(stype, float(item.get("confidence") or SOURCE_CONF_STRENGTH.get(stype, 0.2)))
        observations.append(
            {
                "source_type": stype,
                "level": lvl,
                "confidence": conf,
                "created_at": item.get("created_at"),
                "is_active": stype in {"assessment", "mcq", "coding", "interview", "technical_interview", "faculty_review"},
            }
        )
        if stype == "resume":
            strongest_resume_claim = max(strongest_resume_claim or 0.0, lvl)

    for res in assessment_results:
        stype = str(res.get("assessment_type", "assessment"))
        lvl = max(0.0, min(5.0, float(res.get("proficiency_observed", 0.0))))
        conf = cap_confidence(stype, float(res.get("confidence", 0.75)))
        observations.append(
            {
                "source_type": stype,
                "level": lvl,
                "confidence": conf,
                "created_at": res.get("created_at"),
                "is_active": True,
            }
        )
        strongest_active_score = lvl if strongest_active_score is None else max(strongest_active_score, lvl)

    if not observations:
        return {
            "skill_id": skill_id,
            "proficiency_level": 0.0,
            "claimed_level": 0.0,
            "confidence": 0.0,
            "effective_level": 0.0,
            "verification_status": "unverified",
            "source_types": [],
            "evidence_count": 0,
            "discrepancy_flag": False,
            "discrepancy_note": None,
            "last_assessed_at": None,
        }

    # Combine confidence per UNIQUE source type so duplicate resume bullets don't inflate trust.
    best_conf_by_source: dict[str, float] = {}
    for obs in observations:
        stype = obs["source_type"]
        effective_c = min(obs["confidence"], SOURCE_CONFIDENCE_CAPS.get(stype, 0.25))
        if effective_c > best_conf_by_source.get(stype, 0.0):
            best_conf_by_source[stype] = effective_c

    max_source_cap = max(SOURCE_CONFIDENCE_CAPS.get(st, 0.25) for st in best_conf_by_source)
    complement_product = 1.0
    for c_val in best_conf_by_source.values():
        complement_product *= (1.0 - c_val)
    combined_confidence = round(min(max_source_cap, 1.0 - complement_product), 3)

    # Discrepancy detection: active assessment overrides inflated resume claim
    active_obs = [o for o in observations if o["is_active"]]
    discrepancy_flag = False
    discrepancy_note = None
    last_assessed_at = None

    if active_obs:
        # Sort active assessments newest first
        active_obs_sorted = sorted(active_obs, key=lambda o: o.get("created_at") or "", reverse=True)
        last_assessed_at = active_obs_sorted[0].get("created_at")
        avg_active = sum(o["level"] for o in active_obs_sorted) / len(active_obs_sorted)
        if strongest_resume_claim is not None and (strongest_resume_claim - avg_active) >= 1.25:
            discrepancy_flag = True
            discrepancy_note = (
                f"Resume claimed ~{strongest_resume_claim:.1f}/5, but active verification scored "
                f"{avg_active:.1f}/5. Verified assessment takes priority."
            )
            # Exclude inflated resume claims from overriding verified result
            observations_for_level = active_obs + [
                o for o in observations if o["source_type"] in {"github", "project", "coursework"}
            ]
        else:
            observations_for_level = observations
    else:
        observations_for_level = observations

    weighted_sum = 0.0
    weight_total = 0.0
    for obs in observations_for_level:
        w = SOURCE_RELIABILITY_WEIGHT.get(obs["source_type"], 0.2) * _recency_decay(obs.get("created_at"))
        weighted_sum += obs["level"] * w
        weight_total += w

    proficiency_level = round(max(0.0, min(5.0, weighted_sum / weight_total if weight_total else 0.0)), 2)
    claimed_level = round(max(o["level"] for o in observations), 2)
    effective_level = round(proficiency_level * combined_confidence, 2)

    if any(st in {"mcq", "assessment", "coding", "interview", "technical_interview", "faculty_review"} for st in best_conf_by_source):
        status = "verified"
    elif any(st in {"github", "coursework", "project"} for st in best_conf_by_source):
        status = "partially_verified"
    else:
        status = "unverified"

    return {
        "skill_id": skill_id,
        "proficiency_level": proficiency_level,
        "claimed_level": claimed_level,
        "confidence": combined_confidence,
        "effective_level": effective_level,
        "verification_status": status,
        "source_types": sorted(best_conf_by_source.keys()),
        "evidence_count": len(observations),
        "discrepancy_flag": discrepancy_flag,
        "discrepancy_note": discrepancy_note,
        "last_assessed_at": last_assessed_at,
    }
