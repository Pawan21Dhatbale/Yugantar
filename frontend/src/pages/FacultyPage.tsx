import ReactECharts from "echarts-for-react";
import { AlertCircle, BookMarked, Plus, Trash2, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import StatCard from "../components/StatCard";
import { api, type CurriculumDriftResponse, type HeatmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const SEVERITY_STYLE: Record<string, { style: string; label: string }> = {
  missing_from_syllabus: { style: "bg-rose-50 text-rose-700 border-rose-200", label: "Not taught" },
  major_drift: { style: "bg-amber-50 text-amber-800 border-amber-200", label: "Needs more depth" },
  minor_drift: { style: "bg-neutral-100 text-neutral-700 border-neutral-300", label: "Almost enough" },
  aligned: { style: "bg-emerald-50 text-emerald-700 border-emerald-200", label: "Well covered" },
};

function getDepartmentId(department?: string | null) {
  const clean = (department ?? "").trim().toLowerCase();
  if (!clean || clean === "my college department") return "dept-main";
  const slug = clean.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug) return "dept-main";
  return slug.startsWith("dept-") ? slug : `dept-${slug}`;
}

export default function FacultyPage() {
  const { activeRoleId, refreshAll, refreshKey, user } = useAppContext();
  const [heatmap, setHeatmap] = useState<HeatmapResponse | null>(null);
  const [drift, setDrift] = useState<CurriculumDriftResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retryKey, setRetryKey] = useState(0);
  const [skills, setSkills] = useState<Array<{ id: string; canonical_name: string }>>([]);
  const [courseCode, setCourseCode] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [courseSemester, setCourseSemester] = useState(5);
  const [courseSkillId, setCourseSkillId] = useState("");
  const [courseCoverage, setCourseCoverage] = useState(3);
  const [courseOutcomes, setCourseOutcomes] = useState<Record<string, number>>({});
  const [courseBusy, setCourseBusy] = useState(false);
  const [deletingCourseId, setDeletingCourseId] = useState<string | null>(null);
  const [courseNotice, setCourseNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const departmentId = getDepartmentId(user?.department);
  const departmentLabel = user?.department?.trim() || "Default prototype department";

  useEffect(() => {
    let active = true;
    api.listSkills()
      .then(({ items }) => {
        if (!active) return;
        setSkills(items);
        setCourseSkillId((current) => items.some((skill) => skill.id === current) ? current : items[0]?.id ?? "");
      })
      .catch((e: unknown) => {
        if (active) setCourseNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not load the skill list." });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([api.heatmap(activeRoleId, departmentId), api.curriculumDrift(activeRoleId, departmentId)])
      .then(([h, d]) => {
        if (!active) return;
        setHeatmap(h);
        setDrift(d);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load department analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeRoleId, departmentId, refreshKey, retryKey]);

  const handleSaveCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (Object.keys(courseOutcomes).length === 0) {
      setCourseNotice({ kind: "err", text: "Map at least one skill outcome before saving this course." });
      return;
    }
    setCourseBusy(true);
    setCourseNotice(null);
    try {
      const response = await api.addCourse(
        courseCode.trim(),
        courseTitle.trim(),
        courseSemester,
        courseOutcomes,
        departmentId,
      );
      setCourseNotice({ kind: "ok", text: response.message });
      setCourseCode("");
      setCourseTitle("");
      setCourseOutcomes({});
      refreshAll();
    } catch (e) {
      setCourseNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not save this course." });
    } finally {
      setCourseBusy(false);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    setDeletingCourseId(courseId);
    setCourseNotice(null);
    try {
      await api.deleteCourse(courseId, departmentId);
      setCourseNotice({ kind: "ok", text: "Course mapping removed from this department." });
      refreshAll();
    } catch (e) {
      setCourseNotice({ kind: "err", text: e instanceof Error ? e.message : "Could not remove this course." });
    } finally {
      setDeletingCourseId(null);
    }
  };

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p>{error}</p>
        <button
          onClick={() => setRetryKey((key) => key + 1)}
          className="mt-3 rounded-lg border border-amber-300 bg-white px-3 py-2 font-semibold hover:bg-amber-100"
        >
          Retry analytics
        </button>
      </div>
    );
  }
  if (loading || !heatmap || !drift) {
    return <div className="rounded-2xl border border-brand-line bg-white p-10 text-center text-sm text-slate-500">Loading teacher view…</div>;
  }

  const heatmapOption = {
    tooltip: { position: "top" },
    grid: { top: 20, left: 130, right: 20, bottom: 70 },
    xAxis: { type: "category", data: heatmap.students, splitArea: { show: true }, axisLabel: { rotate: 20, fontSize: 11, color: "#334155" } },
    yAxis: { type: "category", data: heatmap.skills, splitArea: { show: true }, axisLabel: { fontSize: 10, color: "#334155" } },
    visualMap: {
      min: 0,
      max: 5,
      calculable: true,
      orient: "horizontal",
      left: "center",
      bottom: 8,
      inRange: { color: ["#fee2e2", "#fde68a", "#a7f3d0", "#059669"] },
    },
    series: [
      {
        name: "Evidence-weighted level (0-5)",
        type: "heatmap",
        data: heatmap.heatmap_data,
        label: { show: true, fontSize: 10, color: "#0f172a" },
      },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand">Teacher View</p>
          <h1 className="text-3xl font-bold tracking-tight text-brand-ink">Class Progress & Syllabus Check</h1>
          <p className="mt-1 text-sm text-slate-600">
            Compares department skill evidence and mapped courses against <strong>{heatmap.role_title}</strong> requirements. Student labels are anonymized.
          </p>
        </div>
        <span className="rounded-full border border-brand-border bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-deep">
          Department: {departmentLabel}
        </span>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students in Scope" value={`${heatmap.cohort_size}`} detail="Real profiles; names hidden" icon={<Users size={19} />} accent="plum" />
        <StatCard label="Mapped Courses" value={`${drift.courses_analyzed}`} detail="Reference subjects + faculty mappings" icon={<BookMarked size={19} />} accent="teal" />
        <StatCard label="Curriculum Match" value={`${drift.summary.alignment_pct}%`} detail={`${drift.summary.aligned} role skills well covered`} icon={<BookMarked size={19} />} accent="ok" />
        <StatCard label="Curriculum Gaps" value={`${drift.summary.missing_from_syllabus + drift.summary.major_drift}`} detail="Role skills missing or undercovered" icon={<AlertCircle size={19} />} accent="warm" />
      </section>

      {/* Class Progress */}
      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-1 font-semibold text-slate-900">Anonymized Student Skill Evidence</h2>
        {heatmap.cohort_size === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-brand-canvas p-6 text-center text-sm text-slate-600">
            No student profiles are assigned to this department yet. Student skill evidence will appear here after they sign in and add evidence.
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              Evidence-weighted level = observed proficiency × evidence confidence, from 0 to 5. A zero means no recorded evidence, not proof that a student lacks the skill.
            </p>
            <ReactECharts option={heatmapOption} style={{ height: 390 }} />
          </>
        )}
      </section>

      <section className="rounded-2xl border border-brand-line bg-white p-5">
        <h2 className="mb-1 font-semibold text-slate-900">Department Skill-Gap Summary</h2>
        <p className="mb-4 text-xs text-slate-500">
          Role targets are compared with cohort averages. “At target” uses the full evidence-weighted level, not self-reported proficiency alone.
        </p>
        {heatmap.skill_summaries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-brand-canvas p-5 text-sm text-slate-600">
            No cohort skill data is available for this department and role.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-brand-line uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Skill</th>
                  <th className="py-2 pr-3">Role target</th>
                  <th className="py-2 pr-3">Avg. claimed</th>
                  <th className="py-2 pr-3">Avg. confidence</th>
                  <th className="py-2 pr-3">Effective level</th>
                  <th className="py-2 pr-3">Cohort gap</th>
                  <th className="py-2 pr-3">Claimed at target</th>
                  <th className="py-2 pr-3">Evidence at target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {heatmap.skill_summaries.map((item) => (
                  <tr key={item.skill_id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{item.skill_name}</td>
                    <td className="py-2.5 pr-3">{item.required_level.toFixed(1)}/5</td>
                    <td className="py-2.5 pr-3">{item.avg_proficiency.toFixed(1)}/5</td>
                    <td className="py-2.5 pr-3">{Math.round(item.avg_confidence * 100)}%</td>
                    <td className="py-2.5 pr-3">{item.avg_effective_level.toFixed(1)}/5</td>
                    <td className="py-2.5 pr-3 font-semibold text-rose-700">{item.cohort_gap.toFixed(1)}</td>
                    <td className="py-2.5 pr-3">{item.pct_meeting_claimed}%</td>
                    <td className="py-2.5 pr-3">{item.pct_meeting_verified}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Department curriculum */}
      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-1 font-semibold text-slate-900">Department Curriculum ({drift.courses_analyzed} Courses)</h2>
        <p className="mb-4 text-xs text-slate-500">
          Reference courses are a prototype template, not an institution-verified syllabus. Add your department’s courses and map each skill to the level taught.
        </p>
        {drift.courses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-brand-canvas p-5 text-sm text-slate-600">
            No courses are mapped to this department yet. Add the first course below to begin curriculum analysis.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {drift.courses.map((c) => (
              <div key={c.id} className="rounded-xl border border-brand-line bg-brand-canvas/70 p-3.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-brand">{c.code}</span>
                  <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-500 border border-brand-line">Sem {c.semester}</span>
                </div>
                <div className="mt-2 flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                  {!c.is_reference && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCourse(c.id)}
                      disabled={deletingCourseId === c.id}
                      aria-label={`Remove ${c.title}`}
                      className="rounded-md p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <span className="mt-2 inline-block rounded-full border border-brand-line bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {c.is_reference ? "Reference template" : "Faculty mapped"}
                </span>
                <p className="mt-1.5 text-[11px] text-slate-500">Covers {Object.keys(c.outcomes).length} skill(s)</p>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSaveCourse} className="mt-6 space-y-4 border-t border-brand-line pt-5">
          <div>
            <h3 className="font-semibold text-slate-900">Add or update a course mapping</h3>
            <p className="mt-1 text-xs text-slate-500">
              Saving a course code that already exists in this department updates its title, semester, and skill coverage. Changes are held in local demo memory and reset when the backend restarts.
            </p>
          </div>
          {courseNotice && (
            <p className={`rounded-lg border px-3 py-2 text-sm ${
              courseNotice.kind === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}>
              {courseNotice.text}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              Course code
              <input
                value={courseCode}
                onChange={(event) => setCourseCode(event.target.value)}
                required
                maxLength={20}
                placeholder="e.g. CS401"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              Course title
              <input
                value={courseTitle}
                onChange={(event) => setCourseTitle(event.target.value)}
                required
                maxLength={120}
                placeholder="e.g. Cloud Application Development"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              Semester
              <select
                value={courseSemester}
                onChange={(event) => setCourseSemester(Number(event.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                {Array.from({ length: 8 }, (_, index) => index + 1).map((semester) => (
                  <option key={semester} value={semester}>Semester {semester}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              Skill outcome
              <select
                value={courseSkillId}
                onChange={(event) => setCourseSkillId(event.target.value)}
                disabled={skills.length === 0}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal disabled:opacity-50"
              >
                {skills.map((skill) => <option key={skill.id} value={skill.id}>{skill.canonical_name}</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              Level taught (1–5)
              <select
                value={courseCoverage}
                onChange={(event) => setCourseCoverage(Number(event.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal"
              >
                {[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>{level} / 5</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={() => {
                if (courseSkillId) setCourseOutcomes((current) => ({ ...current, [courseSkillId]: courseCoverage }));
              }}
              disabled={!courseSkillId}
              className="self-end inline-flex items-center justify-center gap-2 rounded-lg border border-brand-line px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-brand-canvas disabled:opacity-50"
            >
              <Plus size={15} /> Add skill outcome
            </button>
          </div>
          {Object.keys(courseOutcomes).length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {Object.entries(courseOutcomes).map(([id, level]) => {
                const name = skills.find((skill) => skill.id === id)?.canonical_name ?? id;
                return (
                  <li key={id} className="inline-flex items-center gap-1.5 rounded-full border border-brand-line bg-brand-canvas px-3 py-1 text-xs font-medium text-slate-700">
                    {name}: {level}/5
                    <button
                      type="button"
                      onClick={() => setCourseOutcomes((current) => {
                        const next = { ...current };
                        delete next[id];
                        return next;
                      })}
                      aria-label={`Remove ${name} outcome`}
                      className="text-slate-500 hover:text-rose-700"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button
            type="submit"
            disabled={courseBusy || skills.length === 0}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {courseBusy ? "Saving course…" : "Save course mapping"}
          </button>
        </form>
      </section>

      {/* What's Missing in College Syllabus */}
      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-1 font-semibold text-slate-900">What's Missing in the Syllabus</h2>
        <p className="mb-4 text-xs text-slate-500">Compares the standard subjects above against what <strong>{drift.role_title}</strong> jobs ask for.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-brand-line uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Skill</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Job Needs</th>
                <th className="py-2 pr-3">Taught Level</th>
                <th className="py-2 pr-3">Gap</th>
                <th className="py-2 pr-3">Covered In</th>
                <th className="py-2 pr-3">Suggestion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {drift.items.map((item) => {
                const st = SEVERITY_STYLE[item.severity] ?? SEVERITY_STYLE.missing_from_syllabus;
                return (
                  <tr key={item.skill_id}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{item.skill_name}</td>
                    <td className="py-2.5 pr-3">
                      <span className={`rounded-full border px-2 py-0.5 font-semibold ${st.style}`}>{st.label}</span>
                    </td>
                    <td className="py-2.5 pr-3">{item.required_level.toFixed(1)}</td>
                    <td className="py-2.5 pr-3">{item.syllabus_coverage.toFixed(1)}</td>
                    <td className="py-2.5 pr-3 font-bold text-rose-700">{item.curriculum_gap.toFixed(1)}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.covering_courses.length ? item.covering_courses.join(", ") : "None yet"}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{item.suggested_action}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
