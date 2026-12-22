import ReactECharts from "echarts-for-react";
import { AlertCircle, BookMarked, Users } from "lucide-react";
import { useEffect, useState } from "react";
import StatCard from "../components/StatCard";
import { api, type CurriculumDriftResponse, type HeatmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const SEVERITY_STYLE: Record<string, { style: string; label: string }> = {
  missing_from_syllabus: { style: "bg-rose-50 text-rose-700 border-rose-200", label: "Not taught" },
  major_drift: { style: "bg-amber-50 text-amber-800 border-amber-200", label: "Needs more depth" },
  minor_drift: { style: "bg-neutral-100 text-neutral-700 border-neutral-300", label: "Almost enough" },
  aligned: { style: "bg-emerald-50 text-emerald-700 border-emerald-200", label: "Well covered" },
};

export default function FacultyPage() {
  const { activeRoleId, refreshKey } = useAppContext();
  const [heatmap, setHeatmap] = useState<HeatmapResponse | null>(null);
  const [drift, setDrift] = useState<CurriculumDriftResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    Promise.all([api.heatmap(activeRoleId), api.curriculumDrift(activeRoleId)])
      .then(([h, d]) => {
        setHeatmap(h);
        setDrift(d);
      })
      .catch((e: Error) => setError(e.message));
  }, [activeRoleId, refreshKey]);

  if (error) {
    return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">{error}</div>;
  }
  if (!heatmap || !drift) {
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
        name: "Skill Level (0-5)",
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
            Compares the standard college syllabus against <strong>{heatmap.role_title}</strong> job needs, and shows real students who entered skills.
          </p>
        </div>
        <span className="rounded-full border border-brand-border bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-deep">
          Standard Syllabus Pre-loaded ({drift.courses_analyzed} subjects)
        </span>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students Entered" value={`${heatmap.cohort_size}`} detail="Real student profiles only" icon={<Users size={19} />} accent="plum" />
        <StatCard label="Syllabus Subjects" value={`${drift.courses_analyzed}`} detail="CS201 – CS402 standard syllabus" icon={<BookMarked size={19} />} accent="teal" />
        <StatCard label="Syllabus Match" value={`${drift.summary.alignment_pct}%`} detail={`${drift.summary.aligned} job skills well covered`} icon={<BookMarked size={19} />} accent="ok" />
        <StatCard label="Missing / Weak" value={`${drift.summary.missing_from_syllabus + drift.summary.major_drift}`} detail="Skills to add or strengthen" icon={<AlertCircle size={19} />} accent="warm" />
      </section>

      {/* Class Progress */}
      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-1 font-semibold text-slate-900">Student Skill Levels</h2>
        {heatmap.cohort_size === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-brand-canvas p-6 text-center text-sm text-slate-600">
            No students have entered skills yet. Sign in with a <strong>@student.*</strong> email to add skills, and they will show up here automatically.
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-500">From 0 (red / not added) to 5 (green / strong)</p>
            <ReactECharts option={heatmapOption} style={{ height: 390 }} />
          </>
        )}
      </section>

      {/* Predefined Syllabus Overview */}
      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-1 font-semibold text-slate-900">Pre-loaded College Syllabus ({drift.courses_analyzed} Subjects)</h2>
        <p className="mb-4 text-xs text-slate-500">Standard Computer Engineering subjects used to check job readiness — no manual setup needed.</p>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {drift.courses.map((c) => (
            <div key={c.id} className="rounded-xl border border-brand-line bg-brand-canvas/70 p-3.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-brand">{c.code}</span>
                <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-500 border border-brand-line">Sem {c.semester}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">{c.title}</p>
              <p className="mt-1 text-[11px] text-slate-500">Covers {Object.keys(c.outcomes).length} skill(s)</p>
            </div>
          ))}
        </div>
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
