from __future__ import annotations

import re
from dataclasses import dataclass, field
from functools import lru_cache
from typing import Any
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.services.esco_loader import EscoDataset, EscoSkill, get_esco_dataset

_PUNCT_RE = re.compile(r"[^a-z0-9+#.\s-]")
_SPACE_RE = re.compile(r"\s+")
_PAREN_RE = re.compile(r"\s*\([^)]*\)\s*")

# Curated normalization hints mapping common student resume phrasing to verified ESCO canonical labels.
# Every target label is verified against the loaded ESCO CSV before assigning a URI.
_VERIFIED_SYNONYMS: dict[str, str] = {
    "python": "python (computer programming)",
    "python programming": "python (computer programming)",
    "core python": "python (computer programming)",
    "dbms": "database management systems",
    "database management": "database management systems",
    "rdbms": "database management systems",
    "ml": "machine learning",
    "machine learning": "machine learning",
    "dl": "deep learning",
    "nlp": "natural language processing",
    "js": "javascript",
    "ts": "typescript",
    "sql": "sql",
    "mysql": "mysql",
    "postgresql": "postgresql",
    "postgres": "postgresql",
    "mongodb": "mongodb",
    "c++": "c++",
    "java": "java (computer programming)",
    "java programming": "java (computer programming)",
    "c#": "c#",
    "html": "use markup languages",
    "html5": "use markup languages",
    "css": "css",
    "dsa": "algorithms",
    "data structures and algorithms": "algorithms",
    "oop": "object-oriented programming",
    "object oriented programming": "object-oriented programming",
    "rest api": "web services",
    "rest apis": "web services",
    "restful apis": "web services",
    "software testing": "software testing",
    "cloud computing": "cloud technologies",
    "data analysis": "data analysis",
    "data visualization": "data visualisation",
    "data visualisation": "data visualisation",
    "cyber security": "cyber security",
    "cybersecurity": "cyber security",
    "network security": "network security",
    "version control": "use version control software",
    "git": "use version control software",
    "github": "use version control software",
    "docker": "container technologies",
    "linux": "linux",
}

_STOP_WORDS = {
    "and", "or", "the", "of", "in", "to", "for", "with", "on", "a", "an",
    "basic", "basics", "advanced", "fundamentals", "introduction", "programming",
    "skills", "skill", "knowledge", "experience", "using", "use",
}


def clean_skill_text(text: str) -> str:
    lowered = text.strip().lower()
    lowered = lowered.replace("&", " and ")
    lowered = _PUNCT_RE.sub(" ", lowered)
    return _SPACE_RE.sub(" ", lowered).strip()


def _strip_parenthetical(text: str) -> str:
    return _SPACE_RE.sub(" ", _PAREN_RE.sub(" ", text)).strip()


def _content_tokens(text: str) -> set[str]:
    cleaned = clean_skill_text(text)
    return {t for t in cleaned.split() if len(t) > 1 and t not in _STOP_WORDS}


@dataclass(slots=True)
class SkillIndex:
    exact_preferred: dict[str, str]
    exact_base_preferred: dict[str, list[str]]
    exact_alt: dict[str, list[str]]
    uris: list[str]
    labels: list[str]
    vectorizer: TfidfVectorizer
    matrix: Any = field(repr=False)


def _build_skill_index(dataset: EscoDataset) -> SkillIndex:
    exact_preferred: dict[str, str] = {}
    exact_base_preferred: dict[str, list[str]] = {}
    exact_alt: dict[str, list[str]] = {}
    uris: list[str] = []
    labels: list[str] = []
    corpus: list[str] = []

    for skill in dataset.skills_by_uri.values():
        pref_clean = clean_skill_text(skill.preferred_label)
        if pref_clean and pref_clean not in exact_preferred:
            exact_preferred[pref_clean] = skill.uri

        base_clean = clean_skill_text(_strip_parenthetical(skill.preferred_label))
        if base_clean:
            exact_base_preferred.setdefault(base_clean, []).append(skill.uri)

        for alt in skill.alt_labels:
            alt_clean = clean_skill_text(alt)
            if alt_clean:
                exact_alt.setdefault(alt_clean, []).append(skill.uri)

        uris.append(skill.uri)
        labels.append(skill.preferred_label)
        alt_joined = " ".join(skill.alt_labels[:6])
        corpus.append(f"{skill.preferred_label} {alt_joined}")

    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        min_df=1,
        max_features=45000,
        sublinear_tf=True,
        token_pattern=r"(?u)\b[a-zA-Z0-9+#.]+\b",
    )
    matrix = vectorizer.fit_transform(corpus)
    return SkillIndex(
        exact_preferred=exact_preferred,
        exact_base_preferred=exact_base_preferred,
        exact_alt=exact_alt,
        uris=uris,
        labels=labels,
        vectorizer=vectorizer,
        matrix=matrix,
    )


