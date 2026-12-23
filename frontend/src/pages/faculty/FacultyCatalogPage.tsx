import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookMarked, CheckCircle2, CircleAlert, LoaderCircle, Plus } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import SchemaNotice from "../../components/SchemaNotice";
import PageShell from "../../components/PageShell";
import { useAuth } from "../../context/AuthContext";
import { createSkill, fetchFacultyDashboard, fetchSkills } from "../../lib/api";
import type { FacultyDashboardResponse, SkillRead } from "../../types/app";

export default function FacultyCatalogPage() {
  const { session } = useAuth();
  const [skills, setSkills] = useState<SkillRead[]>([]);
  const [dash, setDash] = useState<FacultyDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [canonicalName, setCanonicalName] = useState("");
  const [category, setCategory] = useState("technical");
  const [aliases, setAliases] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!session?.access_token) return;
    setLoading(true);
    try {
      const [s, d] = await Promise.all([fetchSkills(), fetchFacultyDashboard(session.access_token)]);
      setSkills(s);
      setDash(d);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load catalogue.");
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAddSkill(e: FormEvent) {
    e.preventDefault();
    if (!session?.access_token) return;
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await createSkill(session.access_token, {
        canonical_name: canonicalName.trim(),
        category: category.trim() || "technical",
        aliases: aliases
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        description: description.trim() || undefined,
      });
      setCanonicalName("");
      setAliases("");
      setDescription("");
      setSuccess("Canonical skill saved to Supabase.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create skill.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell>
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
          HOD &amp; Faculty Console
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
          Skills &amp; Roles Catalogue
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          Manage canonical skills and review synced target job roles in Supabase.
        </p>
      </div>

      {dash && !dash.schema_ready ? <SchemaNotice message={dash.data_status} /> : null}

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

      <div className="grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <section className="ds-card p-5">
          <h2 className="mb-1 text-sm font-semibold text-[#1C1917]">Add Canonical Skill</h2>
          <p className="mb-4 text-xs text-[#57534E]">
            Persists directly to Supabase <code>skills</code> table.
          </p>
          <form onSubmit={handleAddSkill} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Skill name</label>
              <input
                type="text"
                required
                value={canonicalName}
                onChange={(e) => setCanonicalName(e.target.value)}
                placeholder="e.g. FastAPI"
                className="ds-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ds-input"
              >
                <option value="technical">Technical</option>
                <option value="programming">Programming</option>
                <option value="data">Data / AI</option>
                <option value="cloud">Cloud / DevOps</option>
                <option value="core_cs">Core CS</option>
                <option value="soft_skill">Soft Skill</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">
                Aliases (comma-separated)
              </label>
              <input
                type="text"
                value={aliases}
                onChange={(e) => setAliases(e.target.value)}
                placeholder="e.g. Fast API, Python ASGI"
                className="ds-input"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional definition or scope…"
                className="ds-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || (dash !== null && !dash.schema_ready)}
              className="ds-btn-emerald w-full"
            >
              {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
              Add Skill
            </button>
          </form>
        </section>

        <section className="space-y-5">
          <div className="ds-card p-5">
            <h2 className="mb-1 text-sm font-semibold text-[#1C1917]">
              Canonical Skills ({skills.length})
            </h2>
            <p className="mb-4 text-xs text-[#57534E]">Live records from Supabase</p>
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-[#57534E]">
                <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading skills…
              </div>
            ) : skills.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {skills.map((s) => (
                  <span
                    key={s.id}
                    className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-xs font-medium text-[#1C1917]"
                  >
                    {s.canonical_name} <span className="text-[#57534E]">· {s.category}</span>
                  </span>
                ))}
              </div>
            ) : (
              <EmptyDataState
                icon={<BookMarked size={20} />}
                title="No canonical skills added yet"
                description="Add skills on the left, or sync an ESCO occupation from ESCO Explorer."
              />
            )}
          </div>

          <div className="ds-card p-5">
            <h2 className="mb-1 text-sm font-semibold text-[#1C1917]">
              Job Roles ({dash?.job_roles.length ?? 0})
            </h2>
            <p className="mb-4 text-xs text-[#57534E]">Synced roles in Supabase job_roles</p>
            {dash?.job_roles && dash.job_roles.length > 0 ? (
              <div className="space-y-2.5">
                {dash.job_roles.map((r) => (
                  <div key={r.id} className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3">
                    <p className="text-sm font-semibold text-[#1C1917]">{r.title}</p>
                    <p className="text-xs text-[#57534E]">{r.requirement_count} requirements mapped</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyDataState
                icon={<BookMarked size={20} />}
                title="No job roles synced yet"
                description="Use ESCO Explorer to sync real occupation profiles into Supabase."
              />
            )}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
