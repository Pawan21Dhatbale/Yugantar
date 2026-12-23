from collections import defaultdict
from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.core.auth import get_current_user, is_missing_table_error, require_faculty_or_hod
from app.integrations.supabase_client import get_supabase_admin
from app.schemas.dashboard import (
    AssessmentSummary,
    EvidenceCreateRequest,
    EvidenceItemSummary,
    EvidenceVerifyRequest,
    FacultyDashboardResponse,
    JobRoleSummary,
    RecommendationSummary,
    StudentDashboardResponse,
    StudentSkillRow,
    UserProfile,
)
from app.services.dashboard_service import (
    aggregate_department_skill_gaps,
    build_student_gap_analysis,
    compute_readiness_score,
    summarize_students,
)

router = APIRouter()


@router.get("/student", response_model=StudentDashboardResponse)
async def student_dashboard(
    target_role_id: str | None = Query(default=None),
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
):
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        return StudentDashboardResponse(
            schema_ready=False,
            profile=profile,
            data_status=(
                "Supabase database tables are not created yet. Run the SQL migrations in "
                "supabase/migrations/ to connect real student data."
            ),
        )

    client = get_supabase_admin()
    try:
        skills_res = client.table("skills").select("id, canonical_name, category").execute()
        roles_res = client.table("job_roles").select("id, title, description").execute()
        reqs_res = (
            client.table("job_requirements")
            .select("job_role_id, skill_id, required_level, importance_weight")
            .execute()
        )
        sp_res = (
            client.table("student_skill_profiles")
            .select("skill_id, proficiency_level, confidence, last_assessed_at")
            .eq("student_id", profile.id)
            .execute()
        )
        ev_res = (
            client.table("evidence_items")
            .select("id, student_id, skill_id, source_type, title, source_reference, verification_status, confidence, created_at")
            .eq("student_id", profile.id)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        asmt_res = (
            client.table("assessments")
            .select("id, title, assessment_type, status, started_at, completed_at, created_at")
            .eq("student_id", profile.id)
            .order("created_at", desc=True)
            .limit(10)
            .execute()
        )
        rec_res = (
            client.table("learning_recommendations")
            .select("id, skill_id, resource_id, reason, priority_score, status")
            .eq("student_id", profile.id)
            .order("priority_score", desc=True)
            .limit(10)
            .execute()
        )
        res_res = client.table("learning_resources").select("id, title, url").execute()
    except Exception as exc:
        if is_missing_table_error(exc):
            return StudentDashboardResponse(
                schema_ready=False,
                profile=profile,
                data_status=(
                    "Supabase database tables are not created yet. Run the SQL migrations in "
                    "supabase/migrations/ to connect real student data."
                ),
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load student dashboard data from Supabase.",
        ) from exc

    skills_by_id = {row["id"]: row for row in (skills_res.data or [])}
    resources_by_id = {row["id"]: row for row in (res_res.data or [])}

    reqs_by_role: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for req in reqs_res.data or []:
        reqs_by_role[req["job_role_id"]].append(req)

    available_roles = [
        JobRoleSummary(
            id=r["id"],
            title=r["title"],
            description=r.get("description"),
            requirement_count=len(reqs_by_role.get(r["id"], [])),
        )
        for r in (roles_res.data or [])
    ]

    selected_role: JobRoleSummary | None = None
    if target_role_id:
        selected_role = next((r for r in available_roles if r.id == target_role_id), None)
    if not selected_role and available_roles:
        selected_role = available_roles[0]

    role_req_map = {
        req["skill_id"]: req for req in reqs_by_role.get(selected_role.id, [])
    } if selected_role else {}

    student_sp_map = {row["skill_id"]: row for row in (sp_res.data or [])}
    combined_skill_ids = sorted(set(student_sp_map.keys()) | set(role_req_map.keys()))

    skill_items: list[StudentSkillRow] = []
    for sid in combined_skill_ids:
        skill_meta = skills_by_id.get(sid, {})
        sp = student_sp_map.get(sid)
        req = role_req_map.get(sid)
        skill_items.append(
            StudentSkillRow(
                skill_id=sid,
                skill_name=skill_meta.get("canonical_name") or sid,
                category=skill_meta.get("category") or "technical",
                proficiency_level=float(sp["proficiency_level"]) if sp else 0.0,
                confidence=float(sp["confidence"]) if sp else 0.0,
                required_level=float(req["required_level"]) if req else None,
                importance_weight=float(req["importance_weight"]) if req else None,
                last_assessed_at=sp.get("last_assessed_at") if sp else None,
            )
        )

    readiness_score = compute_readiness_score(skill_items)
    gap_analysis = (
        build_student_gap_analysis(selected_role.title, skill_items)
        if selected_role
        else None
    )

    ev_rows = ev_res.data or []
    verified_count = sum(1 for e in ev_rows if e.get("verification_status") == "verified")
    recent_evidence = [
        EvidenceItemSummary(
            id=e["id"],
            student_id=e["student_id"],
            student_name=profile.full_name or profile.email,
            skill_id=e.get("skill_id"),
            skill_name=skills_by_id.get(e.get("skill_id") or "", {}).get("canonical_name"),
            source_type=e["source_type"],
            title=e["title"],
            source_reference=e.get("source_reference"),
            verification_status=e["verification_status"],
            confidence=float(e["confidence"]) if e.get("confidence") is not None else None,
            created_at=e.get("created_at"),
        )
        for e in ev_rows
    ]

    recent_assessments = [
        AssessmentSummary(
            id=a["id"],
            title=a["title"],
            assessment_type=a["assessment_type"],
            status=a["status"],
            started_at=a.get("started_at"),
            completed_at=a.get("completed_at"),
            created_at=a.get("created_at"),
        )
        for a in (asmt_res.data or [])
    ]

    recommendations = [
        RecommendationSummary(
            id=rec["id"],
            skill_id=rec.get("skill_id"),
            skill_name=skills_by_id.get(rec.get("skill_id") or "", {}).get("canonical_name"),
            resource_title=resources_by_id.get(rec.get("resource_id") or "", {}).get("title"),
            resource_url=resources_by_id.get(rec.get("resource_id") or "", {}).get("url"),
            reason=rec["reason"],
            priority_score=float(rec["priority_score"]) if rec.get("priority_score") is not None else None,
            status=rec["status"],
        )
        for rec in (rec_res.data or [])
    ]

    has_real_data = bool(sp_res.data or ev_rows or available_roles or asmt_res.data)
    data_status = (
        "Live data loaded from Supabase."
        if has_real_data
        else "Connected to Supabase. No real student dataset records have been uploaded yet."
    )

    return StudentDashboardResponse(
        schema_ready=True,
        profile=profile,
        data_status=data_status,
        selected_role=selected_role,
        available_roles=available_roles,
        readiness_score=readiness_score,
        skills_mapped_count=len(sp_res.data or []),
        evidence_total_count=len(ev_rows),
        evidence_verified_count=verified_count,
        target_roles_count=len(available_roles),
        skill_items=skill_items,
        gap_analysis=gap_analysis,
        recent_evidence=recent_evidence,
        recent_assessments=recent_assessments,
        recommendations=recommendations,
    )


@router.post("/student/evidence", response_model=EvidenceItemSummary, status_code=status.HTTP_201_CREATED)
async def submit_student_evidence(
    payload: EvidenceCreateRequest,
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
):
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase tables are not created yet. Run the SQL migrations first.",
        )

    client = get_supabase_admin()
    insert_data = {
        "student_id": profile.id,
        "skill_id": payload.skill_id or None,
        "source_type": payload.source_type,
        "title": payload.title.strip(),
        "source_reference": (payload.source_reference or "").strip() or None,
        "description": (payload.description or "").strip() or None,
        "verification_status": "unverified",
        "confidence": None,
    }
    res = client.table("evidence_items").insert(insert_data).execute()
    row = res.data[0]
    skill_name = None
    if row.get("skill_id"):
        sres = client.table("skills").select("canonical_name").eq("id", row["skill_id"]).limit(1).execute()
        if sres.data:
            skill_name = sres.data[0]["canonical_name"]
    return EvidenceItemSummary(
        id=row["id"],
        student_id=row["student_id"],
        student_name=profile.full_name or profile.email,
        skill_id=row.get("skill_id"),
        skill_name=skill_name,
        source_type=row["source_type"],
        title=row["title"],
        source_reference=row.get("source_reference"),
        verification_status=row["verification_status"],
        confidence=None,
        created_at=row.get("created_at"),
    )


