import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CircleAlert,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import StatCard from "../../components/StatCard";
import SchemaNotice from "../../components/SchemaNotice";
import EmptyDataState from "../../components/EmptyDataState";
import CircularProgress from "../../components/CircularProgress";
import AnimatedNumber from "../../components/AnimatedNumber";
import StatusBadge from "../../components/StatusBadge";
import PageShell from "../../components/PageShell";
import { DashboardSkeleton } from "../../components/SkeletonCard";
import { useAuth } from "../../context/AuthContext";
import { fetchStudentDashboard } from "../../lib/api";
import type { StudentDashboardResponse } from "../../types/app";

export default function StudentDashboardPage() {
  const { session, profile } = useAuth();
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (roleId?: string) => {
      if (!session?.access_token) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetchStudentDashboard(session.access_token, roleId);
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load student dashboard.");
      } finally {
        setLoading(false);
      }
    },
    [session?.access_token]
  );

  useEffect(() => {
    void load(selectedRoleId);
  }, [load, selectedRoleId]);

  if (loading && !data) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-[#B91C1C]">
        <div className="flex items-start gap-3">
          <CircleAlert size={20} className="mt-0.5 shrink-0" />
          <div className="space-y-2">
            <p className="font-semibold text-[#1C1917]">Unable to load dashboard</p>
            <p className="text-sm">{error}</p>
            <button
              type="button"
              onClick={() => void load(selectedRoleId)}
              className="ds-btn-secondary px-3 py-1.5 text-xs"
            >
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const skillItems = data?.skill_items ?? [];
  const gapItems = data?.gap_analysis?.items ?? [];
  const readiness = data?.readiness_score ?? null;

  const radarSkills = skillItems.filter((s) => s.required_level !== null).slice(0, 8);
  const radarOption =
    radarSkills.length >= 3
      ? {
          backgroundColor: "transparent",
          tooltip: {
            backgroundColor: "#FFFFFF",
            borderColor: "#E7E5E4",
            textStyle: { color: "#1C1917", fontSize: 12 },
          },
          legend: { bottom: 0, textStyle: { color: "#57534E", fontSize: 11 } },
          radar: {
            indicator: radarSkills.map((s) => ({ name: s.skill_name, max: 5 })),
            radius: "60%",
            axisName: { color: "#57534E", fontSize: 11 },
            splitLine: { lineStyle: { color: "#E7E5E4" } },
            splitArea: { areaStyle: { color: ["rgba(244,242,238,0.75)", "rgba(255,255,255,0.95)"] } },
            axisLine: { lineStyle: { color: "#E7E5E4" } },
          },
          series: [
            {
              type: "radar",
              data: [
                {
                  value: radarSkills.map((s) => s.proficiency_level),
                  name: "Current proficiency",
                  areaStyle: { opacity: 0.2, color: "#15803D" },
                  lineStyle: { width: 2, color: "#15803D" },
                  itemStyle: { color: "#15803D" },
                },
                {
                  value: radarSkills.map((s) => s.required_level ?? 0),
                  name: "Target role",
                  lineStyle: { type: "dashed", width: 2, color: "#D97706" },
                  itemStyle: { color: "#D97706" },
                },
              ],
            },
          ],
        }
      : null;

  const gapBarOption =
    gapItems.length > 0
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            backgroundColor: "#FFFFFF",
            borderColor: "#E7E5E4",
            textStyle: { color: "#1C1917", fontSize: 12 },
          },
          grid: { left: 16, right: 24, top: 16, bottom: 26, containLabel: true },
          xAxis: {
            type: "value",
            max: 5,
            axisLabel: { color: "#57534E" },
            splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
          },
          yAxis: {
            type: "category",
            data: gapItems.slice(0, 10).map((g) => g.skill_name),
            axisLabel: { color: "#44403C" },
            axisLine: { lineStyle: { color: "#E7E5E4" } },
          },
          series: [
            {
              name: "Skill gap (0–5)",
              type: "bar",
              data: gapItems.slice(0, 10).map((g) => g.gap),
              barWidth: 14,
              itemStyle: {
                borderRadius: [0, 6, 6, 0],
                color: {
                  type: "linear",
                  x: 0,
                  y: 0,
                  x2: 1,
                  y2: 0,
                  colorStops: [
                    { offset: 0, color: "#15803D" },
                    { offset: 1, color: "#166534" },
                  ],
                },
              },
            },
          ],
        }
      : null;

  return (
    <PageShell>
      {/* Header Row */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            Student Intelligence Hub
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Welcome back{profile?.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
            {data?.data_status ?? "Track verified skills, role gaps, and evidence-backed readiness."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.available_roles && data.available_roles.length > 0 ? (
            <select
              value={data.selected_role?.id ?? ""}
              onChange={(e) => setSelectedRoleId(e.target.value || undefined)}
              className="ds-input w-auto py-2 text-xs font-medium"
            >
              {data.available_roles.map((r) => (
                <option key={r.id} value={r.id}>
                  Target: {r.title}
                </option>
              ))}
            </select>
          ) : null}
          <Link to="/student/esco" className="ds-btn-primary px-3.5 py-2 text-xs">
            <Sparkles size={14} /> Run ESCO Gap Analysis
          </Link>
          <button
            type="button"
            onClick={() => void load(selectedRoleId)}
            className="ds-btn-secondary px-3 py-2 text-xs"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </section>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {/* Top KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Overall Skill Match"
          value={
            readiness !== null ? (
              <AnimatedNumber value={readiness} suffix="%" decimals={1} />
            ) : (
              "—"
            )
          }
          detail={
            data?.selected_role
              ? `Computed for ${data.selected_role.title}`
              : "Use ESCO Gap Analysis or sync target roles"
          }
          icon={<Target size={18} />}
          accent="blue"
        />
        <StatCard
          label="Verified Skills"
          value={<AnimatedNumber value={data?.evidence_verified_count ?? 0} />}
          detail={`Out of ${data?.evidence_total_count ?? 0} submitted proof items`}
          icon={<ShieldCheck size={18} />}
          accent="emerald"
        />
        <StatCard
          label="Skills Mapped"
          value={<AnimatedNumber value={data?.skills_mapped_count ?? 0} />}
          detail="Live rows in student_skill_profiles"
          icon={<Activity size={18} />}
          accent="cyan"
        />
        <StatCard
          label="Target Roles"
          value={<AnimatedNumber value={data?.target_roles_count ?? 0} />}
          detail="Synced roles in Supabase job_roles"
          icon={<BriefcaseBusiness size={18} />}
          accent="amber"
        />
      </section>

      {/* Readiness Highlight + Charts */}
      <section className="grid gap-5 xl:grid-cols-2">
        <div className="ds-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917]">Skill Profile vs Target Role</h2>
              <p className="text-xs text-[#57534E]">Proficiency scale 0–5 (confidence tracked separately)</p>
            </div>
            <CircularProgress
              value={readiness}
              size={58}
              strokeWidth={6}
              color="#D97706"
              label={readiness !== null ? `${Math.round(readiness)}%` : "—"}
            />
          </div>
          {radarOption ? (
            <ReactECharts option={radarOption} style={{ height: 290 }} />
          ) : (
            <EmptyDataState
              icon={<Target size={20} />}
              title="No target role comparison data yet"
              description="Compare your resume or skills against 3,039 official ESCO roles inside Skill Gap Analysis — or sync roles to Supabase."
              action={
                <Link to="/student/esco" className="ds-btn-primary px-3.5 py-2 text-xs">
                  Open ESCO Skill Gap <ArrowRight size={13} />
                </Link>
              }
            />
          )}
        </div>

        <div className="ds-card p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">Highest Skill Gaps</h2>
          <p className="mb-3 text-xs text-[#57534E]">
            Deterministic formula: max(0, required_level − current_level)
          </p>
          {gapBarOption ? (
            <ReactECharts option={gapBarOption} style={{ height: 290 }} />
          ) : (
            <EmptyDataState
              icon={<Activity size={20} />}
              title="No skill gaps computed yet"
              description="Gaps populate automatically once real role requirements and student skill records exist."
            />
          )}
        </div>
      </section>

      {/* Bottom Intelligence Grid */}
      <section className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="ds-card p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917]">Demonstrated Proficiency &amp; Confidence</h2>
              <p className="text-xs text-[#57534E]">Evidence confidence is always separate from proficiency</p>
            </div>
            <Link to="/student/skills" className="text-xs font-semibold text-[#15803D] hover:underline">
              Verify skills →
            </Link>
          </div>
          {skillItems.length > 0 ? (
            <div className="space-y-4">
              {skillItems.map((s) => (
                <div key={s.skill_id}>
                  <div className="mb-1.5 flex flex-wrap justify-between gap-1 text-xs">
                    <span className="font-medium text-[#1C1917]">{s.skill_name}</span>
                    <span className="text-[#57534E]">
                      Level {s.proficiency_level.toFixed(1)}/5
                      {s.required_level !== null ? ` · Target ${s.required_level}` : ""} · Confidence{" "}
                      {Math.round(s.confidence * 100)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#FAF9F6]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (s.proficiency_level / 5) * 100)}%` }}
                      transition={{ duration: 0.7 }}
                      className="h-full rounded-full bg-[#15803D]"
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyDataState
              icon={<Activity size={20} />}
              title="No skill records yet"
              description="Your real skill profile will appear once records are imported or assessments are completed."
            />
          )}
        </div>

        <div className="space-y-5">
          <div className="ds-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1C1917]">Recent Evidence</h2>
              <Link to="/student/skills" className="text-xs font-medium text-[#15803D] hover:underline">
                View all
              </Link>
            </div>
            {data?.recent_evidence && data.recent_evidence.length > 0 ? (
              <ul className="space-y-2.5">
                {data.recent_evidence.slice(0, 4).map((ev) => (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#1C1917]">{ev.title}</p>
                      <p className="mt-0.5 text-[11px] text-[#57534E]">
                        {ev.source_type}
                        {ev.skill_name ? ` · ${ev.skill_name}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={ev.verification_status} showIcon={false} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyDataState
                icon={<Award size={18} />}
                title="No evidence submitted yet"
                description="Submit a project, GitHub repo, or certificate for faculty verification."
                action={
                  <Link to="/student/skills" className="ds-btn-primary px-3 py-1.5 text-xs">
                    Add evidence
                  </Link>
                }
              />
            )}
          </div>

          <div className="ds-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#1C1917]">Recommended Learning</h2>
              <Link to="/student/roadmap" className="text-xs font-medium text-[#15803D] hover:underline">
                Roadmap
              </Link>
            </div>
            {data?.recommendations && data.recommendations.length > 0 ? (
              <ul className="space-y-2">
                {data.recommendations.slice(0, 3).map((rec) => (
                  <li key={rec.id} className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3 text-xs">
                    <p className="font-semibold text-[#1C1917]">{rec.resource_title || rec.skill_name || "Priority skill"}</p>
                    <p className="mt-0.5 line-clamp-2 text-[#57534E]">{rec.reason}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3 text-xs text-[#57534E]">
                <BookOpen size={16} className="shrink-0 text-[#15803D]" />
                <span>Run ESCO Skill Gap Analysis to generate an essential-first roadmap.</span>
              </div>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
