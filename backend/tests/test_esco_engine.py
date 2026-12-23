from app.services.esco_loader import (
    EscoDataset,
    EscoOccupation,
    EscoSkill,
    get_esco_dataset,
)
from app.services.esco_service import search_occupations
from app.services.recommendation_engine import build_learning_roadmap
from app.services.skill_gap_engine import analyze_esco_skill_gap
from app.services.skill_normalizer import normalize_skill


def test_esco_dataset_loads_deduplicated_real_records():
    ds = get_esco_dataset()
    assert ds.stats["unique_occupations"] == 3039
    assert ds.stats["unique_skills"] == 13939
    assert ds.stats["unique_relations"] == 126051
    assert ds.stats["orphan_relations_skipped"] == 0


def test_occupation_search_returns_real_esco_roles():
    for term in ["software developer", "data analyst", "data scientist", "web developer", "database administrator"]:
        hits = search_occupations(term, limit=5)
        assert len(hits) >= 1, f"Expected real ESCO match for {term}"


def test_skill_normalizer_maps_phrases_and_blocks_false_positives():
    py = normalize_skill("Python Programming")
    assert py["validated"] is True
    assert py["preferred_label"] == "Python (computer programming)"

    db = normalize_skill("Database Management")
    assert db["validated"] is True
    assert db["preferred_label"] == "database management systems"

    ml = normalize_skill("Machine Learning")
    assert ml["validated"] is True
    assert ml["preferred_label"] == "machine learning"

    # Must NOT match "chemical reactions" or "nuclear reactors"
    react = normalize_skill("React")
    assert not (
        react["validated"]
        and react["preferred_label"]
        and "chemical" in react["preferred_label"].lower()
    )


def test_gap_engine_formula_counts_only_essential_skills():
    hits = search_occupations("web developer", limit=1)
    assert hits
    occ_uri = hits[0]["uri"]

    analysis = analyze_esco_skill_gap(
        occ_uri,
        [
            {"name": "HTML", "source": "manual"},
            {"name": "CSS", "source": "resume"},
            {"name": "JavaScript", "source": "project"},
        ],
    )
    m = analysis["metrics"]
    expected_pct = round((m["essential_completed"] / m["essential_total"]) * 100.0, 1)
    assert m["skill_match_percentage"] == expected_pct
    assert m["formula_mode"] == "essential_only"
    assert m["essential_completed"] + m["essential_remaining"] == m["essential_total"]
    assert m["optional_completed"] + m["optional_remaining"] == m["optional_total"]
    assert m["total_missing"] == m["essential_remaining"] + m["optional_remaining"]

    roadmap = build_learning_roadmap(
        analysis["occupation"]["preferred_label"],
        analysis["missing_essential"],
        analysis["missing_optional"],
    )
    assert len(roadmap) == m["total_missing"]
    # Every essential item must appear before the first optional item
    seen_optional = False
    for step in roadmap:
        if step["relation_type"] == "optional":
            seen_optional = True
        else:
            assert not seen_optional, "Essential skill appeared after optional skill!"
        assert step["learning_resources"] == []


def test_gap_engine_optional_fallback_when_no_essential_skills():
    sk_opt = EscoSkill(
        uri="urn:skill:opt1",
        preferred_label="Python",
        skill_type="knowledge",
        reuse_level="sector-specific",
        description="Test skill",
        is_digital=True,
    )
    occ = EscoOccupation(
        uri="urn:occ:test1",
        preferred_label="Test Role",
        isco_group="0000",
        code="0000.1",
        description="Role with only optional skills",
    )
    ds = EscoDataset(
        data_dir=get_esco_dataset().data_dir,
        skills_by_uri={sk_opt.uri: sk_opt},
        occupations_by_uri={occ.uri: occ},
        essential_skills_by_occ={},
        optional_skills_by_occ={occ.uri: [sk_opt.uri]},
        related_skills_by_skill={},
        stats={},
    )
    analysis = analyze_esco_skill_gap(occ.uri, [{"name": "Python", "source": "manual"}], dataset=ds)
    assert analysis["metrics"]["formula_mode"] == "optional_fallback"
    assert analysis["metrics"]["skill_match_percentage"] == 100.0
