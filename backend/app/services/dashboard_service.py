from collections import defaultdict
from typing import Any
from app.schemas.analysis import SkillGapInput
from app.schemas.dashboard import (
    DepartmentSkillGapRow,
    FacultyStudentRow,
    StudentSkillRow,
)
from app.services.gap_engine import calculate_skill_gaps


def compute_readiness_score(skill_rows: list[StudentSkillRow]) -> float | None:
    """Deterministic readiness percentage (0-100) from real required skills only.

    Returns None when there are no target role requirements to compare against.
    """
    weighted_sum = 0.0
    total_weight = 0.0
    for item in skill_rows:
        if item.required_level is None or item.required_level <= 0:
            continue
        weight = item.importance_weight if item.importance_weight and item.importance_weight > 0 else 1.0
        attainment = min(1.0, max(0.0, item.proficiency_level / item.required_level))
        weighted_sum += attainment * weight
        total_weight += weight
    if total_weight == 0.0:
        return None
    return round((weighted_sum / total_weight) * 100.0, 1)


def build_student_gap_analysis(target_role_title: str, skill_rows: list[StudentSkillRow]):
    inputs = [
        SkillGapInput(
            skill_id=item.skill_id,
            skill_name=item.skill_name,
            required_level=item.required_level,
            current_level=item.proficiency_level,
            importance_weight=item.importance_weight if item.importance_weight is not None else 1.0,
            confidence=item.confidence,
        )
        for item in skill_rows
        if item.required_level is not None
    ]
    if not inputs:
        return None
    return calculate_skill_gaps(
        type("_Req", (), {"target_role": target_role_title, "skills": inputs})()  # type: ignore[arg-type]
    )


def aggregate_department_skill_gaps(
    skill_profiles: list[dict[str, Any]],
    skills_by_id: dict[str, dict[str, Any]],
    max_required_by_skill: dict[str, float],
) -> list[DepartmentSkillGapRow]:
    grouped: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in skill_profiles:
        sid = row.get("skill_id")
        if sid:
            grouped[sid].append(row)

    results: list[DepartmentSkillGapRow] = []
    for sid, rows in grouped.items():
        skill = skills_by_id.get(sid, {})
        prof_vals = [float(r.get("proficiency_level") or 0.0) for r in rows]
        conf_vals = [float(r.get("confidence") or 0.0) for r in rows]
        avg_prof = round(sum(prof_vals) / len(prof_vals), 2)
        avg_conf = round(sum(conf_vals) / len(conf_vals), 3)
        target = max_required_by_skill.get(sid)
        avg_gap = round(max(0.0, target - avg_prof), 2) if target is not None else None
        results.append(
            DepartmentSkillGapRow(
                skill_id=sid,
                skill_name=skill.get("canonical_name") or sid,
                category=skill.get("category") or "technical",
                student_count=len(rows),
                avg_proficiency=avg_prof,
                avg_confidence=avg_conf,
                target_level=target,
                avg_gap=avg_gap,
            )
        )

    results.sort(
        key=lambda r: (
            r.avg_gap if r.avg_gap is not None else -1.0,
            r.student_count,
            -r.avg_proficiency,
        ),
        reverse=True,
    )
    return results


def summarize_students(
    student_profiles: list[dict[str, Any]],
    departments_by_id: dict[str, str],
    skill_profiles: list[dict[str, Any]],
    evidence_items: list[dict[str, Any]],
) -> list[FacultyStudentRow]:
    skills_by_student: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for sp in skill_profiles:
        sid = sp.get("student_id")
        if sid:
            skills_by_student[sid].append(sp)

    evidence_by_student: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for ev in evidence_items:
        sid = ev.get("student_id")
        if sid:
            evidence_by_student[sid].append(ev)

    rows: list[FacultyStudentRow] = []
    for stu in student_profiles:
        sid = stu["id"]
        sp_rows = skills_by_student.get(sid, [])
        ev_rows = evidence_by_student.get(sid, [])
        avg_prof = (
            round(sum(float(x.get("proficiency_level") or 0.0) for x in sp_rows) / len(sp_rows), 2)
            if sp_rows
            else None
        )
        avg_conf = (
            round(sum(float(x.get("confidence") or 0.0) for x in sp_rows) / len(sp_rows), 3)
            if sp_rows
            else None
        )
        verified = sum(1 for e in ev_rows if e.get("verification_status") == "verified")
        rows.append(
            FacultyStudentRow(
                id=sid,
                full_name=stu.get("full_name"),
                email=stu.get("email"),
                roll_number=stu.get("roll_number"),
                department_name=departments_by_id.get(stu.get("department_id") or ""),
                graduation_year=stu.get("graduation_year"),
                skills_mapped=len(sp_rows),
                avg_proficiency=avg_prof,
                avg_confidence=avg_conf,
                evidence_total=len(ev_rows),
                evidence_verified=verified,
            )
        )
    rows.sort(key=lambda r: (r.full_name or r.email or "").lower())
    return rows
