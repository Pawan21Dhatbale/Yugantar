"""Tests for Workstream 2 & 3 prototype logic (recalibrator, roadmap, MCQ, GitHub, analytics)."""

import asyncio

import networkx as nx

from app.core.demo_store import DEMO_USER_ID, DemoPrototypeStore
from app.services.analytics import compute_curriculum_drift, compute_department_heatmap
from app.services.assessment_engine import complete_mcq_assessment, start_mcq_assessment
from app.services.github_verifier import extract_github_skill_signals
from app.services.interview_engine import finish_interview, reply_interview, start_interview
from app.services.profile_recalibrator import aggregate_skill_evidence
from app.services.recommender import _topological_order, build_role_roadmap


def test_duplicate_resume_bullets_never_exceed_resume_cap():
    items = [
        {"source_type": "resume", "claimed_level": 4.8, "confidence": 0.99, "verification_status": "unverified"}
        for _ in range(5)
    ]
    prof = aggregate_skill_evidence("docker", items, [])
    assert prof["confidence"] <= 0.30
    assert prof["verification_status"] == "unverified"


def test_active_assessment_overrides_inflated_resume_claim():
    ev = [{"source_type": "resume", "claimed_level": 4.5, "confidence": 0.28, "verification_status": "unverified"}]
    res = [{"assessment_type": "coding", "proficiency_observed": 1.6, "confidence": 0.82}]
    prof = aggregate_skill_evidence("python", ev, res)
    assert prof["discrepancy_flag"] is True
    assert prof["proficiency_level"] < 2.2
    assert prof["verification_status"] == "verified"


def test_mcq_never_leaks_answer_key_and_updates_readiness():
    store = DemoPrototypeStore()
    before = build_role_roadmap(store, DEMO_USER_ID, "role-backend")["verified_readiness"]
    session = asyncio.run(start_mcq_assessment(store, DEMO_USER_ID, "docker"))
    assert len(session["questions"]) == 15
    assert session["question_count"] == 15
    for q in session["questions"]:
        assert "correct_index" not in q
        assert "explanation" not in q

    # Answer using server-side keys to simulate passing verification
    server_qs = store.assessments[session["assessment_id"]]["metadata"]["questions"]
    answers = {q["id"]: q["correct_index"] for q in server_qs}
    graded = complete_mcq_assessment(store, session["assessment_id"], answers, role_id="role-backend")
    assert graded["score_pct"] == 100.0
    after = build_role_roadmap(store, DEMO_USER_ID, "role-backend")["verified_readiness"]
    assert after > before


def test_interview_rubric_updates_profile():
    store = DemoPrototypeStore()
    started = start_interview(store, DEMO_USER_ID, "rest_apis")
    reply = asyncio.run(
        reply_interview(
            store,
            started["interview_id"],
            "PUT is idempotent for full resource updates while POST returns 201 for newly created resources.",
        )
    )
    assert "evaluation" in reply
    done = finish_interview(store, started["interview_id"], role_id="role-backend")
    assert done["updated_profile"]["verification_status"] == "verified"


def test_github_signal_extraction_respects_cap():
    repos = [
        {
            "name": "api-service",
            "html_url": "https://github.com/u/api-service",
            "description": "FastAPI PostgreSQL Docker service",
            "topics": ["fastapi", "docker"],
            "languages": {"Python": 50000, "Dockerfile": 1500},
            "root_files": ["README.md", "requirements.txt", "Dockerfile", "pytest.ini"],
        }
    ]
    evidence = extract_github_skill_signals(repos, username="u")
    assert any(e["skill_id"] == "docker" for e in evidence)
    assert all(e["confidence"] <= 0.65 for e in evidence)


def test_analytics_and_roadmap_outputs():
    from app.api.routes.local_app import detect_role_from_email, name_from_email

    assert detect_role_from_email("om.patil@student.dnyansetu.edu") == "student"
    assert detect_role_from_email("prof.kulkarni@faculty.dnyansetu.edu") == "faculty"
    assert detect_role_from_email("random@gmail.com") is None
    assert name_from_email("om.patil@student.dnyansetu.edu") == "Om Patil"

    store = DemoPrototypeStore()
    # No student rows are seeded; the reference curriculum is preloaded.
    empty_hm = compute_department_heatmap(store, "dept-main", "role-backend")
    assert empty_hm["cohort_size"] == 0
    assert empty_hm["is_synthetic_demo_data"] is False

    # After a real student adds a skill & faculty adds a subject, analytics updates live
    store.ensure_user("student-om", name="Om", role="student", department="Computer Engineering")
    store.ensure_user("student-other", name="Other", role="student", department="Electrical Engineering")
    store.add_or_update_evidence(
        {
            "student_id": "student-om",
            "skill_id": "python",
            "source_type": "resume",
            "source_reference": "self-entered",
            "title": "Added by Om",
            "verification_status": "unverified",
            "claimed_level": 3.5,
            "confidence": 0.25,
        }
    )
    store.recalibrate_skill("student-om", "python")
    hm = compute_department_heatmap(store, "dept-computer-engineering", "role-backend")
    assert hm["cohort_size"] == 1
    assert hm["students"] == ["Student 1"]
    python_index = hm["skills"].index("Python")
    python_summary = next(item for item in hm["skill_summaries"] if item["skill_id"] == "python")
    assert hm["heatmap_data"][python_index][2] == python_summary["avg_effective_level"]
    assert python_summary["pct_meeting_verified"] == 0.0

    store.add_course(
        "CSE401",
        "Department Capstone",
        7,
        {"python": 3.5},
        "dept-computer-engineering",
    )
    drift = compute_curriculum_drift(store, "dept-computer-engineering", "role-backend")
    assert drift["courses_analyzed"] == 1
    assert len(drift["items"]) > 0
    assert drift["courses"][0]["department_id"] == "dept-computer-engineering"
    assert compute_curriculum_drift(store, "dept-main", "role-backend")["courses_analyzed"] == 8
    assert not store.delete_course("c-dsa", "dept-computer-engineering")
    assert not store.delete_course(drift["courses"][0]["id"], "dept-main")
    assert store.delete_course(drift["courses"][0]["id"], "dept-computer-engineering")

    roadmap = build_role_roadmap(store, "student-om", "role-backend")
    assert len(roadmap["nodes"]) > 0
    assert len(roadmap["recommended_resources"]) > 0


def test_roadmap_order_respects_prerequisites_then_learning_priority():
    graph = nx.DiGraph()
    graph.add_edge("foundation", "advanced", relationship_type="PREREQUISITE_OF")
    graph.add_node("independent")

    order = _topological_order(
        graph,
        ["foundation", "advanced", "independent"],
        {
            "foundation": (1.0, 0.0),
            "advanced": (10.0, 0.0),
            "independent": (5.0, 0.0),
        },
    )

    assert order == ["independent", "foundation", "advanced"]
