import { ArrowUpRight, BookOpen, CircleAlert, FileText, Github, Plus, Target, Trash2, TrendingUp, Upload } from "lucide-react";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, type EvidenceResponse, type RoleAnalysisResponse, type RoleRequirement } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const STATUS_BADGE: Record<string, { style: string; label: string }> = {
  verified: { style: "bg-brand-ok-soft text-brand-ok border-brand-ok-border", label: "Proven by test" },
  partially_verified: { style: "bg-brand-plum-soft text-brand-plum-ink border-brand-plum-border", label: "Backed by GitHub" },
  unverified: { style: "bg-brand-warm-soft text-brand-warm-ink border-brand-warm-border", label: "Not proven yet" },
};

const LEVEL_LABELS: Record<number, string> = {
  1: "1 – Just started",
  2: "2 – Basic",
  3: "3 – Comfortable",
  4: "4 – Strong",
  5: "5 – Expert",
};

const GAP_STATUS: Record<
  RoleAnalysisResponse["items"][number]["action_bucket"],
  { label: string; classes: string }
> = {
  met: { label: "Readiness threshold", classes: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  verify: { label: "Needs verification", classes: "border-amber-200 bg-amber-50 text-amber-800" },
  learn: { label: "Learning gap", classes: "border-rose-200 bg-rose-50 text-rose-800" },
  learn_and_verify: {
    label: "Learn and verify",
    classes: "border-violet-200 bg-violet-50 text-violet-800",
  },
};

const EVIDENCE_SOURCE_LABELS: Record<string, string> = {
  assessment: "Assessment",
  coursework: "Coursework",
  github: "GitHub",
  interview: "Interview",
  project: "Project",
  resume: "Resume or self-reported",
};

export default function SkillProfilePage() {
  const { activeRoleId, refreshKey, refreshAll, setSelectedSkillForVerify } = useAppContext();
  const navigate = useNavigate();
  const [data, setData] = useState<EvidenceResponse | null>(null);
  const [analysis, setAnalysis] = useState<RoleAnalysisResponse | null>(null);
  const [roleRequirements, setRoleRequirements] = useState<RoleRequirement[]>([]);
  const [analysisLoading, setAnalysisLoading] = useState(true);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [requirementsError, setRequirementsError] = useState<string | null>(null);
  const [skillsList, setSkillsList] = useState<Array<{ id: string; canonical_name: string }>>([]);

  // Manual entry form
  const [pickedSkill, setPickedSkill] = useState("python");
  const [level, setLevel] = useState(3);
  const [note, setNote] = useState("");
  const [customSkillName, setCustomSkillName] = useState("");

  // Resume & GitHub
  const [resumeText, setResumeText] = useState("");
  const [githubUser, setGithubUser] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadSkills = () => {
    api
      .listSkills()
      .then((res) => {
        setSkillsList(res.items);
        if (res.items.length > 0 && !res.items.some((s) => s.id === pickedSkill)) {
          setPickedSkill(res.items[0].id);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadSkills();
    api.evidence().then(setData).catch((e: Error) => setToast({ kind: "err", text: e.message }));
  }, [refreshKey]);

  useEffect(() => {
    let cancelled = false;
    setAnalysisLoading(true);
    setAnalysisError(null);
    setRequirementsError(null);
    setAnalysis(null);
    setRoleRequirements([]);

    api
      .analyzeRole(activeRoleId)
      .then((result) => {
        if (!cancelled) setAnalysis(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setAnalysisError(err instanceof Error ? err.message : "Could not analyze this target role.");
        }
      })
      .finally(() => {
        if (!cancelled) setAnalysisLoading(false);
      });

    api
      .roleRequirements(activeRoleId)
      .then((result) => {
        if (!cancelled) setRoleRequirements(result.requirements);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRequirementsError(err instanceof Error ? err.message : "Could not load role requirement sources.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeRoleId, refreshKey]);

  const handleAddManual = async (e: FormEvent) => {
    e.preventDefault();
    setBusy("manual");
    setToast(null);
    try {
      const res = await api.addManualSkill(pickedSkill, level, note, activeRoleId);
      setNote("");
      setToast({ kind: "ok", text: res.message });
      refreshAll();
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handleAddCustomSkill = async (e: FormEvent) => {
    e.preventDefault();
    if (!customSkillName.trim()) return;
    setBusy("custom");
    setToast(null);
    try {
      const res = await api.addCustomSkill(customSkillName.trim());
      setCustomSkillName("");
      loadSkills();
      setPickedSkill(res.skill.id);
      setToast({ kind: "ok", text: `${res.message} Now pick a level and click "Add Skill".` });
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handlePasteResume = async () => {
    if (!resumeText.trim()) {
      setToast({ kind: "err", text: "Paste your resume text first." });
      return;
    }
    setBusy("resume");
    setToast(null);
    try {
      const res = await api.ingestResumeText(resumeText, activeRoleId);
      setResumeText("");
      setToast({ kind: "ok", text: res.message });
      refreshAll();
    } catch (e) {
      setToast({ kind: "err", text: (e as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handlePdfUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("pdf");
    setToast(null);
    try {
      const res = await api.ingestResumePdf(file, activeRoleId);
      setToast({ kind: "ok", text: res.message });
      refreshAll();
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(null);
      e.target.value = "";
    }
  };

  const handleGithubSync = async () => {
    if (!githubUser.trim()) {
      setToast({ kind: "err", text: "Enter your real GitHub username first." });
      return;
    }
    setBusy("github");
    setToast(null);
    try {
      const res = await api.syncGitHub(githubUser.trim(), activeRoleId);
      setToast({ kind: "ok", text: `${res.message} Updated ${res.skills_updated.length} skill(s).` });
      refreshAll();
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteEvidence(id, activeRoleId);
      setToast({ kind: "ok", text: "Removed entry and updated your scores." });
      refreshAll();
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    }
  };

  const handleClearAll = async () => {
    try {
      const res = await api.clearMyData();
      setToast({ kind: "ok", text: res.message });
      refreshAll();
    } catch (err) {
      setToast({ kind: "err", text: (err as Error).message });
    }
  };

  const requirementBySkill = new Map(roleRequirements.map((requirement) => [requirement.skill_id, requirement]));
  const evidenceBySkill = new Map((data?.profiles ?? []).map((profile) => [profile.skill_id, profile]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand">Your Skills & Proof</p>
          <h1 className="text-3xl font-bold tracking-tight text-brand-ink">Skill Profile &amp; Gap Analysis</h1>
          <p className="mt-1 text-sm text-slate-600">
            Add your own skills below. Self-added or resume skills start as <strong>"Not proven yet"</strong> (max 30% trust) until you prove them with GitHub or a quick test.
          </p>
        </div>
        {data && data.evidence_count > 0 && (
          <button
            onClick={handleClearAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 size={14} /> Clear My Skills
          </button>
        )}
      </div>

      {toast && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            toast.kind === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {toast.text}
        </div>
      )}

      <section className="rounded-2xl border border-brand-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand">
              <Target size={14} /> Target-role analysis
            </p>
            <h2 className="text-xl font-bold tracking-tight text-brand-ink">
              {analysis?.target_role ?? "Skill-gap analysis"}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-600">
              Your evidence-weighted skill levels are compared with this role’s configured requirements.
              A low evidence score means “needs proof,” not necessarily “you lack the skill.”
            </p>
          </div>
          {analysis?.next_best_action && (
            <button
              type="button"
              onClick={() => {
                if (analysis.next_best_action?.type === "verify") {
                  setSelectedSkillForVerify(analysis.next_best_action.skill_id);
                  navigate("/assessments");
                } else {
                  navigate("/roadmap");
                }
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-brand-hover"
            >
              {analysis.next_best_action.cta_label} <ArrowUpRight size={14} />
            </button>
          )}
        </div>

        {analysisLoading ? (
          <p className="mt-5 rounded-lg bg-brand-canvas p-4 text-sm text-slate-600">
            Calculating skill gaps for the selected role…
          </p>
        ) : analysisError ? (
          <div className="mt-5 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
            <CircleAlert size={17} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Could not calculate this role’s skill gaps.</p>
              <p className="mt-1">{analysisError}</p>
              <button
                type="button"
                onClick={refreshAll}
                className="mt-2 font-semibold underline underline-offset-2"
              >
                Retry analysis
              </button>
            </div>
          </div>
        ) : analysis ? (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  label: "Claimed readiness",
                  value: `${analysis.claimed_readiness}%`,
                  detail: "Based on self-reported levels",
                  icon: TrendingUp,
                },
                {
                  label: "Evidence-weighted readiness",
                  value: `${analysis.verified_readiness}%`,
                  detail: "Levels weighted by evidence confidence",
                  icon: Target,
                },
                {
                  label: "At readiness threshold",
                  value: `${analysis.met_count} / ${analysis.items.length}`,
                  detail: "At least 78% of the role level and 55% evidence confidence",
                  icon: BookOpen,
                },
                {
                  label: "Skills to verify",
                  value: String(analysis.unverified_count),
                  detail: "Claims that need stronger proof",
                  icon: CircleAlert,
                },
              ].map(({ label, value, detail, icon: Icon }) => (
                <div key={label} className="rounded-xl border border-brand-line bg-brand-canvas/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-600">{label}</p>
                    <Icon size={15} className="shrink-0 text-brand" />
                  </div>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-brand-ink">{value}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{detail}</p>
                </div>
              ))}
            </div>

            {analysis.has_entries === false && (
              <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
                No skill evidence is recorded yet. The current scores are a cold start, not an assessment of your ability.
                Add skills or evidence below to personalize this analysis.
              </p>
            )}

            {requirementsError && (
              <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                Requirement source excerpts could not be loaded: {requirementsError}
              </p>
            )}

            <div className="mt-5 flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-[11px] leading-relaxed text-blue-900">
              <CircleAlert size={14} className="mt-0.5 shrink-0" />
              <p>
                Proven level = claimed level × evidence confidence. Learning priority = importance × learning gap ×
                prerequisite unlock weight. Priority scores rank next actions; they are not placement probabilities.
              </p>
            </div>

            {analysis.items.length > 0 ? (
              <div className="mt-5 space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h3 className="font-semibold text-brand-ink">Prioritized skill requirements</h3>
                  <p className="text-[11px] text-slate-500">Sorted by learning priority, then verification priority</p>
                </div>
                {analysis.items.map((item, index) => {
                  const status = GAP_STATUS[item.action_bucket];
                  const requirement = requirementBySkill.get(item.skill_id);
                  const evidenceProfile = evidenceBySkill.get(item.skill_id);
                  const targetWidth = Math.max(0, Math.min(100, (item.required_level / 5) * 100));
                  const claimedWidth = Math.max(0, Math.min(100, (item.current_level / 5) * 100));
                  const provenWidth = Math.max(0, Math.min(100, (item.effective_level / 5) * 100));

                  return (
                    <article key={item.skill_id} className="rounded-xl border border-brand-line p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-canvas text-xs font-bold text-brand">
                            {index + 1}
                          </span>
                          <div className="min-w-0">
                            <h4 className="font-semibold text-brand-ink">{item.skill_name}</h4>
                            <p className="mt-1 text-xs text-slate-500">
                              Target level <strong className="text-slate-700">{item.required_level}/5</strong>
                              <span className="mx-2">·</span>
                              Learning gap <strong className="text-slate-700">{item.learning_gap}/5</strong>
                            </p>
                          </div>
                        </div>
                        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${status.classes}`}>
                          {status.label}
                        </span>
                      </div>

                      <div className="mt-4 grid gap-2 text-[11px] sm:grid-cols-[130px_1fr_42px] sm:items-center">
                        <span className="font-medium text-slate-600">Claimed level</span>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-amber-400" style={{ width: `${claimedWidth}%` }} />
                        </div>
                        <span className="font-semibold tabular-nums text-slate-700">{item.current_level}/5</span>

                        <span className="font-medium text-slate-600">Evidence-weighted</span>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-blue-600" style={{ width: `${provenWidth}%` }} />
                        </div>
                        <span className="font-semibold tabular-nums text-slate-700">{item.effective_level}/5</span>

                        <span className="font-medium text-slate-600">Role target</span>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-slate-400" style={{ width: `${targetWidth}%` }} />
                        </div>
                        <span className="font-semibold tabular-nums text-slate-700">{item.required_level}/5</span>
                      </div>

                      <p className="mt-4 rounded-lg bg-brand-canvas px-3 py-2.5 text-xs leading-relaxed text-slate-700">
                        {item.explanation}
                      </p>
                      <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                        Evidence confidence: <strong>{Math.round(item.confidence * 100)}%</strong>
                        <span className="mx-1.5">·</span>
                        Sources:{" "}
                        {data
                          ? evidenceProfile?.source_types.length
                            ? evidenceProfile.source_types
                                .map((source) => EVIDENCE_SOURCE_LABELS[source] ?? source.replace(/_/g, " "))
                                .join(", ")
                            : "No evidence recorded"
                          : "Evidence details unavailable"}
                      </p>
                      {requirement?.source_excerpt && (
                        <p className="mt-2 border-l-2 border-brand-plum-border pl-3 text-[11px] italic leading-relaxed text-slate-500">
                          Role requirement source: “{requirement.source_excerpt}”
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[11px] leading-relaxed text-slate-500">
                          <p>
                            Learning priority: <strong>{item.learning_priority.toFixed(2)}</strong> = importance{" "}
                            {item.importance_weight.toFixed(1)} × gap {item.learning_gap.toFixed(2)} × prerequisite
                            unlock {item.unlock_weight.toFixed(2)}
                          </p>
                          {(item.action_bucket === "verify" || item.action_bucket === "learn_and_verify") && (
                            <p>
                              Verification priority: <strong>{item.verification_priority.toFixed(2)}</strong> = importance
                              × (1 − confidence) × max(claimed level, target × 0.5)
                            </p>
                          )}
                        </div>
                        {item.action_bucket !== "met" && (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.action_bucket === "verify") {
                                setSelectedSkillForVerify(item.skill_id);
                                navigate("/assessments");
                              } else {
                                navigate("/roadmap");
                              }
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand hover:bg-brand-canvas"
                          >
                            {item.action_bucket === "verify" ? "Verify skill" : "Open learning roadmap"}
                            <ArrowUpRight size={13} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-5 rounded-lg bg-brand-canvas p-4 text-sm text-slate-600">
                No requirements have been configured for this role yet.
              </p>
            )}
          </>
        ) : null}
      </section>

      {/* Step 1: Enter Skills Manually */}
      <section className="rounded-2xl border border-brand-border bg-white p-5 ">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
          <Plus size={18} className="text-brand" />
          Add a Skill Yourself
        </h2>
        <form onSubmit={handleAddManual} className="grid gap-3 md:grid-cols-[1.2fr_1fr_1.4fr_auto]">
          <select
            value={pickedSkill}
            onChange={(e) => setPickedSkill(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium focus:border-brand focus:outline-none"
          >
            {skillsList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.canonical_name}
              </option>
            ))}
          </select>

          <select
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {LEVEL_LABELS[n]}
              </option>
            ))}
          </select>

          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Where did you use it? (optional)"
            className="rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
          />

          <button
            type="submit"
            disabled={busy !== null}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            Add Skill
          </button>
        </form>

        <form onSubmit={handleAddCustomSkill} className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500">Don't see a skill in the dropdown?</span>
          <input
            value={customSkillName}
            onChange={(e) => setCustomSkillName(e.target.value)}
            placeholder="Type a new skill name (e.g., Django, Flutter)"
            className="w-64 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-brand focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy !== null}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            + Add to List
          </button>
        </form>
      </section>

      {/* Step 2: Optional Resume & GitHub */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-brand-line bg-white p-5 ">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <FileText size={18} className="text-brand" />
              Or Read Skills from Your Resume
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
              <Upload size={14} /> Upload PDF
              <input type="file" accept=".pdf,application/pdf" className="hidden" onChange={handlePdfUpload} />
            </label>
          </div>
          <textarea
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            rows={4}
            placeholder="Paste text from your resume here (example: Built an app using Python, SQL, React, and Git)…"
            className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-5 text-slate-800 focus:border-brand focus:outline-none"
          />
          <button
            onClick={handlePasteResume}
            disabled={busy !== null}
            className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {busy === "resume" || busy === "pdf" ? "Reading…" : "Find Skills in Resume"}
          </button>
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-brand-line bg-white p-5 ">
          <div>
            <div className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
              <Github size={18} className="text-slate-900" />
              Check Your Real GitHub Profile
            </div>
            <p className="mb-4 text-sm text-slate-600">
              Looks at your public GitHub projects to find real languages and tools you actually wrote code with.
            </p>
            <div className="flex gap-2">
              <input
                value={githubUser}
                onChange={(e) => setGithubUser(e.target.value)}
                placeholder="Your GitHub username"
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-brand focus:outline-none"
              />
              <button
                onClick={handleGithubSync}
                disabled={busy !== null}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {busy === "github" ? "Checking…" : "Check GitHub"}
              </button>
            </div>
          </div>
          <p className="mt-4 rounded-xl bg-brand-canvas p-3 text-xs text-slate-600">
            This only reads real public GitHub repos. If GitHub blocks requests or you're offline, it will tell you honestly.
          </p>
        </section>
      </div>

      {/* Saved Skills Summary */}
      {data && data.profiles.length > 0 ? (
        <section className="rounded-2xl border border-brand-line bg-white p-5 ">
          <h2 className="mb-3 font-semibold text-slate-900">Your Skills ({data.profiles.length})</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {data.profiles.map((p) => {
              const badge = STATUS_BADGE[p.verification_status] ?? STATUS_BADGE.unverified;
              return (
                <div key={p.skill_id} className="rounded-xl border border-brand-line p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900">{p.skill_name}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.style}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Level you listed</span>
                      <span className="font-semibold">{p.proficiency_level.toFixed(1)} / 5</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${(p.proficiency_level / 5) * 100}%` }} />
                    </div>
                    <div className="flex justify-between pt-1">
                      <span className="text-slate-500">Trust / Proof</span>
                      <span className="font-semibold text-brand">{Math.round(p.confidence * 100)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${p.confidence * 100}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-brand-line bg-white p-8 text-center text-sm text-slate-500">
          No skills added yet. Use <strong>"Add a Skill Yourself"</strong> above to get started!
        </div>
      )}

      {/* Proof List */}
      {data && data.evidence_items.length > 0 && (
        <section className="rounded-2xl border border-brand-line bg-white p-5 ">
          <h2 className="mb-3 font-semibold text-slate-900">Your Proof List ({data.evidence_items.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-brand-line uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Skill</th>
                  <th className="py-2 pr-3">Details</th>
                  <th className="py-2 pr-3">Trust</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.evidence_items.map((e) => {
                  const badge = STATUS_BADGE[e.verification_status] ?? STATUS_BADGE.unverified;
                  return (
                    <tr key={e.id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-800">{e.skill_name}</td>
                      <td className="py-2.5 pr-3 text-slate-700">
                        <p className="font-medium">{e.title}</p>
                        {e.description && <p className="text-slate-500">{e.description}</p>}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold">{Math.round(e.confidence * 100)}%</td>
                      <td className="py-2.5 pr-3">
                        <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.style}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <button
                          onClick={() => handleDelete(e.id)}
                          className="rounded p-1.5 text-slate-600 hover:bg-brand-rose-soft hover:text-brand-rose-ink"
                          title="Remove"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
