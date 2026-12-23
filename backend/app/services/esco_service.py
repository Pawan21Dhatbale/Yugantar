from __future__ import annotations

from typing import Any
from app.services.esco_loader import EscoDataset, EscoOccupation, EscoSkill, get_esco_dataset


def _score_text_match(query: str, preferred: str, alt_labels: list[str], description: str) -> int:
    q = query.strip().lower()
    if not q:
        return 1
    pref = preferred.lower()
    if pref == q:
        return 100
    if pref.startswith(q):
        return 85
    q_tokens = [t for t in q.split() if len(t) > 1]
    if q in pref:
        return 75
    for alt in alt_labels:
        alt_l = alt.lower()
        if alt_l == q:
            return 90
        if alt_l.startswith(q):
            return 72
        if q in alt_l:
            return 62
    if q_tokens and all(tok in pref for tok in q_tokens):
        return 68
    if q_tokens:
        for alt in alt_labels:
            alt_l = alt.lower()
            if all(tok in alt_l for tok in q_tokens):
                return 55
    desc_l = description.lower()
    if q_tokens and all(tok in desc_l for tok in q_tokens):
        return 30
    return 0


def get_dataset_stats(dataset: EscoDataset | None = None) -> dict[str, Any]:
    ds = dataset or get_esco_dataset()
    return ds.stats


def get_skill(uri: str, dataset: EscoDataset | None = None) -> EscoSkill | None:
    ds = dataset or get_esco_dataset()
    return ds.skills_by_uri.get(uri)


def get_occupation(uri: str, dataset: EscoDataset | None = None) -> EscoOccupation | None:
    ds = dataset or get_esco_dataset()
    return ds.occupations_by_uri.get(uri)


def search_occupations(
    query: str = "",
    limit: int = 20,
    dataset: EscoDataset | None = None,
) -> list[dict[str, Any]]:
    ds = dataset or get_esco_dataset()
    scored: list[tuple[int, int, str, EscoOccupation]] = []
    q = query.strip()

    for occ in ds.occupations_by_uri.values():
        score = _score_text_match(q, occ.preferred_label, occ.alt_labels, occ.description)
        if score <= 0:
            continue
        ess_count = len(ds.essential_skills_by_occ.get(occ.uri, []))
        scored.append((score, ess_count, occ.preferred_label.lower(), occ))

    scored.sort(key=lambda x: (-x[0], -x[1], x[2]))
    results: list[dict[str, Any]] = []
    for score, ess_count, _, occ in scored[: max(1, min(limit, 100))]:
        opt_count = len(ds.optional_skills_by_occ.get(occ.uri, []))
        results.append(
            {
                "uri": occ.uri,
                "preferred_label": occ.preferred_label,
                "code": occ.code,
                "isco_group": occ.isco_group,
                "description": occ.description,
                "alt_labels": occ.alt_labels[:8],
                "essential_count": ess_count,
                "optional_count": opt_count,
                "match_score": score if q else None,
            }
        )
    return results


def search_skills(
    query: str = "",
    limit: int = 25,
    digital_only: bool = False,
    dataset: EscoDataset | None = None,
) -> list[dict[str, Any]]:
    ds = dataset or get_esco_dataset()
    scored: list[tuple[int, int, str, EscoSkill]] = []
    q = query.strip()

    for skill in ds.skills_by_uri.values():
        if digital_only and not skill.is_digital:
            continue
        score = _score_text_match(q, skill.preferred_label, skill.alt_labels, skill.description)
        if score <= 0:
            continue
        digital_boost = 1 if skill.is_digital else 0
        scored.append((score, digital_boost, skill.preferred_label.lower(), skill))

    scored.sort(key=lambda x: (-x[0], -x[1], x[2]))
    results: list[dict[str, Any]] = []
    for score, _, _, skill in scored[: max(1, min(limit, 100))]:
        results.append(
            {
                "uri": skill.uri,
                "preferred_label": skill.preferred_label,
                "skill_type": skill.skill_type,
                "reuse_level": skill.reuse_level,
                "description": skill.description,
                "alt_labels": skill.alt_labels[:8],
                "is_digital": skill.is_digital,
                "broader_categories": skill.broader_categories,
                "match_score": score if q else None,
            }
        )
    return results
