import { useEffect, useState } from "react";
import { Award, Code2, LoaderCircle, Mic } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import PageShell from "../../components/PageShell";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { fetchStudentDashboard } from "../../lib/api";
import type { StudentDashboardResponse } from "../../types/app";

export default function StudentAssessmentsPage() {
  const { session } = useAuth();
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.access_token) return;
    fetchStudentDashboard(session.access_token)
      .then(setData)
      .finally(() => setLoading(false));
  }, [session?.access_token]);

  return (
    <PageShell>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
          Capability Validation
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Assessments
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Track MCQ, coding, technical interview, and project review records from Supabase.
        </p>
      </div>

      {/* Honest integration status cards */}
      <section className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Award, title: "Adaptive MCQs", note: "Requires Gemini API key for live generation" },
          { icon: Code2, title: "Coding Assessments", note: "Powered by Judge0 API (configure in backend/.env)" },
          { icon: Mic, title: "Mock Interviews", note: "Web Speech API + Gemini evaluation" },
        ].map(({ icon: Icon, title, note }) => (
          <div key={title} className="ds-card p-5">
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] text-[#15803D]">
              <Icon size={18} />
            </div>
            <h2 className="text-sm font-semibold text-[#1C1917]">{title}</h2>
            <p className="mt-1 text-xs text-[#57534E]">{note}</p>
          </div>
        ))}
      </section>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-[#57534E]">
          <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading assessments…
        </div>
      ) : data?.recent_assessments && data.recent_assessments.length > 0 ? (
        <div className="ds-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E4] bg-[#F4F2EE] text-[11px] uppercase tracking-wider text-[#57534E]">
              <tr>
                <th className="px-5 py-3">Title</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {data.recent_assessments.map((a) => (
                <tr key={a.id} className="transition hover:bg-[#FAF9F6]">
                  <td className="px-5 py-3.5 font-medium text-[#1C1917]">{a.title}</td>
                  <td className="px-5 py-3.5 capitalize text-[#44403C]">
                    {a.assessment_type.replace("_", " ")}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={a.status} showIcon={false} />
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#57534E]">
                    {a.created_at ? new Date(a.created_at).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyDataState
          icon={<Award size={20} />}
          title="No assessments recorded yet"
          description="Real assessment results will appear here once assessments are completed or imported into Supabase."
        />
      )}
    </PageShell>
  );
}
