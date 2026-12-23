from app.schemas.dashboard import StudentSkillRow
from app.services.dashboard_service import (
    aggregate_department_skill_gaps,
    compute_readiness_score,
    summarize_students,
)


def test_readiness_score_returns_none_without_requirements():
    items = [
        StudentSkillRow(
            skill_id="s1",
            skill_name="Python",
            proficiency_level=3.0,
            confidence=0.8,
            required_level=None,
        )
    ]
    assert compute_readiness_score(items) is None


def test_readiness_score_is_deterministic_weighted_average():
    items = [
        StudentSkillRow(
            skill_id="s1",
            skill_name="Python",
            proficiency_level=2.0,
            confidence=0.9,
            required_level=4.0,
            importance_weight=2.0,
        ),
        StudentSkillRow(
            skill_id="s2",
            skill_name="Git",
            proficiency_level=4.0,
            confidence=0.9,
            required_level=4.0,
            importance_weight=1.0,
        ),
    ]
    # (0.5 * 2 + 1.0 * 1) / 3 = 66.7%
    assert compute_readiness_score(items) == 66.7


def test_department_skill_gaps_and_student_summary():
    skills = {"py": {"canonical_name": "Python", "category": "programming"}}
    sp = [
        {"student_id": "u1", "skill_id": "py", "proficiency_level": 2.0, "confidence": 0.5},
        {"student_id": "u2", "skill_id": "py", "proficiency_level": 4.0, "confidence": 0.9},
    ]
    gaps = aggregate_department_skill_gaps(sp, skills, {"py": 4.5})
    assert len(gaps) == 1
    assert gaps[0].avg_proficiency == 3.0
    assert gaps[0].avg_confidence == 0.7
    assert gaps[0].avg_gap == 1.5

    students = [
        {"id": "u1", "full_name": "Asha", "email": "asha@college.edu", "department_id": "d1"},
        {"id": "u2", "full_name": "Rohan", "email": "rohan@college.edu", "department_id": "d1"},
    ]
    ev = [{"student_id": "u1", "verification_status": "verified"}]
    summary = summarize_students(students, {"d1": "Computer Engineering"}, sp, ev)
    assert summary[0].full_name == "Asha"
    assert summary[0].evidence_verified == 1
    assert summary[1].avg_proficiency == 4.0
