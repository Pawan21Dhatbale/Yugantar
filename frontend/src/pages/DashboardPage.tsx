import ReactECharts from "echarts-for-react";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  Layers,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type ReadinessSnapshot, type RoleAnalysisResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const BUCKET_LABELS: Record<string, string> = {
  met: "Ready",
  verify: "Needs test",
  learn_and_verify: "Learn & test",
  learn: "Need to learn",
};

const BUCKET_PILL: Record<string, string> = {
  met: "bg-brand-ok-soft text-brand-ok border-brand-border",
  verify: "bg-brand-warm-soft text-brand-warm border-brand-warm-border",
  learn_and_verify: "bg-brand-plum-soft text-brand-plum border-brand-plum-border",
  learn: "bg-brand-rose-soft text-brand-rose border-brand-rose-border",
};

const FOLDER_TONE: Record<string, string> = {
  met: "fill-brand-ok/15 text-brand-ok",
  verify: "fill-brand-warm/15 text-brand-warm",
  learn_and_verify: "fill-brand-plum/15 text-brand-plum",
  learn: "fill-brand-rose/15 text-brand-rose",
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

  const [openAnalysis, setOpenAnalysis] = useState(true);
  const [openSkills, setOpenSkills] = useState(true);
  const [openCharts, setOpenCharts] = useState(true);
  const [showAllTable, setShowAllTable] = useState(false);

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
      <div className="rounded-2xl border border-brand-line bg-white p-12 text-center text-sm text-brand-muted">
        Loading your workspace…
      </div>
    );
  }

  if (error || !analysis) {
    return (
      <div className="rounded-2xl border border-brand-warm-border bg-brand-warm-soft p-6 text-sm text-[#85461A]">
        <p className="font-semibold">Could not connect to the backend</p>
        <p className="mt-1">{error ?? "Please make sure the server is running."}</p>
      </div>
    );
  }

  const firstName = (user?.name || "Student").split(" ")[0];
  const hasEntries = Boolean(analysis.has_entries);
  const topSkills = analysis.items.slice(0, 8);
  const unprovenGap = Math.max(0, Math.round(analysis.claimed_readiness - analysis.verified_readiness));
  const displayedGridSkills = showAllTable ? analysis.items : analysis.items.slice(0, 11);

  const radarOption = {
    tooltip: {},
    legend: { bottom: 0, textStyle: { fontSize: 11, color: "#5F6B66" } },
    radar: {
      indicator: topSkills.map((s) => ({ name: s.skill_name, max: 5 })),
      radius: "60%",
      axisName: { color: "#1B2220", fontSize: 11 },
      splitLine: { lineStyle: { color: "#E5E2DA" } },
      splitArea: { areaStyle: { color: ["#FAF8F4", "#FFFFFF"] } },
    },
    series: [
      {
        type: "radar",
        data: [
          {
            value: topSkills.map((s) => s.required_level),
            name: "Job needs",
            lineStyle: { type: "dashed", width: 1.8, color: "#5B4B8A" },
            itemStyle: { color: "#5B4B8A" },
          },
          {
            value: topSkills.map((s) => s.current_level),
            name: "Listed claim",
            lineStyle: { width: 2, color: "#C86D2D" },
            itemStyle: { color: "#C86D2D" },
            areaStyle: { opacity: 0.1, color: "#C86D2D" },
          },
          {
            value: topSkills.map((s) => s.effective_level),
            name: "Proven by tests",
            lineStyle: { width: 2.3, color: "#0F5E4D" },
            itemStyle: { color: "#0F5E4D" },
            areaStyle: { opacity: 0.18, color: "#0F5E4D" },
          },
        ],
      },
    ],
  };

  const gapOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 10, right: 24, top: 14, bottom: 26, containLabel: true },
    xAxis: { type: "value", name: "Priority", axisLabel: { color: "#5F6B66", fontSize: 11 } },
    yAxis: {
      type: "category",
      inverse: true,
      data: topSkills.map((s) => s.skill_name),
      axisLabel: { color: "#1B2220", fontSize: 11 },
    },
    series: [
      {
        name: "Focus score",
        type: "bar",
        barWidth: 13,
        data: topSkills.map((s) => ({
          value: s.learning_priority,
          itemStyle: {
            borderRadius: [0, 6, 6, 0],
            color:
              s.action_bucket === "met"
                ? "#157347"
                : s.action_bucket === "verify"
                  ? "#C86D2D"
                  : s.action_bucket === "learn_and_verify"
                    ? "#5B4B8A"
                    : "#B43B32",
          },
        })),
      },
    ],
  };

  const trendOption = {
    tooltip: { trigger: "axis" },
    legend: { bottom: 0, textStyle: { fontSize: 11, color: "#5F6B66" } },
    grid: { left: 16, right: 16, top: 16, bottom: 38, containLabel: true },
    xAxis: {
      type: "category",
      data: snapshots.map((s, idx) => `#${idx + 1} ${s.trigger_event.replace(/_/g, " ").slice(0, 14)}`),
      axisLabel: { color: "#5F6B66", fontSize: 10 },
    },
    yAxis: { type: "value", min: 0, max: 100, axisLabel: { formatter: "{value}%", color: "#5F6B66" } },
    series: [
      {
        name: "Listed match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.claimed_readiness),
        lineStyle: { type: "dashed", color: "#C86D2D", width: 2 },
        itemStyle: { color: "#C86D2D" },
      },
      {
        name: "Proven match",
        type: "line",
        smooth: true,
        data: snapshots.map((s) => s.verified_readiness),
        lineStyle: { color: "#0F5E4D", width: 2.6 },
        itemStyle: { color: "#0F5E4D" },
        areaStyle: { opacity: 0.14, color: "#0F5E4D" },
      },
    ],
  };

  return (
    <div className="space-y-9">
      {/* Centered Greeting Headline with balanced color pills */}
      <section className="pt-1 text-center">
        <h1 className="text-3xl font-semibold tracking-[-0.025em] text-brand-ink sm:text-[40px]">
          {getGreeting()}, {firstName}
        </h1>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="rounded-full border border-brand-line bg-white px-3.5 py-1 font-medium text-brand-ink">
            {analysis.target_role}
          </span>
          <span className="tabular-nums rounded-full border border-brand-border bg-brand-ok-soft px-3.5 py-1 font-semibold text-brand-ok">
            {analysis.verified_readiness}% Proven
          </span>
          <span className="tabular-nums rounded-full border border-brand-warm-border bg-brand-warm-soft px-3.5 py-1 font-semibold text-brand-warm">
            {analysis.claimed_readiness}% Listed
          </span>
          <button
            onClick={() => navigate("/skills")}
            className="inline-flex items-center gap-1 rounded-full bg-brand px-3.5 py-1 font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus size={12} /> Add Skills
          </button>
        </div>
      </section>

      {!hasEntries && (
        <section className="mx-auto max-w-2xl rounded-2xl border border-dashed border-brand-border bg-brand-soft/60 p-7 text-center">
          <p className="text-base font-semibold text-brand-ink">Your profile is empty right now</p>
          <p className="mt-1.5 text-sm text-brand-muted">
            No fake numbers are pre-loaded. Add the skills you know, upload your resume PDF, or link
            GitHub to see your live score and study plan.
          </p>
          <button
            onClick={() => navigate("/skills")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus size={14} /> Add My First Skills
          </button>
        </section>
      )}

      {/* ==================== SECTION 1: ANALYSIS (3 Tastefully Colored Cards) ==================== */}
      <section>
        <button
          type="button"
          onClick={() => setOpenAnalysis((v) => !v)}
          className="mb-3.5 flex items-center gap-1.5 text-sm font-semibold text-brand-ink"
        >
          {openAnalysis ? <ChevronDown size={15} className="text-brand" /> : <ChevronRight size={15} />}
          Analysis
        </button>

        {openAnalysis && (
          <div className="grid gap-3.5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => {
                if (analysis.next_best_action?.type === "verify") {
                  setSelectedSkillForVerify(analysis.next_best_action.skill_id);
                  navigate("/assessments");
                } else {
                  navigate(hasEntries ? "/roadmap" : "/skills");
                }
              }}
              className="group relative flex items-start gap-3.5 overflow-hidden rounded-2xl border border-brand-border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <div className="absolute inset-x-0 top-0 h-[3px] bg-brand" />
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                <Sparkles size={18} strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-brand-ink">
                  {hasEntries && analysis.next_best_action
                    ? analysis.next_best_action.title
                    : "Start by adding your skills"}
                </p>
                <p className="mt-1 line-clamp-1 text-[11.5px] text-brand-muted">
                  {hasEntries && analysis.next_best_action
                    ? analysis.next_best_action.cta_label
                    : "Resume · GitHub · Manual entry"}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate("/assessments")}
              className="group relative flex items-start gap-3.5 overflow-hidden rounded-2xl border border-brand-warm-border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-warm" />
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-warm-soft text-brand-warm">
                <Layers size={18} strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-brand-ink">
                  {analysis.unverified_count} skill{analysis.unverified_count === 1 ? "" : "s"} awaiting proof
                </p>
                <p className="tabular-nums mt-1 text-[11.5px] text-brand-muted">
                  {unprovenGap}% claim-to-proof gap · Click to verify
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate("/roadmap")}
              className="group relative flex items-start gap-3.5 overflow-hidden rounded-2xl border border-brand-plum-border bg-white p-4 text-left transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <div className="absolute inset-x-0 top-0 h-[3px] bg-brand-plum" />
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-plum-soft text-brand-plum">
                <ShieldCheck size={18} strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-brand-ink">
                  {analysis.met_count} of {analysis.items.length} role skills ready
                </p>
                <p className="mt-1 text-[11.5px] text-brand-muted">
                  Open prerequisite-ordered study plan
                </p>
              </div>
            </button>
          </div>
        )}
      </section>

      {/* ==================== SECTION 2: SKILL MATRIX GRID ==================== */}
      <section>
        <button
          type="button"
          onClick={() => setOpenSkills((v) => !v)}
          className="mb-3.5 flex items-center gap-1.5 text-sm font-semibold text-brand-ink"
        >
          {openSkills ? <ChevronDown size={15} className="text-brand-plum" /> : <ChevronRight size={15} />}
          Skill matrix — {analysis.target_role}
        </button>

        {openSkills && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {displayedGridSkills.map((item) => {
              const isReady = item.action_bucket === "met";
              return (
                <button
                  key={item.skill_id}
                  type="button"
                  onClick={() => {
                    if (!isReady) {
                      setSelectedSkillForVerify(item.skill_id);
                      navigate("/assessments");
                    }
                  }}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-brand-line bg-white px-4 py-3.5 text-left transition hover:border-brand-border hover:shadow-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Folder size={20} className={`shrink-0 ${FOLDER_TONE[item.action_bucket]}`} />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-brand-ink">
                        {item.skill_name}
                      </p>
                      <p className="tabular-nums mt-0.5 truncate text-[11px] text-brand-muted">
                        Listed {item.current_level.toFixed(1)} · Trust {Math.round(item.confidence * 100)}% · Target {item.required_level.toFixed(1)}
                      </p>
                    </div>
                  </div>
                  {isReady ? (
                    <Star size={15} className="shrink-0 fill-[#E3B88C] text-[#C86D2D]" />
                  ) : (
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BUCKET_PILL[item.action_bucket]}`}
                    >
                      {BUCKET_LABELS[item.action_bucket]}
                    </span>
                  )}
                </button>
              );
            })}

            {analysis.items.length > 11 && (
              <button
                type="button"
                onClick={() => setShowAllTable((v) => !v)}
                className="flex items-center justify-center rounded-2xl border border-brand-border bg-brand-soft/60 px-4 py-3.5 text-xs font-semibold text-brand transition hover:bg-brand-soft"
              >
                {showAllTable ? "Show fewer" : `See all (${analysis.items.length})`}
              </button>
            )}
          </div>
        )}
      </section>

      {/* ==================== SECTION 3: ANALYTICS & PROGRESS ==================== */}
      <section>
        <button
          type="button"
          onClick={() => setOpenCharts((v) => !v)}
          className="mb-3.5 flex items-center gap-1.5 text-sm font-semibold text-brand-ink"
        >
          {openCharts ? <ChevronDown size={15} className="text-brand-warm" /> : <ChevronRight size={15} />}
          Analytics &amp; Progress
        </button>

        {openCharts && (
          <div className="space-y-4">
            <div className="grid gap-4 xl:grid-cols-2">
              <div className="rounded-2xl border border-brand-line bg-white p-5">
                <h2 className="text-sm font-semibold text-brand-ink">Skills vs. Role Benchmarks</h2>
                <p className="text-[11px] text-brand-muted">Scale 0 (none) to 5 (advanced mastery)</p>
                <ReactECharts option={radarOption} style={{ height: 300 }} />
              </div>
              <div className="rounded-2xl border border-brand-line bg-white p-5">
                <h2 className="text-sm font-semibold text-brand-ink">Priority Focus Areas</h2>
                <p className="text-[11px] text-brand-muted">
                  Green: ready · Amber: verify · Plum: learn &amp; verify · Coral: missing
                </p>
                <ReactECharts option={gapOption} style={{ height: 300 }} />
              </div>
            </div>

            {snapshots.length > 0 && (
              <div className="rounded-2xl border border-brand-line bg-white p-5">
                <div className="mb-1 flex items-center gap-2">
                  <TrendingUp size={16} className="text-brand" />
                  <h2 className="text-sm font-semibold text-brand-ink">Readiness Progress Over Time</h2>
                </div>
                <p className="text-[11px] text-brand-muted">
                  Refreshes automatically when you add evidence or finish assessments.
                </p>
                <ReactECharts option={trendOption} style={{ height: 220 }} />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
