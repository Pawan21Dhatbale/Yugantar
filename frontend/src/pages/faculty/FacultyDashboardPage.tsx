import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import {
  BookMarked,
  ChartNoAxesCombined,
  CircleAlert,
  ClipboardCheck,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import StatCard from "../../components/StatCard";
import SchemaNotice from "../../components/SchemaNotice";
import EmptyDataState from "../../components/EmptyDataState";
import PageShell from "../../components/PageShell";
import AnimatedNumber from "../../components/AnimatedNumber";
import StatusBadge from "../../components/StatusBadge";
import { DashboardSkeleton } from "../../components/SkeletonCard";
import { useAuth } from "../../context/AuthContext";
import { fetchFacultyDashboard } from "../../lib/api";
import type { FacultyDashboardResponse } from "../../types/app";

const CHART_TOOLTIP = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E7E5E4",
  textStyle: { color: "#1C1917", fontSize: 12 },
};

export default function FacultyDashboardPage() {
  const { session, profile } = useAuth();
  const [data, setData] = useState<FacultyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchFacultyDashboard(session.access_token));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load faculty dashboard.");
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !data) return <DashboardSkeleton />;

  if (error) {
    return (
      <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-6 text-[#B91C1C]">
        <div className="flex items-start gap-3">
          <CircleAlert size={20} className="mt-0.5 shrink-0" />
          <div className="space-y-2">
            <p className="font-semibold text-[#1C1917]">Unable to load department analytics</p>
            <p className="text-sm">{error}</p>
            <button type="button" onClick={() => void load()} className="ds-btn-secondary px-3 py-1.5 text-xs">
              <RefreshCw size={13} /> Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const gaps = data?.department_skill_gaps ?? [];
  const gapChartRows = gaps.filter((g) => g.avg_gap !== null).slice(0, 10);

  const gapOption =
    gapChartRows.length > 0
      ? {
          backgroundColor: "transparent",
          tooltip: { ...CHART_TOOLTIP, trigger: "axis" },
          grid: { left: 16, right: 20, top: 18, bottom: 26, containLabel: true },
          xAxis: {
            type: "value",
            max: 5,
            axisLabel: { color: "#57534E" },
            splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
          },
          yAxis: {
            type: "category",
            data: gapChartRows.map((g) => g.skill_name),
            axisLabel: { color: "#44403C" },
            axisLine: { lineStyle: { color: "#E7E5E4" } },
          },
          series: [
            {
              name: "Average gap (0–5)",
              type: "bar",
              data: gapChartRows.map((g) => g.avg_gap ?? 0),
              barWidth: 14,
              itemStyle: { borderRadius: [0, 6, 6, 0], color: "#15803D" },
            },
          ],
        }
      : null;

  const profConfRows = gaps.slice(0, 10);
  const profConfOption =
    profConfRows.length > 0
      ? {
          backgroundColor: "transparent",
          tooltip: { ...CHART_TOOLTIP, trigger: "axis" },
          legend: { bottom: 0, textStyle: { color: "#57534E", fontSize: 11 } },
          grid: { left: 16, right: 20, top: 18, bottom: 44, containLabel: true },
          xAxis: {
            type: "category",
            data: profConfRows.map((g) => g.skill_name),
            axisLabel: { color: "#57534E", rotate: 20 },
            axisLine: { lineStyle: { color: "#E7E5E4" } },
          },
          yAxis: {
            type: "value",
            max: 5,
            axisLabel: { color: "#57534E" },
            splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
          },
          series: [
            {
              name: "Avg proficiency (0–5)",
              type: "bar",
              data: profConfRows.map((g) => g.avg_proficiency),
              itemStyle: { color: "#D97706", borderRadius: [6, 6, 0, 0] },
            },
            {
              name: "Avg confidence (scaled 0–5)",
              type: "line",
              smooth: true,
              data: profConfRows.map((g) => Number((g.avg_confidence * 5).toFixed(2))),
              lineStyle: { color: "#D97706", width: 2 },
              itemStyle: { color: "#D97706" },
            },
          ],
        }
      : null;

  const roleHeading =
    profile?.role === "hod"
      ? "HOD Executive Console"
      : profile?.role === "admin"
        ? "Admin Analytics Console"
        : "Faculty Analytics Console";

  return (
    <PageShell>
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            {roleHeading} · {data?.department_name || "All Departments"}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Department Readiness Overview
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
            {data?.data_status ?? "Monitor cohort skill gaps and verify student proof."}
          </p>
        </div>

        <button type="button" onClick={() => void load()} className="ds-btn-secondary px-3.5 py-2 text-xs">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh data
        </button>
      </section>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Students"
          value={<AnimatedNumber value={data?.total_students ?? 0} />}
          detail={`Scope: ${data?.department_name || "All departments"}`}
          icon={<Users size={18} />}
          accent="emerald"
        />
        <StatCard
          label="Avg Proficiency"
          value={
            data?.avg_proficiency !== null && data?.avg_proficiency !== undefined
              ? `${data.avg_proficiency.toFixed(2)} / 5`
              : "—"
          }
          detail={
            data?.avg_confidence !== null && data?.avg_confidence !== undefined
              ? `Avg confidence: ${Math.round(data.avg_confidence * 100)}%`
              : "No assessed records yet"
          }
          icon={<ChartNoAxesCombined size={18} />}
          accent="cyan"
        />
        <StatCard
          label="Pending Reviews"
          value={<AnimatedNumber value={data?.pending_evidence_count ?? 0} />}
          detail={`${data?.verified_evidence_count ?? 0} verified items`}
          icon={<ClipboardCheck size={18} />}
          accent="amber"
        />
        <StatCard
          label="Skills & Roles"
          value={`${data?.total_skills ?? 0} / ${data?.total_job_roles ?? 0}`}
          detail="Synced in Supabase catalogue"
          icon={<BookMarked size={18} />}
          accent="blue"
        />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="ds-card p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">Department Skill Gaps</h2>
          <p className="mb-3 text-xs text-[#57534E]">
            Average gap between maximum target requirement and cohort proficiency
          </p>
          {gapOption ? (
            <ReactECharts option={gapOption} style={{ height: 290 }} />
          ) : (
            <EmptyDataState
              icon={<ChartNoAxesCombined size={20} />}
              title="No cohort gap data yet"
              description="Sync an ESCO occupation and import student skill records to render department gaps."
            />
          )}
        </div>

        <div className="ds-card p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">Proficiency vs Confidence</h2>
          <p className="mb-3 text-xs text-[#57534E]">
            Low confidence highlights skills needing more verified assessment evidence
          </p>
          {profConfOption ? (
            <ReactECharts option={profConfOption} style={{ height: 290 }} />
          ) : (
            <EmptyDataState
              icon={<ShieldCheck size={20} />}
              title="No proficiency/confidence records yet"
              description="Populates automatically from real rows in student_skill_profiles."
            />
          )}
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <div className="ds-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917]">Registered Students</h2>
              <p className="text-xs text-[#57534E]">Real student accounts in Supabase</p>
            </div>
            <Link to="/faculty/students" className="text-xs font-semibold text-[#15803D] hover:underline">
              View roster →
            </Link>
          </div>
          {data?.students && data.students.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E7E5E4] text-[#57534E]">
                  <tr>
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 pr-3">Skills</th>
                    <th className="py-2 pr-3">Avg Level</th>
                    <th className="py-2">Verified Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E5E4]">
                  {data.students.slice(0, 8).map((s) => (
                    <tr key={s.id} className="transition hover:bg-[#FAF9F6]">
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[#1C1917]">{s.full_name || s.email || "—"}</p>
                        <p className="text-[#57534E]">{s.roll_number || s.department_name || s.email}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-[#44403C]">{s.skills_mapped}</td>
                      <td className="py-2.5 pr-3 text-[#44403C]">
                        {s.avg_proficiency !== null ? s.avg_proficiency.toFixed(2) : "—"}
                      </td>
                      <td className="py-2.5 text-[#44403C]">
                        {s.evidence_verified} / {s.evidence_total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyDataState
              icon={<Users size={20} />}
              title="No students registered yet"
              description="Students appear here automatically after signing up through the Student Portal."
            />
          )}
        </div>

        <div className="ds-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[#1C1917]">Evidence Review Queue</h2>
              <p className="text-xs text-[#57534E]">Submissions awaiting review</p>
            </div>
            <Link to="/faculty/evidence" className="text-xs font-semibold text-[#15803D] hover:underline">
              Review all →
            </Link>
          </div>
          {data?.evidence_queue && data.evidence_queue.length > 0 ? (
            <ul className="space-y-2.5">
              {data.evidence_queue.slice(0, 5).map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">{ev.title}</p>
                    <p className="text-[11px] text-[#57534E]">
                      {ev.student_name || "Student"} · {ev.source_type}
                    </p>
                  </div>
                  <StatusBadge status={ev.verification_status} showIcon={false} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyDataState
              icon={<ClipboardCheck size={20} />}
              title="Queue is empty"
              description="Student project, GitHub, and certificate submissions appear here."
            />
          )}
        </div>
      </section>
    </PageShell>
  );
}
