import ReactECharts from "echarts-for-react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import StatCard from "../components/StatCard";
import { api, type ReadinessSnapshot, type RoleAnalysisResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const BUCKET_STYLES: Record<string, string> = {
  met: "bg-brand-ok-soft text-brand-ok border-brand-ok-border",
  verify: "bg-brand-warm-soft text-brand-warm-ink border-brand-warm-border",
  learn_and_verify: "bg-brand-plum-soft text-brand-plum-ink border-brand-plum-border",
  learn: "bg-brand-rose-soft text-brand-rose-ink border-brand-rose-border",
};

const BUCKET_LABELS: Record<string, string> = {
  met: "Ready",
  verify: "Needs a quick test",
  learn_and_verify: "Learn & test",
  learn: "Need to learn",
};

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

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
    return (
      <div className="rounded-2xl border border-brand-line bg-white p-12 text-center text-sm font-medium text-brand-muted shadow-sm">
        Loading your scores…
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="rounded-2xl border border-brand-warm-border bg-brand-warm-soft p-6 text-sm text-brand-warm-ink">
        <p className="font-bold">Could not connect to the backend</p>
        <p className="mt-1">{error ?? "Please make sure the server is running."}</p>
      </div>
    );
  }

  const hasEntries = Boolean(analysis.has_entries);
  const topSkills = analysis.items.slice(0, 8);
  const unprovenGap = Math.max(0, Math.round(analysis.claimed_readiness - analysis.verified_readiness));
  const firstName = (user?.name || "Student").split(" ")[0];

  const radarOption = {
    tooltip: {},
    legend: { bottom: 0, textStyle: { fontSize: 11, color: "#4A5652" } },
    radar: {
      indicator: topSkills.map((s) => ({ name: s.skill_name, max: 5 })),
      radius: "60%",
      axisName: { color: "#161E1C", fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: "#DEDCD4" } },
      splitArea: { areaStyle: { color: ["#FAF8F4", "#FFFFFF"] } },
    },
    series: [
      {
        type: "radar",
        data: [
          {
            value: topSkills.map((s) => s.required_level),
            name: "Job needs",
            lineStyle: { type: "dashed", width: 2, color: "#624799" },
            itemStyle: { color: "#624799" },
          },
          {
            value: topSkills.map((s) => s.current_level),
            name: "What you listed",
            lineStyle: { width: 2, color: "#C96A22" },
            itemStyle: { color: "#C96A22" },
            areaStyle: { opacity: 0.1, color: "#C96A22" },
          },
          {
            value: topSkills.map((s) => s.effective_level),
            name: "Proven by tests",
            lineStyle: { width: 2.5, color: "#0F6B56" },
            itemStyle: { color: "#0F6B56" },
            areaStyle: { opacity: 0.2, color: "#0F6B56" },
          },
        ],
      },
    ],
  };

  const gapOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 10, right: 24, top: 18, bottom: 26, containLabel: true },
    xAxis: { type: "value", name: "Priority", axisLabel: { color: "#4A5652", fontSize: 11 } },
    yAxis: {
      type: "category",
      inverse: true,
      data: topSkills.map((s) => s.skill_name),
      axisLabel: { color: "#161E1C", fontSize: 11, fontWeight: 500 },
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
                ? "#147A4B"
                : s.action_bucket === "verify"
                  ? "#C96A22"
                  : s.action_bucket === "learn_and_verify"
                    ? "#624799"
                    : "#B9382E",
          },
        })),
      },
    ],
  };

  const trendOption = {
    tooltip: { trigger: "axis" },
    legend: { bottom: 0, textStyle: { fontSize: 11, color: "#4A5652" } },
    grid: { left: 16, right: 16, top: 18, bottom: 38, containLabel: true },
    xAxis: {
      type: "category",
      data: snapshots.map((s, idx) => `#${idx + 1} ${s.trigger_event.replace(/_/g, " ").slice(0, 14)}`),
      axisLabel: { color: "#4A5652", fontSize: 10 },
    },
    yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%", color: "#4A5652" } },
    series: [
      {
        name: "Listed match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.claimed_readiness),
        lineStyle: { type: "dashed", color: "#C96A22", width: 2 },
        itemStyle: { color: "#C96A22" },
      },
      {
        name: "Proven match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.verified_readiness),
        lineStyle: { color: "#0F6B56", width: 3 },
        itemStyle: { color: "#0F6B56" },
        areaStyle: { opacity: 0.15, color: "#0F6B56" },
      },
    ],
  };

  return (
    <div className="space-y-6">
      {/* Vibrant Light Header Banner (zero clipping, clear contrast) */}
      <section className="relative overflow-hidden rounded-2xl border border-brand-border bg-gradient-to-br from-brand-soft via-white to-brand-warm-soft/60 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center rounded-full border border-brand-border bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-deep">
              {getGreeting()}, {firstName}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-brand-ink sm:text-3xl">
              {analysis.target_role} Match
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-brand-muted">
              Compare the skills you say you know against what you have{" "}
              <strong className="text-brand-ink">actually proven</strong> with GitHub, 15-question
              quizzes, or practice interviews.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              onClick={() => navigate("/skills")}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover"
            >
              <PlusCircle size={16} /> Add Skills
            </button>
            <button
              onClick={() => navigate("/assessments")}
              className="inline-flex items-center gap-2 rounded-xl border border-brand-warm-border bg-brand-warm-soft px-4 py-2.5 text-sm font-bold text-brand-warm-ink transition hover:bg-[#fae2c7]"
            >
              Verify Skills <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {!hasEntries && (
        <section className="rounded-2xl border-2 border-dashed border-brand-border bg-white p-7 text-center shadow-sm">
          <h2 className="text-lg font-bold text-brand-ink">Your profile is empty right now</h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm text-brand-muted">
            No fake numbers are pre-loaded. Add the skills you know, upload your resume PDF, or link
            GitHub to see your real score and study plan.
          </p>
          <button
            onClick={() => navigate("/skills")}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-hover"
          >
            Add My First Skills <ArrowRight size={15} />
          </button>
        </section>
      )}

      {/* Restored 4 Colorful KPI StatCard Boxes */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Proven Match"
          value={`${analysis.verified_readiness}%`}
          detail="Score backed by tests or real code"
          icon={<ShieldCheck size={19} />}
          accent="ok"
        />
        <StatCard
          label="Listed Match"
          value={`${analysis.claimed_readiness}%`}
          detail={unprovenGap > 0 ? `${unprovenGap}% still needs proof` : "Add skills to see your score"}
          icon={<Target size={19} />}
          accent="plum"
        />
        <StatCard
          label="Needs a Quick Test"
          value={`${analysis.unverified_count}`}
          detail="Skills listed without proof yet"
          icon={<AlertTriangle size={19} />}
          accent="warm"
        />
        <StatCard
          label="Skills Ready"
          value={`${analysis.met_count} / ${analysis.items.length}`}
          detail="Strong enough and proven"
          icon={<Award size={19} />}
          accent="teal"
        />
      </section>

      {/* Best Next Step Action Box */}
      {hasEntries && analysis.next_best_action && (
        <section className="relative overflow-hidden rounded-2xl border border-brand-warm-border bg-gradient-to-r from-brand-warm-soft via-white to-brand-soft/60 p-5 shadow-sm md:p-6">
          <div className="absolute bottom-0 left-0 top-0 w-1.5 bg-brand-warm" />
          <div className="flex flex-wrap items-center justify-between gap-4 pl-2">
            <div className="max-w-2xl">
              <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-warm-ink">
                <Sparkles size={15} />
                Best Next Step
              </div>
              <h2 className="text-lg font-bold text-brand-ink">{analysis.next_best_action.title}</h2>
              <p className="mt-1 text-sm text-brand-muted">{analysis.next_best_action.reason}</p>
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
              className="inline-flex items-center gap-2 rounded-xl bg-brand-warm px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-warm-hover"
            >
              {analysis.next_best_action.cta_label} <ArrowRight size={15} />
            </button>
          </div>
        </section>
      )}

      {/* Charts */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="rounded-2xl border border-brand-line bg-white p-5 shadow-sm">
          <h2 className="font-bold text-brand-ink">Your Skills vs. Job Needs</h2>
          <p className="text-xs font-medium text-brand-muted">
            From 0 (none) to 5 (strong) for the top 8 job skills
          </p>
          <ReactECharts option={radarOption} style={{ height: 320 }} />
        </div>
        <div className="rounded-2xl border border-brand-line bg-white p-5 shadow-sm">
          <h2 className="font-bold text-brand-ink">What to Focus on First</h2>
          <p className="text-xs font-medium text-brand-muted">
            Green: ready · Amber: verify · Plum: learn &amp; test · Coral: missing
          </p>
          <ReactECharts option={gapOption} style={{ height: 320 }} />
        </div>
      </section>

      {snapshots.length > 0 && (
        <section className="rounded-2xl border border-brand-line bg-white p-5 shadow-sm">
          <div className="mb-1 flex items-center gap-2">
            <TrendingUp size={18} className="text-brand" />
            <h2 className="font-bold text-brand-ink">Your Progress Over Time</h2>
          </div>
          <p className="text-xs font-medium text-brand-muted">
            Updates automatically every time you add a skill, connect GitHub, or finish a quiz.
          </p>
          <ReactECharts option={trendOption} style={{ height: 240 }} />
        </section>
      )}

      {/* Restored Structured Role Requirements Table with Inline Progress Bars */}
      <section className="overflow-hidden rounded-2xl border border-brand-line bg-white shadow-sm">
        <div className="border-b border-brand-line bg-brand-canvas/60 px-5 py-4">
          <h2 className="font-bold text-brand-ink">All Skills Needed for {analysis.target_role}</h2>
          <p className="text-xs font-medium text-brand-muted">
            Simple deterministic scores calculated from your entries and test results
          </p>
        </div>
        <div className="overflow-x-auto px-5 pb-4">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-brand-line text-[11px] font-bold uppercase tracking-wider text-brand-muted">
                <th className="py-3 pr-3">Skill</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 pr-3">Listed</th>
                <th className="py-3 pr-3">Trust</th>
                <th className="py-3 pr-3">Proven vs. Target</th>
                <th className="py-3 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line/70">
              {analysis.items.map((item) => {
                const pct = Math.min(100, Math.round((item.effective_level / Math.max(item.required_level, 0.1)) * 100));
                return (
                  <tr key={item.skill_id} className="transition hover:bg-brand-canvas/60">
                    <td className="py-3.5 pr-3 font-semibold text-brand-ink">
                      {item.skill_name}
                      {item.discrepancy_flag && (
                        <span
                          className="ml-2 rounded-md border border-brand-rose-border bg-brand-rose-soft px-1.5 py-0.5 text-[10px] font-bold text-brand-rose-ink"
                          title={item.discrepancy_note ?? ""}
                        >
                          test lower than claim
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pr-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-bold ${BUCKET_STYLES[item.action_bucket]}`}
                      >
                        {BUCKET_LABELS[item.action_bucket]}
                      </span>
                    </td>
                    <td className="tabular-nums py-3.5 pr-3 font-medium text-brand-ink">
                      {item.current_level.toFixed(1)}
                    </td>
                    <td className="tabular-nums py-3.5 pr-3 font-medium text-brand-ink">
                      {Math.round(item.confidence * 100)}%
                    </td>
                    <td className="py-3.5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-2.5 w-28 overflow-hidden rounded-full bg-brand-line">
                          <div
                            className={`h-full rounded-full ${
                              item.action_bucket === "met"
                                ? "bg-brand-ok"
                                : item.action_bucket === "verify"
                                  ? "bg-brand-warm"
                                  : item.action_bucket === "learn_and_verify"
                                    ? "bg-brand-plum"
                                    : "bg-brand-rose"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-xs font-bold text-brand-ink">
                          {item.effective_level.toFixed(1)} / {item.required_level.toFixed(1)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-3 text-right">
                      {item.action_bucket !== "met" ? (
                        <button
                          onClick={() => {
                            setSelectedSkillForVerify(item.skill_id);
                            navigate("/assessments");
                          }}
                          className="rounded-lg border border-brand-border bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-deep transition hover:bg-brand hover:text-white"
                        >
                          Take quick test
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-brand-ok">Verified ✓</span>
                      )}
                    </td>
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
