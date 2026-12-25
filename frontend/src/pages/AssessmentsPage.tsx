import { CheckCircle2, Code2, ListChecks, MessageSquare, Mic, MicOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type CodingRunResponse, type CodingStartResponse, type MCQCompleteResponse, type MCQStartResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

type Tab = "mcq" | "interview" | "coding";

interface InterviewTurnUI {
  question: string;
  answer: string;
  feedback: string;
  scores: { correctness: number; depth: number; clarity: number; applied_reasoning: number };
}

export default function AssessmentsPage() {
  const { activeRoleId, selectedSkillForVerify, setSelectedSkillForVerify, refreshAll } = useAppContext();
  const navigate = useNavigate();

  const [tab, setTab] = useState<Tab>("mcq");
  const [skills, setSkills] = useState<Array<{ id: string; canonical_name: string }>>([]);
  const [skillsLoading, setSkillsLoading] = useState(true);
  const [skillId, setSkillId] = useState<string>(selectedSkillForVerify ?? "python");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [mcq, setMcq] = useState<MCQStartResponse | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [mcqResult, setMcqResult] = useState<MCQCompleteResponse | null>(null);

  const [interviewId, setInterviewId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [turns, setTurns] = useState<InterviewTurnUI[]>([]);
  const [interviewDone, setInterviewDone] = useState<{ proficiency_observed: number; confidence_observed: number; verified_readiness: number } | null>(null);
  const [listening, setListening] = useState(false);

  const [codingInfo, setCodingInfo] = useState<CodingStartResponse | null>(null);
  const [codingLoading, setCodingLoading] = useState(false);
  const [codingReloadKey, setCodingReloadKey] = useState(0);
  const [codingSource, setCodingSource] = useState("");
  const [codingInput, setCodingInput] = useState("");
  const [codingResult, setCodingResult] = useState<CodingRunResponse | null>(null);

  useEffect(() => {
    let active = true;
    api.listSkills()
      .then((r) => {
        if (!active) return;
        setSkills(r.items);
        setSkillId((current) => r.items.some((skill) => skill.id === current) ? current : r.items[0]?.id ?? "");
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load skills.");
      })
      .finally(() => {
        if (active) setSkillsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (selectedSkillForVerify) {
      setSkillId(selectedSkillForVerify);
      setMcq(null);
      setAnswers({});
      setMcqResult(null);
      setInterviewId(null);
      setCurrentQuestion(null);
      setAnswerText("");
      setTurns([]);
      setInterviewDone(null);
      setCodingResult(null);
      setError(null);
      setSelectedSkillForVerify(null);
    }
  }, [selectedSkillForVerify, setSelectedSkillForVerify]);

  useEffect(() => {
    if (tab !== "coding") return;
    let active = true;
    setCodingLoading(true);
    setCodingInfo(null);
    setCodingResult(null);
    setCodingSource("");
    setError(null);
    api.startCoding("python")
      .then((info) => {
        if (!active) return;
        setCodingInfo(info);
        setCodingSource(info.starter_code);
        setCodingInput(info.sample_input);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof Error ? e.message : "Could not load the coding exercise.");
      })
      .finally(() => {
        if (active) setCodingLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, codingReloadKey]);

  const handleStartMCQ = async () => {
    setBusy(true);
    setError(null);
    setMcqResult(null);
    setAnswers({});
    try {
      setMcq(await api.startMCQ(skillId));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitMCQ = async () => {
    if (!mcq) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.completeMCQ(mcq.assessment_id, answers, activeRoleId);
      setMcqResult(res);
      refreshAll();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleRunCoding = async () => {
    if (!codingInfo?.judge0_configured || !codingSource.trim()) return;
    setBusy(true);
    setError(null);
    setCodingResult(null);
    try {
      setCodingResult(await api.submitCoding(codingSource, codingInput, codingInfo.expected_output));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not run the coding submission.");
    } finally {
      setBusy(false);
    }
  };

  const handleStartInterview = async () => {
    setBusy(true);
    setError(null);
    setTurns([]);
    setInterviewDone(null);
    setAnswerText("");
    try {
      const res = await api.startInterview(skillId);
      setInterviewId(res.interview_id);
      setCurrentQuestion(res.question);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendAnswer = async () => {
    if (!interviewId || !currentQuestion || !answerText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.replyInterview(interviewId, answerText);
      setTurns((prev) => [
        ...prev,
        { question: currentQuestion, answer: answerText, feedback: res.evaluation.feedback, scores: res.evaluation },
      ]);
      setAnswerText("");
      if (res.has_next_question && res.next_question) {
        setCurrentQuestion(res.next_question);
      } else {
        setCurrentQuestion(null);
        const done = await api.finishInterview(interviewId, activeRoleId);
        setInterviewDone({
          proficiency_observed: done.proficiency_observed,
          confidence_observed: done.confidence_observed,
          verified_readiness: done.new_snapshot.verified_readiness,
        });
        refreshAll();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const toggleVoiceInput = () => {
    const win = window as unknown as Record<string, unknown>;
    const SpeechRec = (win.SpeechRecognition || win.webkitSpeechRecognition) as (new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onend: () => void;
      onerror: () => void;
      start: () => void;
    }) | undefined;
    if (!SpeechRec) {
      setError("Voice typing isn't supported in this browser — you can type your answer instead.");
      return;
    }
    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? "";
      if (transcript) setAnswerText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand">Prove Your Skills</p>
          <h1 className="text-3xl font-bold tracking-tight text-brand-ink">Quick Tests</h1>
          <p className="mt-1 text-sm text-slate-600">
            Finish a short quiz or practice interview to raise your <strong>Trust</strong> and <strong>Proven Match %</strong>.
          </p>
        </div>
        {tab !== "coding" && (
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            Assessment skill:
            <select
              value={skillId}
              disabled={skillsLoading || skills.length === 0 || busy}
              onChange={(e) => {
                setSkillId(e.target.value);
                setMcq(null);
                setAnswers({});
                setMcqResult(null);
                setInterviewId(null);
                setCurrentQuestion(null);
                setAnswerText("");
                setTurns([]);
                setInterviewDone(null);
                setError(null);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 disabled:opacity-60"
            >
              {skillsLoading && <option value="">Loading skills…</option>}
              {!skillsLoading && skills.length === 0 && <option value="">No skills available</option>}
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.canonical_name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("mcq")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "mcq" ? "bg-brand text-white " : "border border-brand-line bg-white text-slate-700 hover:bg-brand-canvas"
          }`}
        >
          <ListChecks size={16} /> 15-Question Quiz
        </button>
        <button
          onClick={() => setTab("interview")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "interview" ? "bg-brand text-white " : "border border-brand-line bg-white text-slate-700 hover:bg-brand-canvas"
          }`}
        >
          <MessageSquare size={16} /> Practice Interview
        </button>
        <button
          onClick={() => setTab("coding")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "coding" ? "bg-brand text-white " : "border border-brand-line bg-white text-slate-700 hover:bg-brand-canvas"
          }`}
        >
          <Code2 size={16} /> Coding Practice
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      {tab === "mcq" && (
        <section className="rounded-2xl border border-brand-line bg-white p-6 ">
          {!mcq && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">15-Question Quiz</h2>
              <p className="text-sm text-slate-600">
              Answers are checked on the server. Your score adds an assessment evidence signal, and the target-role readiness estimate recalculates; this is not a certification.
              </p>
              <button
                onClick={handleStartMCQ}
              disabled={busy || skillsLoading || skills.length === 0}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                {busy ? "Loading quiz…" : "Start 15-Question Quiz"}
              </button>
            </div>
          )}

          {mcq && !mcqResult && (
            <div className="space-y-5">
              <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-line bg-brand-canvas/95 px-4 py-3 backdrop-blur">
                <h2 className="text-base font-bold text-brand-ink">Testing: {mcq.skill_name}</h2>
                <div className="flex items-center gap-3 text-xs font-semibold text-brand-muted">
                  <span className="tabular-nums">
                    Answered {Object.keys(answers).length} / {mcq.questions.length}
                  </span>
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-brand-line">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{
                        width: `${Math.round((Object.keys(answers).length / Math.max(mcq.questions.length, 1)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
              {mcq.questions.map((q, qi) => (
                <div key={q.id} className="rounded-xl border border-brand-line p-4">
                  <p className="font-semibold text-slate-900">
                    {qi + 1}. {q.prompt}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oi) => {
                      const picked = answers[q.id] === oi;
                      return (
                        <button
                          key={opt}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                          className={`rounded-lg border px-3 py-2 text-left text-sm transition ${
                            picked
                              ? "border-brand bg-brand-soft font-semibold text-brand-deep"
                              : "border-brand-line bg-white text-slate-700 hover:bg-brand-canvas"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button
                onClick={handleSubmitMCQ}
                disabled={busy || Object.keys(answers).length < mcq.questions.length}
                className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {busy ? "Checking answers…" : "Submit Quiz"}
              </button>
            </div>
          )}

          {mcqResult && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-emerald-800">
                    <CheckCircle2 size={20} /> Done! You got {mcqResult.correct} out of {mcqResult.total} ({mcqResult.score_pct}%)
                  </div>
                  <p className="mt-1 text-sm text-emerald-900">
                    New skill level: <strong>{mcqResult.proficiency_observed}/5</strong> · Evidence confidence: <strong>{Math.round(mcqResult.confidence_observed * 100)}%</strong> · Verified readiness: <strong>{mcqResult.new_snapshot.verified_readiness}%</strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => navigate("/")} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800">
                    Go to Home →
                  </button>
                  <button onClick={() => { setMcq(null); setMcqResult(null); }} className="rounded-lg border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-800">
                    Try Another Skill
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {mcqResult.breakdown.map((b, i) => (
                  <div key={b.id} className={`rounded-xl border p-3.5 text-sm ${b.is_correct ? "border-emerald-200 bg-emerald-50/40" : "border-rose-200 bg-rose-50/40"}`}>
                    <p className="font-semibold text-slate-900">{i + 1}. {b.prompt}</p>
                    <p className="mt-1 text-xs text-slate-700"><strong>Why:</strong> {b.explanation}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {tab === "interview" && (
        <section className="rounded-2xl border border-brand-line bg-white p-6 ">
          {!interviewId && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">3-Question Practice Interview</h2>
              <p className="text-sm text-slate-600">
                Answer 3 short questions in your own words (type or use mic). Rubric scores add an interview evidence signal to your skill profile.
              </p>
              <button
                onClick={handleStartInterview}
                disabled={busy || skillsLoading || skills.length === 0}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
              >
                Start Practice Interview
              </button>
            </div>
          )}

          {interviewId && (
            <div className="space-y-4">
              <h2 className="font-bold text-slate-900">Progress: {turns.length} of 3 answered</h2>

              {turns.map((t, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-brand-line bg-brand-canvas/70 p-4 text-sm">
                  <p className="font-semibold text-slate-900">Q{idx + 1}: {t.question}</p>
                  <p className="rounded-lg bg-white p-2.5 text-slate-700">{t.answer}</p>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">Accuracy {t.scores.correctness}</span>
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">Detail {t.scores.depth}</span>
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">Clarity {t.scores.clarity}</span>
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">Practical {t.scores.applied_reasoning}</span>
                  </div>
                  <p className="text-xs text-slate-600">{t.feedback}</p>
                </div>
              ))}

              {currentQuestion && !interviewDone && (
                <div className="space-y-3 rounded-xl border border-brand-border bg-brand-soft/50 p-4">
                  <p className="font-semibold text-brand-ink">Q{turns.length + 1}: {currentQuestion}</p>
                  <textarea
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    rows={4}
                    placeholder="Write your answer here in simple words…"
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm focus:border-brand focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      onClick={toggleVoiceInput}
                      type="button"
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                        listening ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      {listening ? <MicOff size={14} /> : <Mic size={14} />}
                      {listening ? "Listening…" : "Speak Answer (Optional)"}
                    </button>
                    <button
                      onClick={handleSendAnswer}
                      disabled={busy || answerText.trim().length < 5}
                      className="rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                    >
                      {busy ? "Scoring…" : "Send Answer"}
                    </button>
                  </div>
                </div>
              )}

              {interviewDone && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                  <div>
                    <p className="font-bold text-emerald-800">Interview Complete — Your score is updated!</p>
                    <p className="mt-1 text-sm text-emerald-900">
                      Skill level: <strong>{interviewDone.proficiency_observed}/5</strong> · Evidence confidence: <strong>{Math.round(interviewDone.confidence_observed * 100)}%</strong> · Verified readiness: <strong>{interviewDone.verified_readiness}%</strong>
                    </p>
                  </div>
                  <button onClick={() => navigate("/")} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white">
                    Go to Home →
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === "coding" && (
        <section className="rounded-2xl border border-brand-line bg-white p-6 ">
          {codingLoading && <p className="text-sm text-slate-600">Loading the Python practice challenge…</p>}
          {codingInfo && (
            <div className="space-y-3">
              <div className={`rounded-xl border p-4 text-sm ${
                codingInfo.judge0_configured
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}>
                <p className="font-semibold">{codingInfo.judge0_configured ? "Judge0 is configured" : "Code runner unavailable"}</p>
                <p className="mt-1 text-xs">{codingInfo.message}</p>
              </div>
              <h2 className="text-lg font-bold text-slate-900">{codingInfo.title}</h2>
              <p className="text-sm text-slate-600">{codingInfo.prompt}</p>
              <p className="rounded-lg bg-brand-canvas px-3 py-2 text-xs text-slate-600">
                Python practice only. Running this sample does not update your skill profile or readiness score.
              </p>
              <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
                Python source code
                <textarea
                  value={codingSource}
                  onChange={(e) => {
                    setCodingSource(e.target.value);
                    setCodingResult(null);
                  }}
                  rows={12}
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-300 bg-slate-950 p-4 font-mono text-xs text-slate-100 focus:border-brand focus:outline-none"
                />
              </label>
              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <label className="space-y-1.5 rounded-xl bg-brand-canvas p-3 font-semibold text-slate-600">
                  Sample input
                  <textarea
                    value={codingInput}
                    onChange={(e) => {
                      setCodingInput(e.target.value);
                      setCodingResult(null);
                    }}
                    rows={3}
                    className="block w-full rounded-lg border border-slate-300 bg-white p-2 font-mono font-normal text-slate-800"
                  />
                </label>
                <div className="rounded-xl bg-brand-canvas p-3">
                  <p className="font-semibold text-slate-500">Expected output</p>
                  <code className="mt-2 block whitespace-pre-wrap text-slate-800">{codingInfo.expected_output}</code>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleRunCoding}
                  disabled={!codingInfo.judge0_configured || busy || !codingSource.trim()}
                  className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Running code…" : "Run with Sample Input"}
                </button>
                {!codingInfo.judge0_configured && (
                  <button
                    onClick={() => setCodingReloadKey((key) => key + 1)}
                    disabled={codingLoading}
                    className="rounded-xl border border-brand-line px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-brand-canvas disabled:opacity-50"
                  >
                    Recheck configuration
                  </button>
                )}
              </div>
              {!codingInfo && !codingLoading && error && (
                <button
                  onClick={() => setCodingReloadKey((key) => key + 1)}
                  className="rounded-xl border border-brand-line px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-brand-canvas"
                >
                  Retry loading exercise
                </button>
              )}
              {codingResult && (
                <div aria-live="polite" className="space-y-2 rounded-xl border border-brand-line bg-brand-canvas p-4">
                  <p className="text-sm font-semibold text-brand-ink">
                    Result: {codingResult.result.status?.description ?? "Execution finished"}
                  </p>
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 text-xs text-slate-100">
                    {codingResult.result.stdout || codingResult.result.stderr || codingResult.result.compile_output || codingResult.result.message || "No output returned."}
                  </pre>
                  {(codingResult.result.time || codingResult.result.memory != null) && (
                    <p className="text-xs text-slate-600">
                      {codingResult.result.time && `Time: ${codingResult.result.time}s`}
                      {codingResult.result.time && codingResult.result.memory != null && " · "}
                      {codingResult.result.memory != null && `Memory: ${codingResult.result.memory} KB`}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
