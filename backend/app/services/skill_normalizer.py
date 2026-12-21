"""3-tier canonical skill normalization engine.

Tier 1 (Exact / Alias): deterministic lowercase lookup against `skills.normalized_name`
    and `skills.aliases`. Zero API cost, instant, 100% explainable.
Tier 2 (Semantic Vector Search): Gemini Embeddings (`768`-dim) + Supabase `match_skills`
    pgvector RPC:
      - similarity >= 0.82 -> auto-map (`auto_vector`)
      - 0.65 <= similarity < 0.82 -> flag to `skill_normalization_reviews` (`needs_review`)
Tier 3 (Unmapped): similarity < 0.65 or embeddings unconfigured -> keep raw phrase
    and source provenance in `evidence_items.metadata` (`unmapped`).
"""

import logging
import re
from collections.abc import Awaitable, Callable
from typing import Any

from app.core.constants import (
    NORMALIZATION_AUTO_MAP_THRESHOLD,
    NORMALIZATION_REVIEW_THRESHOLD,
)
from app.schemas.ingestion import ExtractedSkill, NormalizedSkillResult

logger = logging.getLogger(__name__)

EmbedFn = Callable[[list[str]], Awaitable[list[list[float]]]]
VectorMatchFn = Callable[[list[float], float, int], Awaitable[list[dict[str, Any]]]]


def normalize_skill_text(raw: str) -> str:
    """Normalize a skill phrase for deterministic comparison."""
    text = raw.strip().lower()
    text = re.sub(r"\s+", " ", text)
    return text


def build_exact_lookup(
    catalogue: list[dict[str, Any]],
) -> tuple[dict[str, dict[str, Any]], dict[str, dict[str, Any]]]:
    """Build (normalized_name_map, alias_map) dictionaries from canonical DB rows."""
    by_name: dict[str, dict[str, Any]] = {}
    by_alias: dict[str, dict[str, Any]] = {}

    for skill in catalogue:
        norm = normalize_skill_text(skill.get("normalized_name") or skill.get("canonical_name", ""))
        if norm:
            by_name[norm] = skill
        for alias in skill.get("aliases") or []:
            alias_norm = normalize_skill_text(alias)
            if alias_norm and alias_norm not in by_name:
                by_alias[alias_norm] = skill

    return by_name, by_alias


def match_exact_or_alias(
    raw_phrase: str,
    by_name: dict[str, dict[str, Any]],
    by_alias: dict[str, dict[str, Any]],
) -> tuple[dict[str, Any] | None, str | None, float | None]:
    """Run Tier 1 deterministic lookup. Returns (skill_row, status, similarity)."""
    key = normalize_skill_text(raw_phrase)
    if key in by_name:
        return by_name[key], "auto_exact", 1.0
    if key in by_alias:
        return by_alias[key], "auto_alias", 0.98
    return None, None, None


def classify_vector_match(
    best_match: dict[str, Any] | None,
    *,
    auto_threshold: float = NORMALIZATION_AUTO_MAP_THRESHOLD,
    review_threshold: float = NORMALIZATION_REVIEW_THRESHOLD,
) -> tuple[str, str | None, str | None, float | None]:
    """Classify the top pgvector match into `auto_vector`, `needs_review`, or `unmapped`."""
    if not best_match:
        return "unmapped", None, None, None

    similarity = round(float(best_match.get("similarity", 0.0)), 3)
    skill_id = best_match.get("skill_id")
    canonical_name = best_match.get("canonical_name")

    if similarity >= auto_threshold and skill_id:
        return "auto_vector", str(skill_id), canonical_name, similarity
    if similarity >= review_threshold and skill_id:
        return "needs_review", str(skill_id), canonical_name, similarity
    return "unmapped", None, None, similarity


async def normalize_skills(
    extracted: list[ExtractedSkill],
    catalogue: list[dict[str, Any]],
    *,
    embed_fn: EmbedFn | None = None,
    vector_match_fn: VectorMatchFn | None = None,
) -> list[NormalizedSkillResult]:
    """Map extracted raw skills onto canonical `skills.id` values using the 3-tier pipeline."""
    if not extracted:
        return []

    by_name, by_alias = build_exact_lookup(catalogue)
    results: list[NormalizedSkillResult | None] = [None] * len(extracted)
    pending_vector_indices: list[int] = []

    # Tier 1: Exact and alias matching (no API calls)
    for idx, skill in enumerate(extracted):
        matched, status, sim = match_exact_or_alias(skill.raw_phrase, by_name, by_alias)
        if matched and status:
            results[idx] = NormalizedSkillResult(
                raw_phrase=skill.raw_phrase,
                category=matched.get("category") or skill.category,
                section_type=skill.section_type,
                claimed_level_hint=skill.claimed_level_hint,
                source_excerpt=skill.source_excerpt,
                status=status,  # type: ignore[arg-type]
                canonical_skill_id=str(matched["id"]),
                canonical_name=matched.get("canonical_name"),
                similarity_score=sim,
            )
        else:
            pending_vector_indices.append(idx)

    # Tier 2: Semantic vector search for phrases that missed Tier 1
    if pending_vector_indices and embed_fn is not None and vector_match_fn is not None:
        phrases = [extracted[i].raw_phrase for i in pending_vector_indices]
        try:
            embeddings = await embed_fn(phrases)
            for idx, embedding in zip(pending_vector_indices, embeddings, strict=False):
                skill = extracted[idx]
                try:
                    matches = await vector_match_fn(
                        embedding,
                        NORMALIZATION_REVIEW_THRESHOLD,
                        1,
                    )
                    best = matches[0] if matches else None
                except Exception as exc:
                    logger.warning("pgvector match failed for '%s': %s", skill.raw_phrase, exc)
                    best = None

                status, skill_id, canonical_name, sim = classify_vector_match(best)
                results[idx] = NormalizedSkillResult(
                    raw_phrase=skill.raw_phrase,
                    category=skill.category,
                    section_type=skill.section_type,
                    claimed_level_hint=skill.claimed_level_hint,
                    source_excerpt=skill.source_excerpt,
                    status=status,  # type: ignore[arg-type]
                    canonical_skill_id=skill_id,
                    canonical_name=canonical_name,
                    similarity_score=sim,
                )
        except Exception as exc:
            logger.warning("Embedding step failed; keeping remaining skills unmapped: %s", exc)

    # Tier 3: Preserve any remaining phrases honestly as unmapped
    final_results: list[NormalizedSkillResult] = []
    for idx, item in enumerate(results):
        if item is not None:
            final_results.append(item)
        else:
            skill = extracted[idx]
            final_results.append(
                NormalizedSkillResult(
                    raw_phrase=skill.raw_phrase,
                    category=skill.category,
                    section_type=skill.section_type,
                    claimed_level_hint=skill.claimed_level_hint,
                    source_excerpt=skill.source_excerpt,
                    status="unmapped",
                )
            )

    return final_results
