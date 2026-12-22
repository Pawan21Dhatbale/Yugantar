"""Tests for the upgraded deterministic gap engine."""

from app.schemas.analysis import SkillGapInput, SkillGapRequest
from app.services.gap_engine import calculate_skill_gaps


def test_gap_engine_calculates_effective_level_and_readiness():
    payload = SkillGapRequest(
        target_role="Backend Developer",
        skills=[
            SkillGapInput(
                skill_id="python",
                skill_name="Python",
                required_level=5,
                current_level=4,
                importance_weight=2,
                confidence=0.9,
            ),
            SkillGapInput(
                skill_id="sql",
                skill_name="SQL",
                required_level=3,
                current_level=3,
                importance_weight=1,
                confidence=1.0,
            ),
        ],
    )
    result = calculate_skill_gaps(payload)
    assert result.items[0].skill_name == "Python"
    assert result.items[0].effective_level == 3.6
    assert result.items[0].learning_gap == 1.4
    assert result.items[0].learning_priority == 2.8
    assert result.total_gap == 1.4
    assert result.claimed_readiness > result.verified_readiness


def test_unverified_required_skill_is_never_buried_at_zero():
    payload = SkillGapRequest(
        target_role="Backend Developer",
        skills=[
            SkillGapInput(
                skill_id="docker",
                skill_name="Docker",
                required_level=4,
                current_level=3.5,
                importance_weight=2,
                confidence=0.0,
            ),
        ],
    )
    result = calculate_skill_gaps(payload)
    item = result.items[0]
    assert item.effective_level == 0.0
    assert item.learning_gap == 4.0
    assert item.learning_priority == 8.0
    assert item.verification_priority > 0.0
    assert item.action_bucket == "verify"


def test_cold_start_handles_zero_skills():
    result = calculate_skill_gaps(SkillGapRequest(target_role="Empty", skills=[]))
    assert result.claimed_readiness == 0.0
    assert result.verified_readiness == 0.0
    assert result.total_gap == 0.0
