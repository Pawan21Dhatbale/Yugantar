from __future__ import annotations

from typing import Any
from app.services.esco_loader import EscoDataset, get_esco_dataset
from app.services.occupation_service import get_occupation_details
from app.services.skill_normalizer import normalize_skill


def _readiness_tier(match_pct: float) -> str:
    if match_pct >= 80:
        return "Strong alignment"
    if match_pct >= 55:
        return "Moderate alignment"
    if match_pct >= 30:
        return "Developing alignment"
    return "Early stage"


def analyze_esco_skill_gap(
    occupation_uri: str,
    student_skills: list[dict[str, Any]],
    dataset: EscoDataset | None = None,
) -> dict[str, Any]:
    """Compare normalized student skills against an ESCO occupation's essential & optional skills.

    Formula:
      Skill Match Percentage = (matched_essential / total_essential) * 100
    Fallback (only if total_essential == 0):
      Skill Match Percentage = (matched_optional / total_optional) * 100
    Optional skills are NEVER counted as essential skills.
    """
    ds = dataset or get_esco_dataset()
    occupation = get_occupation_details(occupation_uri, dataset=ds)
    if not occupation:
        raise ValueError(f"Occupation URI not found in ESCO dataset: {occupation_uri}")

    # Normalize every student skill entry and keep highest-confidence provenance per ESCO URI.
    normalization_details: list[dict[str, Any]] = []
    matched_by_uri: dict[str, dict[str, Any]] = {}
    unmatched_student_skills: list[dict[str, Any]] = []

    for entry in student_skills:
        raw_name = str(entry.get("name") or "").strip()
        if not raw_name:
            continue
        source = str(entry.get("source") or "manual").strip()
        proficiency = entry.get("proficiency_level")
        evidence_status = entry.get("verification_status")
        norm = normalize_skill(raw_name, dataset=ds)
        record = {
            **norm,
            "source": source,
            "proficiency_level": proficiency,
            "verification_status": evidence_status,
        }
        normalization_details.append(record)

        if norm["validated"] and norm["esco_uri"]:
            uri = norm["esco_uri"]
            existing = matched_by_uri.get(uri)
            if existing is None or norm["confidence"] > existing["confidence"]:
                matched_by_uri[uri] = {
                    "raw_skill": raw_name,
                    "source": source,
                    "match_method": norm["match_method"],
                    "confidence": norm["confidence"],
                    "proficiency_level": proficiency,
                    "verification_status": evidence_status,
                }
            elif source not in existing.get("all_sources", []):
                existing.setdefault("all_sources", [existing["source"]]).append(source)
        else:
            unmatched_student_skills.append(record)

    matched_essential: list[dict[str, Any]] = []
    missing_essential: list[dict[str, Any]] = []
    matched_optional: list[dict[str, Any]] = []
    missing_optional: list[dict[str, Any]] = []

    for req in occupation["essential_skills"]:
        hit = matched_by_uri.get(req["uri"])
        if hit:
            sources = hit.get("all_sources") or [hit["source"]]
            matched_essential.append({**req, "matched_from": hit["raw_skill"], "match_method": hit["match_method"], "match_confidence": hit["confidence"], "sources": sources})
        else:
            missing_essential.append(req)

    for req in occupation["optional_skills"]:
        hit = matched_by_uri.get(req["uri"])
        if hit:
            sources = hit.get("all_sources") or [hit["source"]]
            matched_optional.append({**req, "matched_from": hit["raw_skill"], "match_method": hit["match_method"], "match_confidence": hit["confidence"], "sources": sources})
        else:
            missing_optional.append(req)

    essential_total = len(occupation["essential_skills"])
    optional_total = len(occupation["optional_skills"])
    essential_completed = len(matched_essential)
    essential_remaining = len(missing_essential)
    optional_completed = len(matched_optional)
    optional_remaining = len(missing_optional)
    total_missing = essential_remaining + optional_remaining

    if essential_total > 0:
        match_pct = round((essential_completed / essential_total) * 100.0, 1)
        formula_used = (
            f"({essential_completed} matched essential / {essential_total} total essential) × 100 = {match_pct}%"
        )
        formula_mode = "essential_only"
    elif optional_total > 0:
        match_pct = round((optional_completed / optional_total) * 100.0, 1)
        formula_used = (
            "Fallback (occupation has 0 essential skills): "
            f"({optional_completed} matched optional / {optional_total} total optional) × 100 = {match_pct}%"
        )
        formula_mode = "optional_fallback"
    else:
        match_pct = 0.0
        formula_used = "No skill requirements found for this occupation in ESCO."
        formula_mode = "no_requirements"

    return {
        "occupation": {
            "uri": occupation["uri"],
            "preferred_label": occupation["preferred_label"],
            "code": occupation["code"],
            "isco_group": occupation["isco_group"],
            "description": occupation["description"],
            "alt_labels": occupation["alt_labels"][:10],
        },
        "metrics": {
            "skill_match_percentage": match_pct,
            "readiness_tier": _readiness_tier(match_pct),
            "formula_mode": formula_mode,
            "formula_explanation": formula_used,
            "essential_total": essential_total,
            "essential_completed": essential_completed,
            "essential_remaining": essential_remaining,
            "optional_total": optional_total,
            "optional_completed": optional_completed,
            "optional_remaining": optional_remaining,
            "total_missing": total_missing,
            "student_skills_submitted": len(normalization_details),
            "student_skills_validated": len(matched_by_uri),
            "student_skills_unmatched": len(unmatched_student_skills),
        },
        "matched_essential": matched_essential,
        "missing_essential": missing_essential,
        "matched_optional": matched_optional,
        "missing_optional": missing_optional,
        "normalization_details": normalization_details,
        "unmatched_student_skills": unmatched_student_skills,
    }