@lru_cache(maxsize=1)
def _get_default_index() -> SkillIndex:
    return _build_skill_index(get_esco_dataset())


def _pick_best_skill(uris: list[str], dataset: EscoDataset) -> EscoSkill:
    # Prefer digital skills and shorter/cleaner preferred labels when resolving ambiguous base labels.
    ranked = sorted(
        (dataset.skills_by_uri[u] for u in uris if u in dataset.skills_by_uri),
        key=lambda s: (0 if s.is_digital else 1, 0 if s.skill_type == "knowledge" else 1, len(s.preferred_label)),
    )
    return ranked[0]


def normalize_skill(
    raw_skill: str,
    dataset: EscoDataset | None = None,
    index: SkillIndex | None = None,
    similarity_threshold: float = 0.68,
) -> dict[str, Any]:
    """Normalize a student skill phrase and validate any ESCO URI assignment."""
    ds = dataset or get_esco_dataset()
    idx = index or (_get_default_index() if dataset is None else _build_skill_index(ds))
    raw = (raw_skill or "").strip()
    cleaned = clean_skill_text(raw)

    if not cleaned:
        return {
            "raw_skill": raw_skill,
            "normalized_text": "",
            "matched": False,
            "validated": False,
            "match_method": "empty",
            "confidence": 0.0,
            "esco_uri": None,
            "preferred_label": None,
            "skill_type": None,
            "is_digital": False,
            "candidates": [],
        }

    # 1. Direct ESCO URI supplied
    if raw in ds.skills_by_uri:
        sk = ds.skills_by_uri[raw]
        return _format_match(raw, cleaned, sk, "exact_uri", 1.0, validated=True)

    # 2. Exact canonical preferredLabel match
    if cleaned in idx.exact_preferred:
        sk = ds.skills_by_uri[idx.exact_preferred[cleaned]]
        return _format_match(raw, cleaned, sk, "exact_label", 1.0, validated=True)

    # 3. Curated verified synonym lookup (only if target exists in the loaded ESCO CSV!)
    syn_target = _VERIFIED_SYNONYMS.get(cleaned)
    syn_key = clean_skill_text(syn_target) if syn_target else ""
    if syn_key and syn_key in idx.exact_preferred:
        sk = ds.skills_by_uri[idx.exact_preferred[syn_key]]
        return _format_match(raw, cleaned, sk, "verified_synonym", 0.96, validated=True)

    # 4. Exact altLabel match
    if cleaned in idx.exact_alt:
        sk = _pick_best_skill(idx.exact_alt[cleaned], ds)
        candidates = _candidate_list(idx.exact_alt[cleaned], ds, score=0.92, exclude_uri=sk.uri)
        return _format_match(raw, cleaned, sk, "exact_alt_label", 0.92, validated=True, candidates=candidates)

    # 5. Exact base label match (e.g. "python" -> "Python (computer programming)")
    if cleaned in idx.exact_base_preferred:
        base_matches = idx.exact_base_preferred[cleaned]
        if len(base_matches) == 1:
            sk = ds.skills_by_uri[base_matches[0]]
            return _format_match(raw, cleaned, sk, "base_label", 0.91, validated=True)
        sk = _pick_best_skill(base_matches, ds)
        candidates = _candidate_list(base_matches, ds, score=0.82, exclude_uri=sk.uri)
        # Only auto-validate ambiguous base labels when a digital match clearly leads
        return _format_match(
            raw,
            cleaned,
            sk,
            "base_label_ambiguous",
            0.82,
            validated=sk.is_digital and len([u for u in base_matches if ds.skills_by_uri[u].is_digital]) == 1,
            candidates=candidates,
        )

    # 6. Strip trailing qualifier like "programming" or "skills" and re-check exact maps
    stripped_tokens = [t for t in cleaned.split() if t not in {"programming", "skills", "skill", "language"}]
    stripped = " ".join(stripped_tokens).strip()
    if stripped and stripped != cleaned:
        if stripped in idx.exact_preferred:
            sk = ds.skills_by_uri[idx.exact_preferred[stripped]]
            return _format_match(raw, cleaned, sk, "normalized_label", 0.89, validated=True)
        if stripped in idx.exact_base_preferred and len(idx.exact_base_preferred[stripped]) == 1:
            sk = ds.skills_by_uri[idx.exact_base_preferred[stripped][0]]
            return _format_match(raw, cleaned, sk, "normalized_base_label", 0.87, validated=True)

    # 7. TF-IDF semantic similarity WITH strict token-overlap validation
    # Prevents false positives like "React" -> "chemical reactions" or "Git" -> "digital".
    q_vec = idx.vectorizer.transform([cleaned])
    sims = cosine_similarity(q_vec, idx.matrix).ravel()
    top_indices = sims.argsort()[-5:][::-1]
    query_tokens = _content_tokens(cleaned)

    candidates_out: list[dict[str, Any]] = []
    best_validated: tuple[EscoSkill, float] | None = None

    for pos in top_indices:
        score = float(sims[pos])
        if score < 0.35:
            continue
        sk = ds.skills_by_uri[idx.uris[pos]]
        label_tokens = _content_tokens(_strip_parenthetical(sk.preferred_label))
        alt_tokens: set[str] = set()
        for alt in sk.alt_labels[:5]:
            alt_tokens |= _content_tokens(alt)
        token_overlap = bool(query_tokens) and (
            query_tokens.issubset(label_tokens)
            or query_tokens.issubset(alt_tokens)
            or (len(query_tokens & label_tokens) / max(1, len(query_tokens)) >= 0.67)
        )
        # Never auto-validate substring traps (e.g., "react" inside "reactions")
        if score >= similarity_threshold and token_overlap and best_validated is None:
            best_validated = (sk, score)
        else:
            candidates_out.append(
                {
                    "esco_uri": sk.uri,
                    "preferred_label": sk.preferred_label,
                    "skill_type": sk.skill_type,
                    "is_digital": sk.is_digital,
                    "score": round(score, 3),
                }
            )

    if best_validated:
        sk, score = best_validated
        return _format_match(
            raw,
            cleaned,
            sk,
            "tfidf_validated",
            round(min(0.89, score), 3),
            validated=True,
            candidates=candidates_out[:3],
        )

    return {
        "raw_skill": raw,
        "normalized_text": cleaned,
        "matched": False,
        "validated": False,
        "match_method": "unmatched",
        "confidence": 0.0,
        "esco_uri": None,
        "preferred_label": None,
        "skill_type": None,
        "is_digital": False,
        "candidates": candidates_out[:3],
    }


def _candidate_list(
    uris: list[str],
    dataset: EscoDataset,
    score: float,
    exclude_uri: str | None = None,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for uri in uris:
        if uri == exclude_uri or uri not in dataset.skills_by_uri:
            continue
        sk = dataset.skills_by_uri[uri]
        out.append(
            {
                "esco_uri": sk.uri,
                "preferred_label": sk.preferred_label,
                "skill_type": sk.skill_type,
                "is_digital": sk.is_digital,
                "score": score,
            }
        )
        if len(out) >= 3:
            break
    return out


def _format_match(
    raw: str,
    cleaned: str,
    skill: EscoSkill,
    method: str,
    confidence: float,
    validated: bool,
    candidates: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    return {
        "raw_skill": raw,
        "normalized_text": cleaned,
        "matched": True,
        "validated": validated,
        "match_method": method,
        "confidence": round(confidence, 3),
        "esco_uri": skill.uri,
        "preferred_label": skill.preferred_label,
        "skill_type": skill.skill_type,
        "is_digital": skill.is_digital,
        "candidates": candidates or [],
    }
