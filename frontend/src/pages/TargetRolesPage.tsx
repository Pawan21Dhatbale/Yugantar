import { BriefcaseBusiness, CheckCircle2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type RoleRequirement } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

export default function TargetRolesPage() {
  const { user, roles, activeRoleId, setActiveRoleId, loadRoles, refreshAll } = useAppContext();
  const navigate = useNavigate();
  const [requirements, setRequirements] = useState<RoleRequirement[]>([]);
  const [requirementsLoading, setRequirementsLoading] = useState(true);
  const [requirementsError, setRequirementsError] = useState<string | null>(null);
  const [requirementsRetry, setRequirementsRetry] = useState(0);
  const [jdTitle, setJdTitle] = useState("");
  const [jdText, setJdText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [extractedSkills, setExtractedSkills] = useState<Awaited<ReturnType<typeof api.ingestJD>> | null>(null);

  useEffect(() => {
    let active = true;
    setRequirementsLoading(true);
    setRequirementsError(null);
    setRequirements([]);
    api
      .roleRequirements(activeRoleId)
      .then((res) => {
        if (active) setRequirements(res.requirements);
      })
      .catch((e: unknown) => {
        if (active) setRequirementsError(e instanceof Error ? e.message : "Could not load this role’s requirements.");
      })
      .finally(() => {
        if (active) setRequirementsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeRoleId, requirementsRetry]);

  const handleIngestJD = async () => {
    if (!jdTitle.trim() || !jdText.trim()) {
      setMsg({ kind: "err", text: "Please enter a job title and paste the job details." });
      return;
    }
    setBusy(true);
    setMsg(null);
    setExtractedSkills(null);
    try {
      const res = await api.ingestJD(jdTitle.trim(), jdText.trim());
      await loadRoles();
      setActiveRoleId(res.role.id);
      setExtractedSkills(res);
      setJdTitle("");
      setJdText("");
      refreshAll();
      setMsg({ kind: "ok", text: res.message });
    } catch (e) {
      setMsg({ kind: "err", text: e instanceof Error ? e.message : "Could not process this job description." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand">Target Jobs</p>
        <h1 className="text-3xl font-bold tracking-tight text-brand-ink">Job Roles</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pick the job you want to compare against, or paste a real job posting to find its required skills automatically.
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        {roles.map((r) => {
          const active = r.id === activeRoleId;
          return (
            <button
              key={r.id}
              onClick={() => setActiveRoleId(r.id)}
              className={`rounded-2xl border p-5 text-left transition ${
                active ? "border-brand bg-brand-soft " : "border-brand-line bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <BriefcaseBusiness size={18} className={active ? "text-brand" : "text-slate-500"} />
                {active && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    <CheckCircle2 size={12} /> Selected
                  </span>
                )}
              </div>
              <h2 className="mt-3 font-bold text-slate-900">{r.title}</h2>
              <p className="mt-1 text-xs leading-5 text-slate-600 line-clamp-2">{r.description}</p>
            </button>
          );
        })}
      </section>

      <section className="rounded-2xl border border-brand-border bg-white p-5 ">
        <div className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
          <Sparkles size={18} className="text-brand" />
          Add a New Job Posting
        </div>
        <p className="mb-4 text-xs text-slate-500">
          Paste any job description from LinkedIn/Internshala and we'll pull out the skills it asks for.
        </p>
        {msg && (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              msg.kind === "ok" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {msg.text}
            {msg.kind === "ok" && user?.role === "student" && (
              <button onClick={() => navigate("/")} className="ml-3 font-bold underline">
                See updated score →
              </button>
            )}
          </div>
        )}
        {extractedSkills && (
          <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50/70 p-4">
            <p className="text-sm font-semibold text-blue-900">
              {extractedSkills.mode === "gemini_structured" ? "AI-assisted extraction" : "Local ontology matching"}
              {" · "}{extractedSkills.skills.length} mapped skill(s)
            </p>
            <p className="mt-1 text-xs text-blue-800">
              {extractedSkills.mode === "gemini_structured"
                ? "Review the mapped phrases and levels below; AI extraction can miss or misinterpret requirements."
                : "Recognized skill names and aliases only; unmatched phrases are not inferred in local mode."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {extractedSkills.skills.map((skill) => (
                <span key={skill.skill_id} title={skill.source_excerpt} className="rounded-full border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-900">
                  {skill.canonical_name} · {skill.level_hint}/5
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-3">
          <input
            value={jdTitle}
            onChange={(e) => setJdTitle(e.target.value)}
            placeholder="Job title (example: Python Intern)"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium focus:border-brand focus:outline-none"
          />
          <textarea
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            rows={4}
            placeholder="Paste job requirements here (example: Must know Python, SQL, REST APIs, Git, and Docker)…"
            className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-5 focus:border-brand focus:outline-none"
          />
          <button
            onClick={handleIngestJD}
            disabled={busy}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {busy ? "Finding skills…" : "Save Job Role"}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-brand-line bg-white p-5 ">
        <h2 className="mb-3 font-semibold text-slate-900">Skills Needed for This Job ({requirements.length})</h2>
        {requirementsError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <p>{requirementsError}</p>
            <button
              onClick={() => setRequirementsRetry((key) => key + 1)}
              className="mt-2 rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold"
            >
              Retry requirements
            </button>
          </div>
        ) : requirementsLoading ? (
          <p className="rounded-xl bg-brand-canvas p-4 text-sm text-slate-600">Loading role requirements…</p>
        ) : requirements.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-brand-canvas p-4 text-sm text-slate-600">
            This role has no mapped skill requirements yet. Add a job description above to create a role profile.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-brand-line uppercase tracking-wide text-slate-500">
                <th className="py-2 pr-3">Skill</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Level Needed</th>
                <th className="py-2 pr-3">Why It's Listed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requirements.map((req) => (
                <tr key={req.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">{req.skill_name}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        req.requirement_type === "must_have"
                          ? "bg-rose-50 text-rose-700"
                          : req.requirement_type === "good_to_have"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {req.requirement_type === "must_have" ? "Must have" : req.requirement_type === "good_to_have" ? "Good to have" : "Bonus"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{req.required_level} / 5</td>
                  <td className="py-2.5 pr-3 text-slate-500">{req.source_excerpt || "No source excerpt available."}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>
    </div>
  );
}
