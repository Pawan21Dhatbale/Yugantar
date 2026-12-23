import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Clock,
  HelpCircle,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import StatusBadge from "../../components/StatusBadge";
import PageShell from "../../components/PageShell";
import StatCard from "../../components/StatCard";
import { useAuth } from "../../context/AuthContext";
import { fetchSkills, fetchStudentDashboard, submitStudentEvidence } from "../../lib/api";
import type { EvidenceCreatePayload, SkillRead, StudentDashboardResponse } from "../../types/app";

export default function StudentSkillsPage() {
  const { session } = useAuth();
  const [data, setData] = useState<StudentDashboardResponse | null>(null);
  const [skills, setSkills] = useState<SkillRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [sourceType, setSourceType] = useState<EvidenceCreatePayload["source_type"]>("project");
  const [skillId, setSkillId] = useState("");
  const [sourceRef, setSourceRef] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    setError(null);
    try {
      const [dash, catalog] = await Promise.all([
        fetchStudentDashboard(session.access_token),
        fetchSkills(),
      ]);
      setData(dash);
      setSkills(catalog);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load verification data.");
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!session?.access_token) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await submitStudentEvidence(session.access_token, {
        title: title.trim(),
        source_type: sourceType,
        skill_id: skillId || undefined,
        source_reference: sourceRef.trim() || undefined,
        description: description.trim() || undefined,
      });
      setTitle("");
      setSourceRef("");
      setDescription("");
      setSuccess("Evidence submitted as 'Claimed (Unverified)'. HOD & Faculty can now verify it.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit evidence.");
    } finally {
      setSubmitting(false);
    }
  }

  const evidence = data?.recent_evidence ?? [];
  const claimedCount = evidence.filter((e) => e.verification_status === "unverified").length;
  const supportedCount = evidence.filter((e) => e.verification_status === "partially_verified").length;
  const verifiedCount = evidence.filter((e) => e.verification_status === "verified").length;
  const notDemonstratedCount = Math.max(
    0,
    (data?.skill_items ?? []).filter((s) => s.proficiency_level <= 0 && s.required_level !== null).length
  );

  return (
    <PageShell>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
          Evidence-Based Validation
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Skill Verification Module
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          No skill is marked as Verified without supporting evidence or completed assessment.
        </p>
      </div>

      {data && !data.schema_ready ? <SchemaNotice message={data.data_status} /> : null}

      {/* 4 Explicit Verification Tiers */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="1. Claimed Skills"
          value={claimedCount}
          detail="Resume/self submissions awaiting review"
          icon={<Clock size={18} />}
          accent="amber"
        />
        <StatCard
          label="2. Supported by Evidence"
          value={supportedCount}
          detail="Partially verified projects or artifacts"
          icon={<Sparkles size={18} />}
          accent="cyan"
        />
        <StatCard
          label="3. Verified / Assessed"
          value={verifiedCount}
          detail="Confirmed by faculty or assessment"
          icon={<ShieldCheck size={18} />}
          accent="emerald"
        />
        <StatCard
          label="4. Not Demonstrated"
          value={notDemonstratedCount}
          detail="Required skills without proof yet"
          icon={<HelpCircle size={18} />}
          accent="rose"
        />
      </section>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {success ? (
        <div className="flex items-start gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#15803D]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_1.35fr]">
        {/* Submit Evidence Form */}
        <section className="ds-card p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">Submit Project or Proof Evidence</h2>
          <p className="mb-4 text-xs text-[#57534E]">
            Saved to Supabase <code>evidence_items</code> as <em>unverified</em> until reviewed.
          </p>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Evidence title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. FastAPI REST API Project"
                className="ds-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Source type</label>
                <select
                  value={sourceType}
                  onChange={(e) => setSourceType(e.target.value as EvidenceCreatePayload["source_type"])}
                  className="ds-input"
                >
                  <option value="project">Project</option>
                  <option value="github">GitHub</option>
                  <option value="resume">Resume</option>
                  <option value="certificate">Certificate</option>
                  <option value="coursework">Coursework</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Skill (optional)</label>
                <select
                  value={skillId}
                  onChange={(e) => setSkillId(e.target.value)}
                  className="ds-input"
                >
                  <option value="">Select skill…</option>
                  {skills.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.canonical_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                Link / reference (GitHub URL, certificate ID)
              </label>
              <input
                type="text"
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
                placeholder="https://github.com/..."
                className="ds-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe what you built or demonstrated…"
                className="ds-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || (data !== null && !data.schema_ready)}
              className="ds-btn-primary w-full"
            >
              {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
              Submit for Verification
            </button>
          </form>
        </section>

        {/* Verification Ledger */}
        <section className="ds-card p-5">
          <h2 className="text-sm font-semibold text-[#1C1917]">Verification History &amp; Evidence Ledger</h2>
          <p className="mb-4 text-xs text-[#57534E]">Live records from Supabase with honest verification state</p>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-[#57534E]">
              <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading…
            </div>
          ) : evidence.length > 0 ? (
            <div className="space-y-3">
              {evidence.map((ev) => (
                <article
                  key={ev.id}
                  className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-4 transition hover:border-[#15803D]/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#1C1917]">{ev.title}</h3>
                      <p className="mt-0.5 text-xs text-[#57534E]">
                        Source: <span className="capitalize text-[#44403C]">{ev.source_type}</span>
                        {ev.skill_name ? ` · Skill: ${ev.skill_name}` : ""}
                        {ev.confidence !== null ? ` · Confidence: ${Math.round(ev.confidence * 100)}%` : ""}
                      </p>
                      {ev.source_reference ? (
                        <p className="mt-1 truncate text-xs text-[#15803D]">{ev.source_reference}</p>
                      ) : null}
                    </div>
                    <StatusBadge status={ev.verification_status} />
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyDataState
              icon={<ShieldCheck size={20} />}
              title="No evidence records yet"
              description="Submit your first project, repository, or certificate on the left to start verifying your skills."
            />
          )}
        </section>
      </div>
    </PageShell>
  );
}
