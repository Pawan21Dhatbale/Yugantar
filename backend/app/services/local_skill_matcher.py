"""Deterministic local skill phrase matcher (for local prototype mode without API keys).

Matches canonical skill names and aliases using word-boundary regexes and keeps
the matching snippet as source provenance. Used as a clean fallback when
GEMINI_API_KEY is not configured.
"""

from __future__ import annotations

import re
from typing import Any


def match_skills_in_text(
    text: str,
    catalogue: list[dict[str, Any]],
    *,
    mode: str = "resume",
) -> list[dict[str, Any]]:
    """Extract canonical skills mentioned in raw text with verbatim source excerpts."""
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    if not cleaned:
        return []

    lowered = cleaned.lower()
    found: dict[str, dict[str, Any]] = {}

    for skill in catalogue:
        sid = str(skill["id"])
        candidates = [skill["canonical_name"], *(skill.get("aliases") or [])]
        # Prefer longest phrases first so "PostgreSQL" beats "SQL"
        candidates = sorted({c.strip() for c in candidates if c and c.strip()}, key=len, reverse=True)

        for phrase in candidates:
            pattern = r"(?<![A-Za-z0-9_])" + re.escape(phrase.lower()) + r"(?![A-Za-z0-9_])"
            match = re.search(pattern, lowered)
            if not match:
                continue
            start = max(0, match.start() - 45)
            end = min(len(cleaned), match.end() + 55)
            excerpt = cleaned[start:end].strip()

            if mode == "job_description":
                # Estimate required level from surrounding JD strength words
                window = lowered[max(0, match.start() - 40):min(len(lowered), match.end() + 40)]
                if any(w in window for w in ["strong", "expert", "deep", "must", "required", "core", "proficient"]):
                    level_hint = 4.0
                    importance = 2.0
                    req_type = "must_have"
                elif any(w in window for w in ["plus", "bonus", "preferred", "nice", "familiar"]):
                    level_hint = 2.5
                    importance = 1.0
                    req_type = "nice_to_have"
                else:
                    level_hint = 3.5
                    importance = 1.5
                    req_type = "good_to_have"
            else:
                # Resume claim hint — still unverified and confidence-capped <= 0.30!
                window = lowered[max(0, match.start() - 50):min(len(lowered), match.end() + 50)]
                if any(w in window for w in ["built", "developed", "deployed", "intern", "production", "project", "designed"]):
                    level_hint = 3.4
                else:
                    level_hint = 2.6
                importance = 1.0
                req_type = "claim"

            found[sid] = {
                "skill_id": sid,
                "canonical_name": skill["canonical_name"],
                "raw_phrase": cleaned[match.start():match.end()],
                "category": skill.get("category", "technical"),
                "source_excerpt": excerpt,
                "level_hint": level_hint,
                "importance_weight": importance,
                "requirement_type": req_type,
            }
            break

    return list(found.values())
