from __future__ import annotations

import csv
import os
from collections import defaultdict
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any


def _split_multiline(value: str | None) -> list[str]:
    if not value:
        return []
    seen: set[str] = set()
    items: list[str] = []
    for raw in value.replace("\r", "\n").split("\n"):
        cleaned = raw.strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            items.append(cleaned)
    return items


def _default_esco_dir() -> Path:
    env_dir = os.getenv("ESCO_DATA_DIR")
    if env_dir:
        return Path(env_dir).resolve()
    # backend/app/services/esco_loader.py -> repo root -> data/esco
    repo_root = Path(__file__).resolve().parents[3]
    return repo_root / "data" / "esco"


@dataclass(slots=True)
class EscoSkill:
    uri: str
    preferred_label: str
    skill_type: str
    reuse_level: str
    description: str
    alt_labels: list[str] = field(default_factory=list)
    hidden_labels: list[str] = field(default_factory=list)
    is_digital: bool = False
    broader_categories: list[str] = field(default_factory=list)


@dataclass(slots=True)
class EscoOccupation:
    uri: str
    preferred_label: str
    isco_group: str
    code: str
    description: str
    alt_labels: list[str] = field(default_factory=list)
    hidden_labels: list[str] = field(default_factory=list)


@dataclass(slots=True)
class EscoDataset:
    data_dir: Path
    skills_by_uri: dict[str, EscoSkill]
    occupations_by_uri: dict[str, EscoOccupation]
    essential_skills_by_occ: dict[str, list[str]]
    optional_skills_by_occ: dict[str, list[str]]
    related_skills_by_skill: dict[str, list[dict[str, str]]]
    stats: dict[str, Any]


def _resolve_file(data_dir: Path, candidates: list[str]) -> Path | None:
    for name in candidates:
        candidate = data_dir / name
        if candidate.is_file():
            return candidate
    return None


