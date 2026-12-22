import ReactECharts from "echarts-for-react";
import { AlertCircle, BookMarked, Plus, Trash2, Users } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import StatCard from "../components/StatCard";
import { api, type CurriculumDriftResponse, type HeatmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const SEVERITY_STYLE: Record<string, { style: string; label: string }> = {
  missing_from_syllabus: { style: "bg-rose-50 text-rose-700 border-rose-200", label: "Not taught" },
  major_drift: { style: "bg-amber-50 text-amber-800 border-amber-200", label: "Needs more depth" },
  minor_drift: { style: "bg-sky-50 text-sky-700 border-sky-200", label: "Almost enough" },
  aligned: { style: "bg-emerald-50 text-emerald-700 border-emerald-200", label: "Well covered" },
};

export default function FacultyPage() {
  const { activeRoleId, refreshKey, refreshAll } = useAppContext();
  const [heatmap, setHeatmap] = useState<HeatmapResponse | null>(null);
  const [drift, setDrift] = useState<CurriculumDriftResponse | null>(null);
  const [skillsList, setSkillsList] = useState<Array<{ id: string; canonical_name: string }>>([]);
  const [error, setError] = useState<string | null>(null);

  // Add college subject form
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [semester, setSemester] = useState(5);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [coverageLevel, setCoverageLevel] = useState(3);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    api.listSkills().then((r) => setSkillsList(r.items)).catch(() => {});
    Promise.all([api.heatmap(activeRoleId), api.curriculumDrift(activeRoleId)])
      .then(([h, d]) => {
        setHeatmap(h);
        setDrift(d);
      })
      .catch((e: Error) => setError(e.message));
  }, [activeRoleId, refreshKey]);

  const toggleSkill = (sid: string) => {
    setSelectedSkillIds((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  };

  const handleAddCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim() || selectedSkillIds.length === 0) {
      setNotice("Enter a subject code, subject name, and tick at least one skill it teaches.");
      return;
    }
    const outcomes: Record<string, number> = {};
    for (const sid of selectedSkillIds) outcomes[sid] = coverageLevel;
    try {
      const res = await api.addCourse(code.trim(), title.trim(), semester, outcomes);
      setNotice(res.message);
      setCode("");
      setTitle("");
      setSelectedSkillIds([]);
      refreshAll();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    try {
      await api.deleteCourse(courseId);
      refreshAll();
    } catch (err) {
      setNotice((err as Error).message);
    }
  };

  if (error) {
    return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">{error}</div>;
  }
  if (!heatmap || !drift) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading teacher view…</div>;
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
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-700">Teacher View</p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">Class Progress & Syllabus Check</h1>
        <p className="mt-1 text-sm text-slate-600">
          Shows <strong>only real students</strong> who signed in and entered skills, plus how your subjects match <strong>{heatmap.role_title}</strong>.
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Students Entered" value={`${heatmap.cohort_size}`} detail="Real student profiles only" icon={<Users size={19} />} />
        <StatCard label="Subjects Added" value={`${drift.courses_analyzed}`} detail="Entered by teachers below" icon={<BookMarked size={19} />} />
        <StatCard label="Syllabus Match" value={`${drift.summary.alignment_pct}%`} detail={`${drift.summary.aligned} job skills well covered`} icon={<BookMarked size={19} />} />
        <StatCard label="Missing / Weak" value={`${drift.summary.missing_from_syllabus + drift.summary.major_drift}`} detail="Skills to add or strengthen" icon={<AlertCircle size={19} />} />
      </section>

      {/* Class Progress */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-slate-900">Student Skill Levels</h2>
        {heatmap.cohort_size === 0 ? (
          <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No students have entered skills yet. Use the corner menu to switch to <strong>Student view</strong>, add your skills, then switch back here to see your live chart!
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-500">From 0 (red / not added) to 5 (green / strong)</p>
            <ReactECharts option={heatmapOption} style={{ height: 390 }} />
          </>
        )}
      </section>

      {/* Add College Subjects */}
      <section className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 flex items-center gap-2 font-semibold text-slate-900">
          <Plus size={18} className="text-indigo-600" />
          Add a College Subject (Syllabus)
        </h2>
        <p className="mb-4 text-xs text-slate-500">
          Tell the app which skills a subject teaches so it can show what's missing for {drift.role_title}.
        </p>

        {notice && <p className="mb-3 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-medium text-indigo-900">{notice}</p>}

        <form onSubmit={handleAddCourse} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-[0.7fr_1.4fr_0.6fr_0.8fr]">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Code (e.g., CS204)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Subject name (e.g., Database Systems)"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <select
              value={semester}
              onChange={(e) => setSemester(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Sem {s}
                </option>
              ))}
            </select>
            <select
              value={coverageLevel}
              onChange={(e) => setCoverageLevel(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value={2}>Intro (2/5)</option>
              <option value={3}>Good (3/5)</option>
              <option value={4}>Deep (4/5)</option>
            </select>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-600">Select skills taught in this subject:</p>
            <div className="flex flex-wrap gap-1.5">
              {skillsList.map((sk) => {
                const picked = selectedSkillIds.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    onClick={() => toggleSkill(sk.id)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      picked
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {sk.canonical_name}
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            Save Subject
          </button>
        </form>

        {drift.courses.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            {drift.courses.map((c) => (
              <span key={c.id} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                <strong>{c.code}</strong> {c.title} (Sem {c.semester})
                <button onClick={() => handleDeleteCourse(c.id)} className="text-slate-400 hover:text-rose-600" title="Delete subject">
                  <Trash2 size={13} />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* What's Missing in College Syllabus */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-slate-900">What's Missing in Your Syllabus</h2>
        <p className="mb-4 text-xs text-slate-500">Compares the subjects you added against what {drift.role_title} jobs ask for.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Skill</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Job Needs</th>
                <th className="py-2 pr-3">Taught Level</th>
                <th className="py-2 pr-3">Gap</th>
                <th className="py-2 pr-3">Subjects</th>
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
