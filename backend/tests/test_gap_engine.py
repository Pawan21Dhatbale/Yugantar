from app.schemas.analysis import SkillGapInput, SkillGapRequest
from app.services.gap_engine import calculate_skill_gaps

def test_gap_engine_calculates_and_sorts_priority():
    payload = SkillGapRequest(target_role="Backend Developer", skills=[
        SkillGapInput(skill_id="python", skill_name="Python", required_level=5,
                      current_level=3, importance_weight=2, confidence=.9),
        SkillGapInput(skill_id="sql", skill_name="SQL", required_level=3,
                      current_level=3, importance_weight=1, confidence=1),
    ])
    result = calculate_skill_gaps(payload)
    assert result.items[0].skill_name == "Python"
    assert result.items[0].gap == 2
    assert result.items[0].priority_score == 3.6
    assert result.total_gap == 2
