import { CheckCircle2, Code2, ListChecks, MessageSquare, Mic, MicOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type MCQCompleteResponse, type MCQStartResponse } from "../lib/api";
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

  const [codingInfo, setCodingInfo] = useState<{ judge0_configured: boolean; title: string; prompt: string; sample_input: string; expected_output: string; starter_code: string; message: string } | null>(null);

  useEffect(() => {
    api.listSkills().then((r) => setSkills(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedSkillForVerify) {
      setSkillId(selectedSkillForVerify);
      setSelectedSkillForVerify(null);
    }
  }, [selectedSkillForVerify, setSelectedSkillForVerify]);

  useEffect(() => {
    if (tab === "coding" && !codingInfo) {
      api.startCoding(skillId).then(setCodingInfo).catch(() => {});
    }
  }, [tab, codingInfo, skillId]);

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
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          Pick a skill:
          <select
            value={skillId}
            onChange={(e) => {
              setSkillId(e.target.value);
              setMcq(null);
              setMcqResult(null);
              setInterviewId(null);
              setInterviewDone(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
          >
            {skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.canonical_name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("mcq")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            tab === "mcq" ? "bg-brand text-white " : "border border-brand-line bg-white text-slate-700 hover:bg-brand-canvas"
          }`}
        >
          <ListChecks size={16} /> 5-Question Quiz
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
                Answers are checked on the server so nobody can peek. Passing raises trust up to <strong>75%</strong> and updates your Home score right away.
              </p>
              <button
                onClick={handleStartMCQ}
                disabled={busy}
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
                    New skill level: <strong>{mcqResult.proficiency_observed}/5</strong> · Trust: <strong>{Math.round(mcqResult.confidence_observed * 100)}%</strong> · Proven Match: <strong>{mcqResult.new_snapshot.verified_readiness}%</strong>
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
                Answer 3 short questions in your own words (type or use mic). Raises trust up to <strong>90%</strong>.
              </p>
              <button
                onClick={handleStartInterview}
                disabled={busy}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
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
                      Skill level: <strong>{interviewDone.proficiency_observed}/5</strong> · Trust: <strong>{Math.round(interviewDone.confidence_observed * 100)}%</strong> · Proven Match: <strong>{interviewDone.verified_readiness}%</strong>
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
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Code runner isn't connected yet</p>
            <p className="mt-1 text-xs">{codingInfo?.message ?? "Checking status…"}</p>
          </div>
          {codingInfo && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">{codingInfo.title}</h2>
              <p className="text-sm text-slate-600">{codingInfo.prompt}</p>
              <div className="grid gap-3 md:grid-cols-2 text-xs">
                <div className="rounded-xl bg-brand-canvas p-3">
                  <p className="font-semibold text-slate-500">Sample Input</p>
                  <code className="mt-1 block text-slate-800">{codingInfo.sample_input}</code>
                </div>
                <div className="rounded-xl bg-brand-canvas p-3">
                  <p className="font-semibold text-slate-500">Expected Output</p>
                  <code className="mt-1 block text-slate-800">{codingInfo.expected_output}</code>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs text-slate-100">{codingInfo.starter_code}</pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