def load_esco_dataset(data_dir: Path | None = None) -> EscoDataset:
    """Load and validate official ESCO CSV files into deduplicated in-memory indexes."""
    root = (data_dir or _default_esco_dir()).resolve()
    if not root.is_dir():
        raise FileNotFoundError(
            f"ESCO dataset directory not found: {root}. "
            "Set ESCO_DATA_DIR or extract ESCO CSV files into data/esco/."
        )

    skills_path = _resolve_file(root, ["skills_en.csv", "skills.csv"])
    occupations_path = _resolve_file(root, ["occupations_en.csv", "occupations.csv"])
    relations_path = _resolve_file(
        root, ["occupationSkillRelations_en.csv", "occupationSkillRelations.csv"]
    )
    if not skills_path or not occupations_path or not relations_path:
        raise FileNotFoundError(
            "Required ESCO CSV files missing. Expected skills_en.csv (or skills.csv), "
            "occupations_en.csv (or occupations.csv), and "
            f"occupationSkillRelations_en.csv (or occupationSkillRelations.csv) in {root}."
        )

    # Optional enrichment files present in ESCO v1.2.1
    digital_path = _resolve_file(root, ["digitalSkillsCollection_en.csv", "digitalSkillsCollection.csv"])
    skill_rel_path = _resolve_file(root, ["skillSkillRelations_en.csv", "skillSkillRelations.csv"])

    digital_uris: set[str] = set()
    broader_by_skill: dict[str, list[str]] = {}
    if digital_path:
        with digital_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                uri = (row.get("conceptUri") or "").strip()
                if not uri:
                    continue
                digital_uris.add(uri)
                broader_raw = (row.get("broaderConceptPT") or "").strip()
                if broader_raw:
                    cats = [c.strip() for c in broader_raw.split("|") if c.strip()]
                    broader_by_skill[uri] = cats

    # 1. Load & deduplicate skills by conceptUri
    skills_by_uri: dict[str, EscoSkill] = {}
    raw_skill_rows = 0
    skill_dups_merged = 0
    with skills_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        required_skill_cols = {"conceptUri", "preferredLabel"}
        if not required_skill_cols.issubset(set(reader.fieldnames or [])):
            raise ValueError(f"Invalid skills CSV columns: {reader.fieldnames}")
        for row in reader:
            raw_skill_rows += 1
            uri = (row.get("conceptUri") or "").strip()
            label = (row.get("preferredLabel") or "").strip()
            if not uri or not label:
                continue
            alt_labels = _split_multiline(row.get("altLabels"))
            hidden_labels = _split_multiline(row.get("hiddenLabels"))
            if uri in skills_by_uri:
                skill_dups_merged += 1
                existing = skills_by_uri[uri]
                existing_alts = {a.lower() for a in existing.alt_labels}
                for alt in alt_labels:
                    if alt.lower() not in existing_alts:
                        existing.alt_labels.append(alt)
                        existing_alts.add(alt.lower())
                if not existing.description and row.get("description"):
                    existing.description = (row.get("description") or "").strip()
                if not existing.skill_type and row.get("skillType"):
                    existing.skill_type = (row.get("skillType") or "").strip()
                continue
            skills_by_uri[uri] = EscoSkill(
                uri=uri,
                preferred_label=label,
                skill_type=(row.get("skillType") or "").strip() or "uncategorized",
                reuse_level=(row.get("reuseLevel") or "").strip() or "unspecified",
                description=(row.get("description") or "").strip(),
                alt_labels=alt_labels,
                hidden_labels=hidden_labels,
                is_digital=uri in digital_uris,
                broader_categories=broader_by_skill.get(uri, []),
            )

    # 2. Load & deduplicate occupations by conceptUri
    occupations_by_uri: dict[str, EscoOccupation] = {}
    raw_occ_rows = 0
    occ_dups_merged = 0
    with occupations_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        required_occ_cols = {"conceptUri", "preferredLabel"}
        if not required_occ_cols.issubset(set(reader.fieldnames or [])):
            raise ValueError(f"Invalid occupations CSV columns: {reader.fieldnames}")
        for row in reader:
            raw_occ_rows += 1
            uri = (row.get("conceptUri") or "").strip()
            label = (row.get("preferredLabel") or "").strip()
            if not uri or not label:
                continue
            alt_labels = _split_multiline(row.get("altLabels"))
            hidden_labels = _split_multiline(row.get("hiddenLabels"))
            if uri in occupations_by_uri:
                occ_dups_merged += 1
                existing = occupations_by_uri[uri]
                existing_alts = {a.lower() for a in existing.alt_labels}
                for alt in alt_labels:
                    if alt.lower() not in existing_alts:
                        existing.alt_labels.append(alt)
                        existing_alts.add(alt.lower())
                if not existing.description and row.get("description"):
                    existing.description = (row.get("description") or "").strip()
                continue
            occupations_by_uri[uri] = EscoOccupation(
                uri=uri,
                preferred_label=label,
                isco_group=(row.get("iscoGroup") or "").strip(),
                code=(row.get("code") or "").strip(),
                description=(row.get("description") or "").strip(),
                alt_labels=alt_labels,
                hidden_labels=hidden_labels,
            )

    # 3. Load occupation-skill relations with deduplication & URI integrity checks
    essential_by_occ: dict[str, list[str]] = defaultdict(list)
    optional_by_occ: dict[str, list[str]] = defaultdict(list)
    seen_pairs: set[tuple[str, str]] = set()
    raw_rel_rows = 0
    rel_dups_skipped = 0
    orphan_relations_skipped = 0
    essential_count = 0
    optional_count = 0

    with relations_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        required_rel_cols = {"occupationUri", "skillUri", "relationType"}
        if not required_rel_cols.issubset(set(reader.fieldnames or [])):
            raise ValueError(f"Invalid occupationSkillRelations CSV columns: {reader.fieldnames}")
        for row in reader:
            raw_rel_rows += 1
            occ_uri = (row.get("occupationUri") or "").strip()
            skill_uri = (row.get("skillUri") or "").strip()
            rel_type = (row.get("relationType") or "").strip().lower()
            if occ_uri not in occupations_by_uri or skill_uri not in skills_by_uri:
                orphan_relations_skipped += 1
                continue
            pair = (occ_uri, skill_uri)
            if pair in seen_pairs:
                rel_dups_skipped += 1
                continue
            seen_pairs.add(pair)
            if rel_type == "essential":
                essential_by_occ[occ_uri].append(skill_uri)
                essential_count += 1
            elif rel_type == "optional":
                optional_by_occ[occ_uri].append(skill_uri)
                optional_count += 1

    # 4. Optional skill-to-skill relations
    related_by_skill: dict[str, list[dict[str, str]]] = defaultdict(list)
    skill_rel_count = 0
    if skill_rel_path:
        with skill_rel_path.open("r", encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                src = (row.get("originalSkillUri") or "").strip()
                tgt = (row.get("relatedSkillUri") or "").strip()
                rtype = (row.get("relationType") or "").strip().lower()
                if src in skills_by_uri and tgt in skills_by_uri and rtype:
                    related_by_skill[src].append({"skill_uri": tgt, "relation_type": rtype})
                    skill_rel_count += 1

    stats = {
        "dataset_version": "ESCO v1.2.1 (en)",
        "data_dir": str(root),
        "files_loaded": {
            "skills": skills_path.name,
            "occupations": occupations_path.name,
            "occupation_skill_relations": relations_path.name,
            "digital_skills": digital_path.name if digital_path else None,
            "skill_skill_relations": skill_rel_path.name if skill_rel_path else None,
        },
        "raw_skill_rows": raw_skill_rows,
        "unique_skills": len(skills_by_uri),
        "skill_duplicates_merged": skill_dups_merged,
        "digital_skills_count": len(digital_uris),
        "raw_occupation_rows": raw_occ_rows,
        "unique_occupations": len(occupations_by_uri),
        "occupation_duplicates_merged": occ_dups_merged,
        "raw_relation_rows": raw_rel_rows,
        "unique_relations": essential_count + optional_count,
        "essential_relations": essential_count,
        "optional_relations": optional_count,
        "relation_duplicates_skipped": rel_dups_skipped,
        "orphan_relations_skipped": orphan_relations_skipped,
        "skill_skill_relations": skill_rel_count,
    }

    return EscoDataset(
        data_dir=root,
        skills_by_uri=skills_by_uri,
        occupations_by_uri=occupations_by_uri,
        essential_skills_by_occ=dict(essential_by_occ),
        optional_skills_by_occ=dict(optional_by_occ),
        related_skills_by_skill=dict(related_by_skill),
        stats=stats,
    )


@lru_cache(maxsize=1)
def get_esco_dataset() -> EscoDataset:
    return load_esco_dataset()