@router.get("/faculty", response_model=FacultyDashboardResponse)
async def faculty_dashboard(
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(require_faculty_or_hod),
):
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        return FacultyDashboardResponse(
            schema_ready=False,
            profile=profile,
            department_name=profile.department_name,
            data_status=(
                "Supabase database tables are not created yet. Run the SQL migrations in "
                "supabase/migrations/ to connect real department data."
            ),
        )

    client = get_supabase_admin()
    try:
        dept_res = client.table("departments").select("id, name").execute()
        try:
            profiles_res = (
                client.table("profiles")
                .select("id, full_name, email, role, department_id, graduation_year, roll_number")
                .eq("role", "student")
                .execute()
            )
        except Exception:
            profiles_res = (
                client.table("profiles")
                .select("id, full_name, email, role, department_id, graduation_year")
                .eq("role", "student")
                .execute()
            )
        skills_res = client.table("skills").select("id, canonical_name, category").execute()
        roles_res = client.table("job_roles").select("id, title, description").execute()
        reqs_res = (
            client.table("job_requirements")
            .select("job_role_id, skill_id, required_level")
            .execute()
        )
        sp_res = (
            client.table("student_skill_profiles")
            .select("student_id, skill_id, proficiency_level, confidence")
            .execute()
        )
        ev_res = (
            client.table("evidence_items")
            .select("id, student_id, skill_id, source_type, title, source_reference, verification_status, confidence, created_at")
            .order("created_at", desc=True)
            .limit(100)
            .execute()
        )
    except Exception as exc:
        if is_missing_table_error(exc):
            return FacultyDashboardResponse(
                schema_ready=False,
                profile=profile,
                department_name=profile.department_name,
                data_status=(
                    "Supabase database tables are not created yet. Run the SQL migrations in "
                    "supabase/migrations/ to connect real department data."
                ),
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load faculty dashboard data from Supabase.",
        ) from exc

    departments_by_id = {d["id"]: d["name"] for d in (dept_res.data or [])}
    all_students = profiles_res.data or []
    # Scope to viewer's department when set (admins see all departments).
    if profile.role != "admin" and profile.department_id:
        scoped_students = [
            s for s in all_students if not s.get("department_id") or s["department_id"] == profile.department_id
        ]
    else:
        scoped_students = all_students

    student_ids = {s["id"] for s in scoped_students}
    student_by_id = {s["id"]: s for s in scoped_students}
    skills_by_id = {s["id"]: s for s in (skills_res.data or [])}

    scoped_sp = [sp for sp in (sp_res.data or []) if sp.get("student_id") in student_ids]
    scoped_ev = [ev for ev in (ev_res.data or []) if ev.get("student_id") in student_ids]

    max_required_by_skill: dict[str, float] = {}
    req_count_by_role: dict[str, int] = defaultdict(int)
    for req in reqs_res.data or []:
        req_count_by_role[req["job_role_id"]] += 1
        sid = req["skill_id"]
        lvl = float(req["required_level"])
        if sid not in max_required_by_skill or lvl > max_required_by_skill[sid]:
            max_required_by_skill[sid] = lvl

    avg_prof = (
        round(sum(float(r.get("proficiency_level") or 0.0) for r in scoped_sp) / len(scoped_sp), 2)
        if scoped_sp
        else None
    )
    avg_conf = (
        round(sum(float(r.get("confidence") or 0.0) for r in scoped_sp) / len(scoped_sp), 3)
        if scoped_sp
        else None
    )

    pending_ev = sum(
        1 for e in scoped_ev if e.get("verification_status") in {"unverified", "partially_verified"}
    )
    verified_ev = sum(1 for e in scoped_ev if e.get("verification_status") == "verified")

    department_skill_gaps = aggregate_department_skill_gaps(
        scoped_sp, skills_by_id, max_required_by_skill
    )
    students_summary = summarize_students(
        scoped_students, departments_by_id, scoped_sp, scoped_ev
    )
    evidence_queue = [
        EvidenceItemSummary(
            id=e["id"],
            student_id=e["student_id"],
            student_name=(
                student_by_id.get(e["student_id"], {}).get("full_name")
                or student_by_id.get(e["student_id"], {}).get("email")
            ),
            skill_id=e.get("skill_id"),
            skill_name=skills_by_id.get(e.get("skill_id") or "", {}).get("canonical_name"),
            source_type=e["source_type"],
            title=e["title"],
            source_reference=e.get("source_reference"),
            verification_status=e["verification_status"],
            confidence=float(e["confidence"]) if e.get("confidence") is not None else None,
            created_at=e.get("created_at"),
        )
        for e in scoped_ev
    ]
    job_roles = [
        JobRoleSummary(
            id=r["id"],
            title=r["title"],
            description=r.get("description"),
            requirement_count=req_count_by_role.get(r["id"], 0),
        )
        for r in (roles_res.data or [])
    ]

    has_real_data = bool(scoped_students or skills_by_id or job_roles or scoped_ev)
    data_status = (
        "Live department data loaded from Supabase."
        if has_real_data
        else "Connected to Supabase. No real student or curriculum dataset records have been uploaded yet."
    )

    return FacultyDashboardResponse(
        schema_ready=True,
        profile=profile,
        data_status=data_status,
        department_name=profile.department_name or "All Departments",
        total_students=len(scoped_students),
        total_skills=len(skills_by_id),
        total_job_roles=len(job_roles),
        pending_evidence_count=pending_ev,
        verified_evidence_count=verified_ev,
        avg_proficiency=avg_prof,
        avg_confidence=avg_conf,
        department_skill_gaps=department_skill_gaps,
        students=students_summary,
        evidence_queue=evidence_queue,
        job_roles=job_roles,
    )


