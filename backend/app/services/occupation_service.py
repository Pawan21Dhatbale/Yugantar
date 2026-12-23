from __future__ import annotations

from typing import Any
from app.services.esco_loader import EscoDataset, get_esco_dataset


def _serialize_skill_requirement(
    skill_uri: str,
    relation_type: str,
    dataset: EscoDataset,
) -> dict[str, Any] | None:
    skill = dataset.skills_by_uri.get(skill_uri)
    if not skill:
        return None
    related = dataset.related_skills_by_skill.get(skill_uri, [])
    related_labels = [
        {
            "skill_uri": rel["skill_uri"],
            "preferred_label": dataset.skills_by_uri[rel["skill_uri"]].preferred_label,
            "relation_type": rel["relation_type"],
        }
        for rel in related[:5]
        if rel["skill_uri"] in dataset.skills_by_uri
    ]
    return {
        "uri": skill.uri,
        "preferred_label": skill.preferred_label,
        "relation_type": relation_type,
        "skill_type": skill.skill_type,
        "reuse_level": skill.reuse_level,
        "description": skill.description,
        "alt_labels": skill.alt_labels[:8],
        "is_digital": skill.is_digital,
        "broader_categories": skill.broader_categories,
        "related_skills": related_labels,
    }


def get_occupation_details(
    occupation_uri: str,
    dataset: EscoDataset | None = None,
) -> dict[str, Any] | None:
    """Return full ESCO occupation metadata with deduplicated essential and optional skills."""
    ds = dataset or get_esco_dataset()
    occ = ds.occupations_by_uri.get(occupation_uri)
    if not occ:
        return None

    essential_uris = ds.essential_skills_by_occ.get(occ.uri, [])
    optional_uris = ds.optional_skills_by_occ.get(occ.uri, [])

    essential_skills = [
        item
        for u in essential_uris
        if (item := _serialize_skill_requirement(u, "essential", ds)) is not None
    ]
    optional_skills = [
        item
        for u in optional_uris
        if (item := _serialize_skill_requirement(u, "optional", ds)) is not None
    ]

    essential_skills.sort(key=lambda s: (0 if s["is_digital"] else 1, s["preferred_label"].lower()))
    optional_skills.sort(key=lambda s: (0 if s["is_digital"] else 1, s["preferred_label"].lower()))

    return {
        "uri": occ.uri,
        "preferred_label": occ.preferred_label,
        "code": occ.code,
        "isco_group": occ.isco_group,
        "description": occ.description,
        "alt_labels": occ.alt_labels,
        "essential_count": len(essential_skills),
        "optional_count": len(optional_skills),
        "total_required_count": len(essential_skills) + len(optional_skills),
        "essential_skills": essential_skills,
        "optional_skills": optional_skills,
    }
