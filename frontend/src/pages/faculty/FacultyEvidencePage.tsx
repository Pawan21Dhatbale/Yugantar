import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, ClipboardCheck, LoaderCircle, XCircle } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import PageShell from "../../components/PageShell";
import StatusBadge from "../../components/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { fetchFacultyDashboard, verifyEvidence } from "../../lib/api";
import type { FacultyDashboardResponse } from "../../types/app";

export default function FacultyEvidencePage() {
  const { session } = useAuth();
  const [data, setData] = useState<FacultyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    setError(null);
    try {
      setData(await fetchFacultyDashboard(session.access_token));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load evidence queue.");
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleReview(
    evidenceId: string,
    status: "verified" | "partially_verified" | "rejected",
    confidence: number
  ) {
    if (!session?.access_token) return;
    setBusyId(evidenceId);
    setError(null);
    setNotice(null);
    try {
      await verifyEvidence(session.access_token, evidenceId, status, confidence);
      setNotice(`Evidence marked as ${status.replace("_", " ")}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update verification status.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageShell>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
          HOD &amp; Faculty Console
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Evidence Review Queue
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Verify, partially verify, or reject student proof submissions directly in Supabase.
        </p>
      </div>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#15803D]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-[#57534E]">
          <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading submissions…
        </div>
      ) : data?.evidence_queue && data.evidence_queue.length > 0 ? (
        <div className="space-y-3">
          {data.evidence_queue.map((ev) => (
            <article key={ev.id} className="ds-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-[#1C1917]">{ev.title}</h2>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Student: <span className="font-medium text-[#44403C]">{ev.student_name || "Unknown"}</span> ·
                    Source: <span className="capitalize">{ev.source_type}</span>
                    {ev.skill_name ? ` · Skill: ${ev.skill_name}` : ""}
                  </p>
                  {ev.source_reference ? (
                    <p className="mt-1 truncate text-xs text-[#15803D]">{ev.source_reference}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={ev.verification_status} />
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => void handleReview(ev.id, "verified", 0.9)}
                    className="ds-btn-emerald px-3 py-1.5 text-xs"
                  >
                    <CheckCircle2 size={13} /> Verify
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => void handleReview(ev.id, "partially_verified", 0.6)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1.5 text-xs font-semibold text-[#B45309] hover:bg-[#FEF3C7] disabled:opacity-50"
                  >
                    Partial
                  </button>
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => void handleReview(ev.id, "rejected", 0)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] disabled:opacity-50"
                  >
                    <XCircle size={13} /> Reject
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyDataState
          icon={<ClipboardCheck size={20} />}
          title="No evidence items waiting for review"
          description="Student submissions appear here automatically from Supabase evidence_items."
        />
      )}
    </PageShell>
  );
}
