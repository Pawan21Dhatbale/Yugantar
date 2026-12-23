import { useEffect, useMemo, useState } from "react";
import { LoaderCircle, Search, Users } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import PageShell from "../../components/PageShell";
import { useAuth } from "../../context/AuthContext";
import { fetchFacultyDashboard } from "../../lib/api";
import type { FacultyDashboardResponse } from "../../types/app";

export default function FacultyStudentsPage() {
  const { session } = useAuth();
  const [data, setData] = useState<FacultyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!session?.access_token) return;
    fetchFacultyDashboard(session.access_token)
      .then(setData)
      .finally(() => setLoading(false));
  }, [session?.access_token]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data?.students ?? [];
    if (!q) return list;
    return list.filter((s) =>
      [s.full_name, s.email, s.roll_number, s.department_name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [data?.students, query]);

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            HOD &amp; Faculty Console
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Students Roster
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Live student directory with real skill coverage and verified evidence counts.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, roll no…"
            className="ds-input pl-9 text-xs"
          />
        </div>
      </div>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-[#57534E]">
          <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading students…
        </div>
      ) : filtered.length > 0 ? (
        <div className="ds-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E7E5E4] bg-[#F4F2EE] text-[11px] uppercase tracking-wider text-[#57534E]">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-5 py-3">Roll No.</th>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Batch</th>
                <th className="px-5 py-3">Skills</th>
                <th className="px-5 py-3">Avg Level</th>
                <th className="px-5 py-3">Avg Confidence</th>
                <th className="px-5 py-3">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]">
              {filtered.map((s) => (
                <tr key={s.id} className="transition hover:bg-[#FAF9F6]">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-[#1C1917]">{s.full_name || "—"}</p>
                    <p className="text-xs text-[#57534E]">{s.email || "—"}</p>
                  </td>
                  <td className="px-5 py-3.5 text-[#44403C]">{s.roll_number || "—"}</td>
                  <td className="px-5 py-3.5 text-[#44403C]">{s.department_name || "—"}</td>
                  <td className="px-5 py-3.5 text-[#44403C]">{s.graduation_year || "—"}</td>
                  <td className="px-5 py-3.5 text-[#1C1917]">{s.skills_mapped}</td>
                  <td className="px-5 py-3.5 text-[#44403C]">
                    {s.avg_proficiency !== null ? `${s.avg_proficiency.toFixed(2)} / 5` : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-[#44403C]">
                    {s.avg_confidence !== null ? `${Math.round(s.avg_confidence * 100)}%` : "—"}
                  </td>
                  <td className="px-5 py-3.5 text-[#15803D]">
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
          title="No matching student records"
          description="Students appear here automatically once registered through the Student Portal."
        />
      )}
    </PageShell>
  );
}
