import {
  ArrowUpRight,
  AlertCircle,
  Check,
  Circle,
  Clock3,
  Code2,
  ExternalLink,
  Github,
  GraduationCap,
  Sparkles,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, type RoleAnalysisResponse, type RoadmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const cardClass =
  "rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6";

function CardHeading({
  eyebrow,
  title,
  icon: Icon,
}: {
  eyebrow: string;
  title: string;
  icon: typeof Target;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">{eyebrow}</p>
        <h2 className="mt-1 text-base font-semibold tracking-tight text-slate-900">{title}</h2>
      </div>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500">
        <Icon size={17} strokeWidth={1.8} />
      </span>
    </div>
  );
}

function ReadinessRing({ score }: { score: number }) {
  const normalizedScore = Math.max(0, Math.min(100, score));
  const circumference = 2 * Math.PI * 41;

  return (
    <div className="flex items-center gap-5">
      <div className="relative h-[118px] w-[118px] shrink-0">
        <svg
          viewBox="0 0 100 100"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={`${Math.round(normalizedScore)}% verified readiness`}
        >
          <circle cx="50" cy="50" r="41" fill="none" stroke="#E2E8F0" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r="41"
            fill="none"
            stroke="#2563EB"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${(normalizedScore / 100) * circumference} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[29px] font-bold leading-none tracking-tight text-slate-900">
            {Math.round(normalizedScore)}%
          </span>
          <span className="mt-1 text-[10px] font-medium text-slate-500">verified readiness</span>
        </div>
      </div>
      <div className="min-w-0">
        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Proficiency weighted by the confidence of your recorded evidence.
        </p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { user, activeRoleId, refreshKey, refreshAll } = useAppContext();
  const [analysis, setAnalysis] = useState<RoleAnalysisResponse | null>(null);
  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setAnalysis(null);
    setRoadmap(null);

    Promise.all([api.analyzeRole(activeRoleId), api.roadmap(activeRoleId)])
      .then(([analysisResult, roadmapResult]) => {
        if (cancelled) return;
        setAnalysis(analysisResult);
        setRoadmap(roadmapResult);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load dashboard data.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeRoleId, refreshKey]);

  useEffect(() => {
    if (hash === "#market-fit") {
      document.getElementById("market-fit")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [hash]);

  const benchmarkData = useMemo(
    () =>
      (analysis?.items ?? []).slice(0, 6).map((item) => ({
        skill: item.skill_name,
        you: Math.round((item.effective_level / 5) * 100),
        industry: Math.round((item.required_level / 5) * 100),
      })),
    [analysis],
  );
  const skillGroups = useMemo(
    () => [
      {
        title: "Readiness threshold",
        detail: "At least 78% of the role level and 55% evidence confidence",
        items: (analysis?.items ?? [])
          .filter((item) => item.action_bucket === "met")
          .map((item) => ({
            label: item.skill_name,
            detail: `Proven ${item.effective_level}/5 of ${item.required_level}/5; evidence confidence ${Math.round(item.confidence * 100)}%.`,
          })),
        className: "border-emerald-200 bg-emerald-50 text-emerald-800",
        markerClass: "bg-emerald-500",
      },
      {
        title: "Needs verification",
        detail: "Your claimed level needs stronger evidence",
        items: (analysis?.items ?? [])
          .filter((item) => item.action_bucket === "verify")
          .map((item) => ({
            label: item.skill_name,
            detail: `Claimed ${item.current_level}/5; evidence confidence ${Math.round(item.confidence * 100)}%.`,
          })),
        className: "border-amber-200 bg-amber-50 text-amber-800",
        markerClass: "bg-amber-500",
      },
      {
        title: "Skill gap",
        detail: "Practice to reach the target role level",
        items: (analysis?.items ?? [])
          .filter((item) => item.action_bucket === "learn")
          .map((item) => ({
            label: item.skill_name,
            detail: `Proven ${item.effective_level}/5; role target ${item.required_level}/5.`,
          })),
        className: "border-rose-200 bg-rose-50 text-rose-800",
        markerClass: "bg-rose-500",
      },
      {
        title: "Learn and verify",
        detail: "Build the skill and provide practical proof",
        items: (analysis?.items ?? [])
          .filter((item) => item.action_bucket === "learn_and_verify")
          .map((item) => ({
            label: item.skill_name,
            detail: `Proven ${item.effective_level}/5; role target ${item.required_level}/5.`,
          })),
        className: "border-violet-200 bg-violet-50 text-violet-800",
        markerClass: "bg-violet-500",
      },
    ],
    [analysis],
  );

  if (loading) {
    return (
      <div className={`${cardClass} p-10 text-center text-sm text-slate-500`}>
        Loading your target-role dashboard…
      </div>
    );
  }

  if (error || !analysis || !roadmap) {
    return (
      <div className="rounded-xl border border-rose-200 bg-white p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 shrink-0 text-rose-600" size={18} />
          <div>
            <h1 className="text-sm font-semibold text-slate-900">Dashboard data unavailable</h1>
            <p className="mt-1 text-sm text-slate-600">{error ?? "The selected role could not be analyzed."}</p>
            <button
              type="button"
              onClick={refreshAll}
              className="mt-4 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const totalSkills = analysis.items.length;
  const metPercent = totalSkills ? (analysis.met_count / totalSkills) * 100 : 0;
  const averageConfidence = totalSkills
    ? (analysis.items.reduce((sum, item) => sum + item.confidence, 0) / totalSkills) * 100
    : 0;
  const average = (key: "you" | "industry") =>
    benchmarkData.length
      ? Math.round(benchmarkData.reduce((sum, item) => sum + item[key], 0) / benchmarkData.length)
      : 0;
  const roadmapSteps = roadmap.ordered_steps.slice(0, 4);
  const alignmentSkills = analysis.items.slice(0, 4);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
            <Sparkles size={12} /> YOUR CAREER SNAPSHOT
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[28px]">
            Welcome, {user?.name || "Student"} <span aria-hidden="true">👋</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Your path to becoming a {analysis.target_role}, at a glance.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
          <Clock3 size={13} /> Calculated from your saved skill evidence
        </div>
      </section>

      {analysis.has_entries === false && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span>
            No skill evidence is recorded yet. These scores show a cold start, not a judgment of your ability.
          </span>
          <button
            type="button"
            onClick={() => navigate("/skills")}
            className="shrink-0 font-semibold text-amber-900 underline underline-offset-2"
          >
            Add skills and evidence
          </button>
        </div>
      )}

      <section className="grid gap-5 xl:grid-cols-3">
        <article className={cardClass}>
          <CardHeading eyebrow="Career health" title="Employability Readiness Score" icon={Target} />
          <ReadinessRing score={analysis.verified_readiness} />
          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            {[
              { label: "Claimed readiness", score: analysis.claimed_readiness },
              { label: "At readiness threshold", score: metPercent },
              { label: "Evidence confidence", score: averageConfidence },
            ].map(({ label, score }) => (
              <div key={label} className="flex items-center gap-3">
                <span className="w-[125px] text-xs font-medium text-slate-600">{label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${Math.max(0, Math.min(100, score))}%` }}
                  />
                </div>
                <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-700">
                  {Math.round(score)}%
                </span>
              </div>
            ))}
          </div>
        </article>

        <article className={cardClass}>
          <CardHeading eyebrow="You vs. role requirements" title="Skills Benchmark Comparison" icon={Code2} />
          <div className="mb-3 flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <span className="inline-flex items-center gap-2 font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-blue-600" /> Your evidence <b className="text-slate-900">(Avg: {average("you")}%)</b>
            </span>
            <span className="inline-flex items-center gap-2 font-medium text-slate-600">
              <span className="h-2 w-2 rounded-full bg-indigo-400" /> Role requirement <b className="text-slate-900">(Avg: {average("industry")}%)</b>
            </span>
          </div>
          <div className="h-[265px] w-full" aria-label="Radar chart comparing evidence-weighted skills with role requirements">
            {benchmarkData.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={benchmarkData} outerRadius="68%">
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: "#64748B", fontSize: 10 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    border: "1px solid #E2E8F0",
                    borderRadius: 10,
                    boxShadow: "0 8px 24px rgba(15,23,42,.08)",
                    fontSize: 12,
                  }}
                  formatter={(value, name) => [`${value}%`, name === "you" ? "Your evidence" : "Role requirement"]}
                />
                <Radar
                  name="Role requirement"
                  dataKey="industry"
                  stroke="#818CF8"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  fill="#818CF8"
                  fillOpacity={0.08}
                />
                <Radar
                  name="Your evidence"
                  dataKey="you"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="#3B82F6"
                  fillOpacity={0.2}
                />
                <Legend
                  verticalAlign="bottom"
                  iconType="circle"
                  iconSize={7}
                  formatter={(value) => <span className="text-xs text-slate-500">{value}</span>}
                />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="grid h-full place-items-center rounded-lg bg-slate-50 text-center text-xs text-slate-500">
                No skill requirements are configured for this role yet.
              </div>
            )}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            Shows up to six highest-priority role skills. Levels are scaled from 0–5.
          </p>
        </article>

        <article className={cardClass}>
          <CardHeading eyebrow="Your skill profile" title="Skill-Gap Matrix" icon={GraduationCap} />
          {skillGroups.some((group) => group.items.length > 0) ? (
            <div className="space-y-5">
              {skillGroups
                .filter((group) => group.items.length > 0)
                .map((group) => (
                  <SkillGroup
                    key={group.title}
                    title={group.title}
                    detail={group.detail}
                    items={group.items}
                    className={group.className}
                    markerClass={group.markerClass}
                  />
                ))}
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
              No skill requirements are available for this role yet.
            </p>
          )}
          <button
            type="button"
            onClick={() => navigate("/roadmap")}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          >
            View {roadmap.recommended_resources.length} Recommended Resources <ExternalLink size={14} />
          </button>
        </article>
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <article className={cardClass}>
          <CardHeading eyebrow="Personalized by AI" title="AI Action Roadmap" icon={Sparkles} />
          {roadmapSteps.length ? (
            <div className="space-y-0">
              {roadmapSteps.map((step, index) => (
                <RoadmapStep
                  key={step.skill_id}
                  number={String(step.step).padStart(2, "0")}
                  title={step.skill_name}
                  detail={step.action}
                  status={
                    step.status === "met"
                      ? "met"
                      : step.status === "verify"
                        ? "verify"
                        : "upcoming"
                  }
                  last={index === roadmapSteps.length - 1}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-lg bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
              No roadmap steps are available for this role yet.
            </p>
          )}
          <button
            type="button"
            onClick={() => navigate("/roadmap")}
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
          >
            Open full roadmap <ArrowUpRight size={14} />
          </button>
        </article>

        <article id="market-fit" className={`${cardClass} scroll-mt-24`}>
          <CardHeading eyebrow="Selected role · configured requirements" title="Target Role Alignment" icon={Target} />
          <div className="rounded-lg border border-blue-100 bg-blue-50/70 p-4">
            <p className="text-xs font-medium text-blue-800">Skills at readiness threshold</p>
            <p className="mt-1 flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
              {analysis.met_count} of {totalSkills} skills
              <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-blue-700">
                {Math.round(metPercent)}%
              </span>
            </p>
          </div>
          <div className="mt-6 space-y-5">
            {alignmentSkills.map((item) => {
              const match =
                item.required_level > 0
                  ? Math.max(0, Math.min(100, (item.effective_level / item.required_level) * 100))
                  : 100;
              return (
              <div key={item.skill_id}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-slate-600">{item.skill_name}</span>
                  <span className="text-xs font-semibold tabular-nums text-slate-800">{Math.round(match)}%</span>
                </div>
                <div
                  className="h-2 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                  aria-label={`${item.skill_name} role requirement match`}
                  aria-valuenow={Math.round(match)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="h-full rounded-full bg-blue-600" style={{ width: `${match}%` }} />
                </div>
              </div>
              );
            })}
          </div>
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              <p className="text-xs text-slate-500">Evidence still to verify</p>
              <p className="mt-0.5 text-lg font-bold tracking-tight text-slate-900">
                {analysis.unverified_count} <span className="text-xs font-medium text-slate-500">skill{analysis.unverified_count === 1 ? "" : "s"}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/skills")}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
            >
              View skill gaps <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-400">
            <Clock3 size={12} /> Based on this role’s configured skill requirements, not live job listings.
          </div>
        </article>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
        <span className="inline-flex items-center gap-2"><Github size={14} /> Connect your work to keep your profile up to date.</span>
        <button
          type="button"
          onClick={() => navigate("/skills")}
          className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:text-blue-800"
        >
          Sync GitHub &amp; resume <ArrowUpRight size={13} />
        </button>
      </div>
    </div>
  );
}

function SkillGroup({
  title,
  detail,
  items,
  className,
  markerClass,
}: {
  title: string;
  detail: string;
  items: Array<{ label: string; detail: string }>;
  className: string;
  markerClass: string;
}) {
  return (
    <div>
      <div className="mb-2 flex items-start gap-2">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${markerClass}`} />
        <div>
          <p className="text-xs font-semibold capitalize text-slate-800">{title}</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{detail}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 pl-4">
        {items.map((item) => (
          <span
            key={item.label}
            title={item.detail}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${className}`}
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function RoadmapStep({
  number,
  title,
  detail,
  status,
  last,
  children,
}: {
  number: string;
  title: string;
  detail: string;
  status: "met" | "verify" | "upcoming";
  last: boolean;
  children?: ReactNode;
}) {
  const StatusIcon = status === "met" ? Check : Circle;
  return (
    <div className="relative flex gap-3.5">
      {!last && <span className="absolute bottom-0 left-[15px] top-8 w-px bg-slate-200" />}
      <span
        className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full ${
          status === "met"
            ? "bg-emerald-100 text-emerald-700"
            : status === "verify"
              ? "border-2 border-blue-600 bg-white text-blue-600"
              : "border border-slate-200 bg-white text-slate-300"
        }`}
      >
        <StatusIcon size={status === "verify" ? 13 : 15} fill={status === "met" ? "currentColor" : "none"} />
      </span>
      <div className={`min-w-0 flex-1 ${last ? "pb-0" : "pb-5"}`}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Step {number}</span>
          {status === "met" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
              <Check size={10} /> Readiness threshold
            </span>
          ) : status === "verify" ? (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">Verify evidence</span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">Recommended</span>
          )}
        </div>
        <h3 className={`mt-1 text-sm font-semibold ${status === "upcoming" ? "text-slate-500" : "text-slate-900"}`}>{title}</h3>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{detail}</p>
        {children}
      </div>
    </div>
  );
}