@router.patch("/faculty/evidence/{evidence_id}", response_model=EvidenceItemSummary)
async def verify_student_evidence(
    evidence_id: str,
    payload: EvidenceVerifyRequest,
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(require_faculty_or_hod),
):
    profile, schema_ready, _ = auth_ctx
    if not schema_ready:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase tables are not created yet. Run the SQL migrations first.",
        )

    client = get_supabase_admin()
    existing_res = (
        client.table("evidence_items")
        .select("id, student_id, skill_id, source_type, title, source_reference, created_at")
        .eq("id", evidence_id)
        .limit(1)
        .execute()
    )
    if not existing_res.data:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found.")

    item = existing_res.data[0]
    student_res = (
        client.table("profiles")
        .select("full_name, email, department_id")
        .eq("id", item["student_id"])
        .limit(1)
        .execute()
    )
    student = student_res.data[0] if student_res.data else {}
    if (
        profile.role != "admin"
        and profile.department_id
        and student.get("department_id")
        and student["department_id"] != profile.department_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only verify evidence for students in your department.",
        )

    updates: dict[str, Any] = {
        "verification_status": payload.verification_status,
        "verified_at": datetime.now(timezone.utc).isoformat()
        if payload.verification_status == "verified"
        else None,
    }
    if payload.confidence is not None:
        updates["confidence"] = payload.confidence

    upd_res = (
        client.table("evidence_items").update(updates).eq("id", evidence_id).execute()
    )
    updated = upd_res.data[0]
    skill_name = None
    if updated.get("skill_id"):
        sres = client.table("skills").select("canonical_name").eq("id", updated["skill_id"]).limit(1).execute()
        if sres.data:
            skill_name = sres.data[0]["canonical_name"]

    return EvidenceItemSummary(
        id=updated["id"],
        student_id=updated["student_id"],
        student_name=student.get("full_name") or student.get("email"),
        skill_id=updated.get("skill_id"),
        skill_name=skill_name,
        source_type=updated["source_type"],
        title=updated["title"],
        source_reference=updated.get("source_reference"),
        verification_status=updated["verification_status"],
        confidence=float(updated["confidence"]) if updated.get("confidence") is not None else None,
        created_at=updated.get("created_at"),
    )
