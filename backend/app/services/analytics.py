"""Faculty class overview and syllabus gap analytics (real entered data only)."""

from __future__ import annotations

from typing import Any


def _mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def compute_department_heatmap(store: Any, dept_id: str, role_id: str = "role-backend") -> dict[str, Any]:
    """Build an anonymized, evidence-weighted heatmap from students in one department."""
    skills_map = store.skills_by_id()
    reqs = store.get_role_requirements(role_id)
    role = store.get_role(role_id) or {"id": role_id, "title": "Target Job Role"}

    cohort = [student for student in store.cohort if student.get("department_id") == dept_id]
    if not cohort:
        return {
            "department_id": dept_id,
            "role_id": role["id"],
            "role_title": role["title"],
            "cohort_size": 0,
            "is_synthetic_demo_data": False,
            "students": [],
            "skills": [skills_map.get(r["skill_id"], {}).get("canonical_name", r["skill_id"]) for r in reqs],
            "heatmap_data": [],
            "skill_summaries": [],
        }

    skill_ids = [r["skill_id"] for r in reqs] if reqs else sorted({sid for s in cohort for sid in s["skills"]})
    preview_students = cohort[:20]
    matrix: list[list[float]] = []
    skill_summaries: list[dict[str, Any]] = []

    for s_idx, sid in enumerate(skill_ids):
        req_level = next((float(r["required_level"]) for r in reqs if r["skill_id"] == sid), 3.0)
        profs: list[float] = []
        confs: list[float] = []
        effs: list[float] = []

        for st_idx, student in enumerate(cohort):
            rec = student["skills"].get(sid, {"proficiency_level": 0.0, "confidence": 0.0})
            p = float(rec["proficiency_level"])
            c = float(rec["confidence"])
            e = round(p * c, 2)
            profs.append(p)
            confs.append(c)
            effs.append(e)
            if st_idx < len(preview_students):
                matrix.append([st_idx, s_idx, e])

        pct_meeting = round((sum(1 for x in profs if x >= req_level) / len(profs)) * 100.0, 1) if profs else 0.0
        pct_verified_meeting = round((sum(1 for x in effs if x >= req_level) / len(effs)) * 100.0, 1) if effs else 0.0

        skill_summaries.append(
            {
                "skill_id": sid,
                "skill_name": skills_map.get(sid, {}).get("canonical_name", sid),
                "required_level": req_level,
                "avg_proficiency": round(_mean(profs), 2),
                "avg_confidence": round(_mean(confs), 2),
                "avg_effective_level": round(_mean(effs), 2),
                "cohort_gap": round(max(0.0, req_level - _mean(effs)), 2),
                "pct_meeting_claimed": pct_meeting,
                "pct_meeting_verified": pct_verified_meeting,
            }
        )

    skill_summaries.sort(key=lambda x: x["cohort_gap"], reverse=True)

    return {
        "department_id": dept_id,
        "role_id": role["id"],
        "role_title": role["title"],
        "cohort_size": len(cohort),
        "is_synthetic_demo_data": False,
        "students": [f"Student {i + 1}" for i, _ in enumerate(preview_students)],
        "skills": [skills_map.get(sid, {}).get("canonical_name", sid) for sid in skill_ids],
        "heatmap_data": matrix,
        "skill_summaries": skill_summaries,
    }


def compute_curriculum_drift(store: Any, dept_id: str, role_id: str = "role-backend") -> dict[str, Any]:
    """Compare role requirements against the department's reference and faculty-entered courses."""
    skills_map = store.skills_by_id()
    role = store.get_role(role_id) or {"id": role_id, "title": "Target Job Role"}
    reqs = store.get_role_requirements(role_id)
    courses = [
        course
        for course in store.courses
        if course.get("department_id", "dept-main") == dept_id
    ]

    drift_items: list[dict[str, Any]] = []
    for req in reqs:
        sid = req["skill_id"]
        req_lvl = float(req["required_level"])
        covering_courses = []
        max_coverage = 0.0
        for course in courses:
            cov = course["outcomes"].get(sid)
            if cov is not None and cov > 0:
                covering_courses.append(f"{course['code']} ({course['title']})")
                max_coverage = max(max_coverage, float(cov))

        gap = round(max(0.0, req_lvl - max_coverage), 2)
        if max_coverage == 0:
            severity = "missing_from_syllabus"
        elif gap >= 1.5:
            severity = "major_drift"
        elif gap >= 0.5:
            severity = "minor_drift"
        else:
            severity = "aligned"

        sname = skills_map.get(sid, {}).get("canonical_name", sid)
        drift_items.append(
            {
                "skill_id": sid,
                "skill_name": sname,
                "required_level": req_lvl,
                "importance_weight": float(req["importance_weight"]),
                "syllabus_coverage": round(max_coverage, 2),
                "curriculum_gap": gap,
                "severity": severity,
                "covering_courses": covering_courses,
                "suggested_action": (
                    f"Add a lab or topic teaching {sname}."
                    if severity in {"missing_from_syllabus", "major_drift"}
                    else "Well covered — keep using hands-on projects."
                ),
            }
        )

    drift_items.sort(key=lambda x: (x["curriculum_gap"] * x["importance_weight"]), reverse=True)
    missing_count = sum(1 for d in drift_items if d["severity"] == "missing_from_syllabus")
    major_count = sum(1 for d in drift_items if d["severity"] == "major_drift")
    aligned_count = sum(1 for d in drift_items if d["severity"] == "aligned")

    return {
        "department_id": dept_id,
        "role_id": role["id"],
        "role_title": role["title"],
        "is_synthetic_demo_data": False,
        "courses_analyzed": len(courses),
        "courses": courses,
        "summary": {
            "missing_from_syllabus": missing_count,
            "major_drift": major_count,
            "aligned": aligned_count,
            "alignment_pct": round((aligned_count / len(drift_items)) * 100.0, 1) if drift_items else 0.0,
        },
        "items": drift_items,
    }
