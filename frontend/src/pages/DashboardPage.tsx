import ReactECharts from "echarts-for-react";
import { AlertTriangle, Award, PlusCircle, ShieldCheck, Sparkles, Target, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import StatCard from "../components/StatCard";
import { api, type ReadinessSnapshot, type RoleAnalysisResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const BUCKET_STYLES: Record<string, string> = {
  met: "bg-emerald-50 text-emerald-700 border-emerald-200",
  verify: "bg-amber-50 text-amber-800 border-amber-200",
  learn_and_verify: "bg-orange-50 text-orange-800 border-orange-200",
  learn: "bg-rose-50 text-rose-700 border-rose-200",
};

const BUCKET_LABELS: Record<string, string> = {
  met: "Ready",
  verify: "Needs a quick test",
  learn_and_verify: "Learn & test",
  learn: "Need to learn",
};

export default function DashboardPage() {
  const { user, activeRoleId, refreshKey, setSelectedSkillForVerify } = useAppContext();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState<RoleAnalysisResponse | null>(null);
  const [snapshots, setSnapshots] = useState<ReadinessSnapshot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([api.analyzeRole(activeRoleId), api.history(activeRoleId)])
      .then(([a, h]) => {
        if (active) {
          setAnalysis(a);
          setSnapshots(h.snapshots);
        }
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeRoleId, refreshKey]);

  if (loading && !analysis) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading your scores…</div>;
  }

  if (error || !analysis) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p className="font-semibold">Could not connect to the backend</p>
        <p className="mt-1">{error ?? "Please make sure the server is running."}</p>
      </div>
    );
  }

  const hasEntries = Boolean(analysis.has_entries);
  const topSkills = analysis.items.slice(0, 8);

  const radarOption = {
    tooltip: {},
    legend: { bottom: 0, textStyle: { fontSize: 11, color: "#475569" } },
    radar: {
      indicator: topSkills.map((s) => ({ name: s.skill_name, max: 5 })),
      radius: "60%",
      axisName: { color: "#334155", fontSize: 11 },
      splitArea: { areaStyle: { color: ["#f8fafc", "#ffffff"] } },
    },
    series: [
      {
        type: "radar",
        data: [
          {
            value: topSkills.map((s) => s.required_level),
            name: "Job needs",
            lineStyle: { type: "dashed", width: 2, color: "#64748b" },
            itemStyle: { color: "#64748b" },
          },
          {
            value: topSkills.map((s) => s.current_level),
            name: "What you listed",
            lineStyle: { width: 2, color: "#f59e0b" },
            itemStyle: { color: "#f59e0b" },
            areaStyle: { opacity: 0.08, color: "#f59e0b" },
          },
          {
            value: topSkills.map((s) => s.effective_level),
            name: "Proven by tests",
            lineStyle: { width: 2.5, color: "#4f46e5" },
            itemStyle: { color: "#4f46e5" },
            areaStyle: { opacity: 0.2, color: "#4f46e5" },
          },
        ],
      },
    ],
  };

  const gapOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 10, right: 24, top: 18, bottom: 26, containLabel: true },
    xAxis: { type: "value", name: "How urgent", axisLabel: { color: "#64748b", fontSize: 11 } },
    yAxis: {
      type: "category",
      inverse: true,
      data: topSkills.map((s) => s.skill_name),
      axisLabel: { color: "#334155", fontSize: 11 },
    },
    series: [
      {
        name: "Focus score",
        type: "bar",
        barWidth: 14,
        data: topSkills.map((s) => ({
          value: s.learning_priority,
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color:
              s.action_bucket === "met"
                ? "#10b981"
                : s.action_bucket === "verify"
                  ? "#f59e0b"
                  : "#4f46e5",
          },
        })),
      },
    ],
  };

  const trendOption = {
    tooltip: { trigger: "axis" },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    grid: { left: 16, right: 16, top: 18, bottom: 38, containLabel: true },
    xAxis: {
      type: "category",
      data: snapshots.map((s, idx) => `#${idx + 1} ${s.trigger_event.replace(/_/g, " ").slice(0, 14)}`),
      axisLabel: { color: "#64748b", fontSize: 10 },
    },
    yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%", color: "#64748b" } },
    series: [
      {
        name: "Listed match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.claimed_readiness),
        lineStyle: { type: "dashed", color: "#f59e0b", width: 2 },
        itemStyle: { color: "#f59e0b" },
      },
      {
        name: "Proven match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.verified_readiness),
        lineStyle: { color: "#4f46e5", width: 3 },
        itemStyle: { color: "#4f46e5" },
        areaStyle: { opacity: 0.14, color: "#4f46e5" },
      },
    ],
  };

  const unprovenGap = Math.max(0, Math.round(analysis.claimed_readiness - analysis.verified_readiness));

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-700">
            Welcome{user?.name ? `, ${user.name}` : ""}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{analysis.target_role} Match</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Compare the skills you say you know against what you have <strong>actually proven</strong> with GitHub, quizzes, or practice interviews.
          </p>
        </div>
        <button
          onClick={() => navigate("/skills")}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
        >
          <PlusCircle size={16} /> Add Skills
        </button>
      </section>

      {!hasEntries && (
        <section className="rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-6 text-center">
          <h2 className="text-lg font-bold text-slate-900">Your profile is empty right now</h2>
          <p className="mx-auto mt-1 max-w-xl text-sm text-slate-600">
            No fake numbers are pre-loaded. Add the skills you know (or upload your resume / link GitHub) to see your real score and study plan.
          </p>
          <button
            onClick={() => navigate("/skills")}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Add My First Skills →
          </button>
        </section>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Proven Match"
          value={`${analysis.verified_readiness}%`}
          detail="Score backed by tests or real code"
          icon={<ShieldCheck size={19} />}
        />
        <StatCard
          label="Listed Match"
          value={`${analysis.claimed_readiness}%`}
          detail={unprovenGap > 0 ? `${unprovenGap}% still needs proof` : "Add skills to see your score"}
          icon={<Target size={19} />}
        />
        <StatCard
          label="Needs a Quick Test"
          value={`${analysis.unverified_count}`}
          detail="Skills you listed without proof yet"
          icon={<AlertTriangle size={19} />}
        />
        <StatCard
          label="Skills Ready"
          value={`${analysis.met_count} / ${analysis.items.length}`}
          detail="Strong enough and proven"
          icon={<Award size={19} />}
        />
      </section>

      {hasEntries && analysis.next_best_action && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-indigo-50/40 p-5 shadow-sm">
          <div className="max-w-2xl">
            <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-700">
              <Sparkles size={15} />
              Best Next Step
            </div>
            <h2 className="text-lg font-bold text-slate-900">{analysis.next_best_action.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{analysis.next_best_action.reason}</p>
          </div>
          <button
            onClick={() => {
              if (analysis.next_best_action?.type === "verify") {
                setSelectedSkillForVerify(analysis.next_best_action.skill_id);
                navigate("/assessments");
              } else {
                navigate("/roadmap");
              }
            }}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            {analysis.next_best_action.cta_label} →
          </button>
        </section>
      )}

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">Your Skills vs. Job Needs</h2>
          <p className="text-xs text-slate-500">From 0 (none) to 5 (strong) for the top 8 job skills</p>
          <ReactECharts option={radarOption} style={{ height: 320 }} />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-semibold text-slate-900">What to Focus on First</h2>
          <p className="text-xs text-slate-500">Bigger bars mean more important skills you still need to build or prove</p>
          <ReactECharts option={gapOption} style={{ height: 320 }} />
        </div>
      </section>

      {snapshots.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-2 flex items-center gap-2">
            <TrendingUp size={18} className="text-indigo-600" />
            <h2 className="font-semibold text-slate-900">Your Progress Over Time</h2>
          </div>
          <p className="text-xs text-slate-500">Updates automatically every time you add a skill, connect GitHub, or finish a test.</p>
          <ReactECharts option={trendOption} style={{ height: 240 }} />
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-1 font-semibold text-slate-900">All Skills Needed for {analysis.target_role}</h2>
        <p className="mb-4 text-xs text-slate-500">Simple scores calculated from your entries and test results</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="py-2.5 pr-3">Skill</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 pr-3">Listed</th>
                <th className="py-2.5 pr-3">Trust</th>
                <th className="py-2.5 pr-3">Proven Level</th>
                <th className="py-2.5 pr-3">Job Needs</th>
                <th className="py-2.5 pr-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {analysis.items.map((item) => (
                <tr key={item.skill_id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-3 font-medium text-slate-900">
                    {item.skill_name}
                    {item.discrepancy_flag && (
                      <span
                        className="ml-2 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700"
                        title={item.discrepancy_note ?? ""}
                      >
                        test lower than claim
                      </span>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${BUCKET_STYLES[item.action_bucket]}`}>
                      {BUCKET_LABELS[item.action_bucket]}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-slate-700">{item.current_level.toFixed(1)}</td>
                  <td className="py-3 pr-3 text-slate-700">{Math.round(item.confidence * 100)}%</td>
                  <td className="py-3 pr-3 font-semibold text-indigo-700">{item.effective_level.toFixed(2)}</td>
                  <td className="py-3 pr-3 text-slate-600">{item.required_level.toFixed(1)}</td>
                  <td className="py-3 pr-3">
                    {item.action_bucket !== "met" && (
                      <button
                        onClick={() => {
                          setSelectedSkillForVerify(item.skill_id);
                          navigate("/assessments");
                        }}
                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        Take quick test
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
