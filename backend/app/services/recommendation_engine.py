from __future__ import annotations

from typing import Any


def _suggest_project(skill: dict[str, Any], occupation_label: str) -> str:
    label = skill["preferred_label"]
    skill_type = (skill.get("skill_type") or "").lower()
    if skill.get("is_digital"):
        return (
            f"Build a focused hands-on mini-project applying '{label}' in a {occupation_label} "
            "workflow, publish the code to GitHub, and submit the repo as verifiable evidence."
        )
    if skill_type == "knowledge":
        return (
            f"Create structured revision notes and complete a small applied case study "
            f"demonstrating '{label}' concepts relevant to {occupation_label}."
        )
    return (
        f"Document a practical exercise or team task showing how you applied '{label}' "
        f"in a real scenario relevant to {occupation_label}."
    )


def build_learning_roadmap(
    occupation_label: str,
    missing_essential: list[dict[str, Any]],
    missing_optional: list[dict[str, Any]],
    resource_links_by_label: dict[str, list[dict[str, str]]] | None = None,
) -> list[dict[str, Any]]:
    """Build a prioritized learning sequence strictly grounded in ESCO skill data.

    - Missing ESSENTIAL skills are always prioritized before OPTIONAL skills.
    - Never fabricates course URLs; includes external links only when supplied from Supabase.
    - Clearly distinguishes ESCO requirement descriptions from practice project suggestions.
    """
    links_map = resource_links_by_label or {}
    roadmap: list[dict[str, Any]] = []

    def _add_items(items: list[dict[str, Any]], priority_tier: str, start_order: int) -> None:
        # Sort foundational knowledge & digital skills earlier inside the same priority tier.
        ordered = sorted(
            items,
            key=lambda s: (
                0 if s.get("skill_type") == "knowledge" else 1,
                0 if s.get("is_digital") else 1,
                s["preferred_label"].lower(),
            ),
        )
        for idx, skill in enumerate(ordered, start=start_order):
            label = skill["preferred_label"]
            relation = "essential" if priority_tier == "essential" else "optional"
            why = (
                f"Classified by ESCO as an ESSENTIAL {skill.get('skill_type', 'skill')} "
                f"for '{occupation_label}'."
                if relation == "essential"
                else f"Classified by ESCO as an OPTIONAL {skill.get('skill_type', 'skill')} "
                f"that strengthens your profile for '{occupation_label}'."
            )
            if skill.get("description"):
                why = f"{why} {skill['description']}"
            real_links = links_map.get(label.lower(), [])
            roadmap.append(
                {
                    "step_order": idx,
                    "skill_uri": skill["uri"],
                    "skill_name": label,
                    "relation_type": relation,
                    "skill_type": skill.get("skill_type") or "uncategorized",
                    "reuse_level": skill.get("reuse_level") or "unspecified",
                    "is_digital": bool(skill.get("is_digital")),
                    "why_important": why,
                    "learning_phase": (
                        "Phase 1: Core Essentials"
                        if relation == "essential" and skill.get("skill_type") == "knowledge"
                        else "Phase 2: Applied Essentials"
                        if relation == "essential"
                        else "Phase 3: Optional Differentiators"
                    ),
                    "suggested_project": _suggest_project(skill, occupation_label),
                    "related_skills": [r["preferred_label"] for r in (skill.get("related_skills") or [])[:4]],
                    "learning_resources": real_links,
                    "resource_note": (
                        None
                        if real_links
                        else "ESCO provides occupational skill standards, not course URLs. Add curated resources in Supabase learning_resources to link them here."
                    ),
                }
            )

    _add_items(missing_essential, "essential", 1)
    _add_items(missing_optional, "optional", len(missing_essential) + 1)
    return roadmap
