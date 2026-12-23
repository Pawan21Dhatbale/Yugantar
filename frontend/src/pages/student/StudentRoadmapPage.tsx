import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, ExternalLink, LoaderCircle, Sparkles } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import PageShell from "../../components/PageShell";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { fetchStudentDashboard } from "../../lib/api";
import type { StudentDashboardResponse } from "../../types/app";

export default function StudentRoadmapPage() {
  const { session } = useAuth();
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.access_token) return;
    fetchStudentDashboard(session.access_token)
      .then(setData)
      .finally(() => setLoading(false));
  }, [session?.access_token]);

  const recs = data?.recommendations ?? [];
  const completedCount = recs.filter((r) => r.status === "completed").length;
  const pct = recs.length > 0 ? Math.round((completedCount / recs.length) * 100) : 0;

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            Prioritized Learning Journey
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Learning Roadmap
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Essential skills are prioritized ahead of optional skills, linked strictly to real gaps.
          </p>
        </div>

        <Link to="/student/esco" className="ds-btn-primary px-4 py-2 text-xs">
          <Sparkles size={14} /> Generate ESCO Roadmap <ArrowRight size={13} />
        </Link>
      </div>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {recs.length > 0 ? (
        <div className="ds-card p-5">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#1C1917]">Overall Roadmap Progress</span>
            <span className="text-[#57534E]">
              {completedCount} / {recs.length} completed ({pct}%)
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[#FAF9F6]">
            <div
              className="h-full rounded-full bg-[#15803D] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-[#57534E]">
          <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading recommendations…
        </div>
      ) : recs.length > 0 ? (
        <div className="relative space-y-4 pl-6">
          <div className="absolute bottom-2 left-2.5 top-2 w-px bg-[#26364D]" />
          {recs.map((rec, idx) => (
            <div key={rec.id} className="ds-card relative p-5">
              <span className="absolute -left-[22px] top-6 grid h-4 w-4 place-items-center rounded-full border-2 border-white bg-[#1C1917]" />
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold text-[#15803D]">
                    Stage {idx + 1} · {rec.skill_name || "Priority competency"}
                    {rec.priority_score !== null ? ` · Priority ${rec.priority_score}` : ""}
                  </p>
                  <h2 className="mt-1 text-sm font-semibold text-[#1C1917]">
                    {rec.resource_title || rec.reason}
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-[#57534E]">{rec.reason}</p>
                </div>
                <StatusBadge status={rec.status} showIcon={false} />
              </div>
              {rec.resource_url ? (
                <a
                  href={rec.resource_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#15803D]"
                >
                  Open resource <ExternalLink size={12} />
                </a>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <EmptyDataState
          icon={<BookOpen size={20} />}
          title="No persisted roadmap items yet"
          description="Open Skill Gap Analysis to immediately generate a live, prioritized ESCO learning roadmap from your resume or skills."
          action={
            <Link to="/student/esco" className="ds-btn-primary px-4 py-2 text-xs">
              Open Skill Gap Analysis
            </Link>
          }
        />
      )}
    </PageShell>
  );
}
