import {
  AlertCircle,
  BookOpen,
  Building2,
  ChevronDown,
  Hash,
  Mail,
  School,
  ShieldCheck,
  Target,
  TrendingUp,
  UserPlus,
  UserRound,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import BrandMark from "../components/BrandMark";
import { api } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

function previewRole(email: string): "student" | "faculty" | null {
  const clean = email.trim().toLowerCase();
  if (!clean.includes("@")) return null;
  if (clean.includes("@student.") || clean.includes("@students.")) return "student";
  if (
    clean.includes("@faculty.") ||
    clean.includes("@teacher.") ||
    clean.includes("@teachers.") ||
    clean.includes("@staff.")
  ) {
    return "faculty";
  }
  return null;
}

const STUDENT_BENEFITS = [
  {
    title: "Know What Jobs Expect",
    desc: "Pick a target role or paste any job description to see the exact technical skills companies ask for.",
    icon: Target,
    iconBg: "bg-brand-soft text-brand border-brand-border",
    topBar: "bg-brand",
  },
  {
    title: "See Your Real Readiness",
    desc: "Compare the skills you listed with the ones you have actually proven — no inflated scores or guesswork.",
    icon: ShieldCheck,
    iconBg: "bg-brand-ok-soft text-brand-ok border-brand-border",
    topBar: "bg-brand-ok",
  },
  {
    title: "Prove Your Skills",
    desc: "Back up resume claims with GitHub projects, quick MCQs, coding exercises, and practice interviews.",
    icon: School,
    iconBg: "bg-brand-plum-soft text-brand-plum border-brand-plum-border",
    topBar: "bg-brand-plum",
  },
  {
    title: "Follow an Ordered Study Plan",
    desc: "Learn foundational topics before advanced ones using a clear roadmap linked to free resources.",
    icon: BookOpen,
    iconBg: "bg-brand-warm-soft text-brand-warm-ink border-brand-warm-border",
    topBar: "bg-brand-warm",
  },
  {
    title: "Spot Weak Areas Early",
    desc: "Catch missing or unverified skills well before placements so you know where to spend your time.",
    icon: AlertCircle,
    iconBg: "bg-brand-rose-soft text-brand-rose border-brand-rose-border",
    topBar: "bg-brand-rose",
  },
  {
    title: "Track Growth Over Time",
    desc: "Watch your readiness score update automatically every time you add a project or complete a quick test.",
    icon: TrendingUp,
    iconBg: "bg-brand-sand-soft text-brand-ink border-brand-border",
    topBar: "bg-[#B58952]",
  },
];

export default function LoginPage() {
  const { loginUser, registerUser } = useAppContext();
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [regRole, setRegRole] = useState<"student" | "faculty">("student");
  const [department, setDepartment] = useState("");
  const [rollNumber, setRollNumber] = useState("");

  const [studentExample, setStudentExample] = useState("om.patil@student.dnyansetu.edu");
  const [facultyExample, setFacultyExample] = useState("prof.kulkarni@faculty.dnyansetu.edu");
  const [supabaseConnected, setSupabaseConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .loginHints()
      .then((h) => {
        setStudentExample(h.student_example);
        setFacultyExample(h.faculty_example);
        setSupabaseConnected(h.supabase_connected);
      })
      .catch(() => {});
  }, []);

  const detected = previewRole(email);

  const signInWith = async (targetEmail: string) => {
    setBusy(true);
    setError(null);
    try {
      const user = await loginUser(targetEmail);
      navigate(user.role === "faculty" ? "/faculty" : "/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "signin") {
      if (!email.trim()) {
        setError("Please enter your email.");
        return;
      }
      await signInWith(email);
      return;
    }

    if (!fullName.trim() || fullName.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setBusy(true);
    try {
      const user = await registerUser({
        full_name: fullName.trim(),
        email: email.trim(),
        role: regRole,
        department: department.trim() || undefined,
        roll_number: regRole === "student" ? rollNumber.trim() || undefined : undefined,
      });
      navigate(user.role === "faculty" ? "/faculty" : "/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const scrollToInfo = () => {
    document.getElementById("student-info")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-brand-canvas text-brand-ink">
      {/* ==================== TOP SECTION: LOGIN WITH ANIMATED BRIDGE BG ==================== */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#faf5ec] px-4 py-14">
        <img
          src="/login-bg.jpg"
          alt=""
          aria-hidden="true"
          className="login-bg-motion pointer-events-none absolute inset-0 h-full w-full object-cover object-center select-none"
        />

        <div
          aria-hidden="true"
          className="login-glow-motion pointer-events-none absolute -top-24 left-1/3 h-96 w-96 rounded-full bg-amber-200/35 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#fffaf0]/30 via-[#fffaf0]/20 to-[#1e2624]/25"
        />

        {/* Login Card (centered right at the top, clean frosted white) */}
        <div className="login-card-enter relative z-10 w-full max-w-md rounded-3xl border border-white/80 bg-white/[0.90] p-8 shadow-2xl shadow-stone-900/15 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-white shadow-sm">
              <BrandMark className="h-6 w-8 text-[#F3E6D3]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-brand-ink">DnyanSetu</h1>
              <p className="text-sm text-brand-muted">
                {mode === "signin"
                  ? "Sign in with your registered email"
                  : "Register a new student or teacher account"}
              </p>
            </div>
          </div>

          {/* Sign In / New Registration Toggle */}
          <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-brand-line bg-brand-canvas p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                mode === "signin"
                  ? "bg-white text-brand-ink shadow-sm"
                  : "text-brand-muted hover:text-brand-ink"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
                mode === "register"
                  ? "bg-brand text-white shadow-sm"
                  : "text-brand-muted hover:text-brand-ink"
              }`}
            >
              <UserPlus size={14} /> New Registration
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-brand-ink">
                    Register as
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setRegRole("student")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        regRole === "student"
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-brand-line bg-white text-brand-muted hover:bg-brand-canvas"
                      }`}
                    >
                      <UserRound size={14} /> Student
                    </button>
                    <button
                      type="button"
                      onClick={() => setRegRole("faculty")}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        regRole === "faculty"
                          ? "border-brand-plum bg-brand-plum-soft text-brand-plum"
                          : "border-brand-line bg-white text-brand-muted hover:bg-brand-canvas"
                      }`}
                    >
                      <School size={14} /> Teacher / HOD
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-brand-ink">
                    Full name
                  </label>
                  <div className="relative">
                    <UserRound size={16} className="pointer-events-none absolute left-3.5 top-3 text-neutral-500" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        setError(null);
                      }}
                      placeholder={regRole === "student" ? "e.g. Pawan Dhatbale" : "e.g. Prof. Snehal Kulkarni"}
                      className="w-full rounded-xl border border-brand-line bg-white py-2.5 pl-10 pr-3.5 text-sm focus:border-brand focus:outline-none"
                      autoFocus
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-brand-ink">
                Email address
              </label>
              <div className="relative">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-3 text-neutral-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError(null);
                  }}
                  placeholder={
                    mode === "register"
                      ? "Enter any new email (e.g. name@gmail.com)"
                      : "name@student.dnyansetu.edu"
                  }
                  className="w-full rounded-xl border border-brand-line bg-white py-2.5 pl-10 pr-3.5 text-sm focus:border-brand focus:outline-none"
                  autoFocus={mode === "signin"}
                />
              </div>

              {mode === "signin" && detected === "student" && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                  <UserRound size={12} /> Student account detected
                </p>
              )}
              {mode === "signin" && detected === "faculty" && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-plum-soft px-2.5 py-0.5 text-xs font-semibold text-brand-plum">
                  <School size={12} /> Teacher account detected
                </p>
              )}
            </div>

            {mode === "register" && (
              <div className={`grid gap-3 ${regRole === "student" ? "grid-cols-2" : "grid-cols-1"}`}>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-brand-ink">
                    Department <span className="font-normal text-brand-muted">(optional)</span>
                  </label>
                  <div className="relative">
                    <Building2 size={15} className="pointer-events-none absolute left-3 top-3 text-neutral-500" />
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="Computer Eng."
                      className="w-full rounded-xl border border-brand-line bg-white py-2.5 pl-9 pr-3 text-xs focus:border-brand focus:outline-none"
                    />
                  </div>
                </div>
                {regRole === "student" && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-brand-ink">
                      Roll no. <span className="font-normal text-brand-muted">(optional)</span>
                    </label>
                    <div className="relative">
                      <Hash size={15} className="pointer-events-none absolute left-3 top-3 text-neutral-500" />
                      <input
                        type="text"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="e.g. 52"
                        className="w-full rounded-xl border border-brand-line bg-white py-2.5 pl-9 pr-3 text-xs focus:border-brand focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-brand-rose-border bg-brand-rose-soft px-3.5 py-2.5 text-xs text-brand-rose">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-brand py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover disabled:opacity-50"
            >
              {busy
                ? "Please wait…"
                : mode === "signin"
                  ? "Continue →"
                  : regRole === "student"
                    ? "Register as Student →"
                    : "Register as Teacher →"}
            </button>
          </form>

          {mode === "signin" && (
            <div className="mt-6 rounded-2xl border border-brand-line bg-brand-canvas/90 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand-muted">
                Quick-pick emails (click to enter)
              </p>
              <div className="mt-2.5 space-y-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEmail(studentExample);
                    void signInWith(studentExample);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-brand-line bg-white px-3 py-2 text-left text-xs transition hover:border-brand-border hover:bg-brand-soft/60 disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 font-medium text-brand-ink">
                    <UserRound size={14} className="text-brand" />
                    {studentExample}
                  </span>
                  <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">
                    Student
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEmail(facultyExample);
                    void signInWith(facultyExample);
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-brand-line bg-white px-3 py-2 text-left text-xs transition hover:border-brand-plum-border hover:bg-brand-plum-soft/60 disabled:opacity-50"
                >
                  <span className="flex items-center gap-2 font-medium text-brand-ink">
                    <School size={14} className="text-brand-plum" />
                    {facultyExample}
                  </span>
                  <span className="rounded-full bg-brand-plum-soft px-2 py-0.5 text-[10px] font-semibold text-brand-plum">
                    Teacher
                  </span>
                </button>
              </div>
              <p className="mt-3 text-[11px] text-brand-muted">
                {supabaseConnected ? "Connected to Supabase." : "Saving locally for now."}
              </p>
            </div>
          )}
        </div>

        {/* Gentle Scroll Cue */}
        <button
          type="button"
          onClick={scrollToInfo}
          className="scroll-cue-bounce relative z-10 mt-8 inline-flex items-center gap-1.5 rounded-full border border-white/75 bg-white/80 px-4 py-1.5 text-xs font-semibold text-brand-ink shadow-sm backdrop-blur-md transition hover:bg-white"
        >
          How DnyanSetu helps students <ChevronDown size={14} className="text-brand-warm" />
        </button>
      </section>

      {/* ==================== BELOW LOGIN: STUDENT-VIEW INFO ==================== */}
      <section id="student-info" className="border-t border-brand-line bg-white px-5 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center rounded-full border border-brand-warm-border bg-brand-warm-soft px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-warm-ink">
              For Students
            </span>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-brand-ink sm:text-4xl">
              How DnyanSetu helps you get job-ready
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-brand-muted sm:text-base">
              No confusing jargon or fake scores — just a clear picture of what you know, what you
              need to prove, and what to learn next.
            </p>
          </div>

          {/* 6 Colorful Student-Focused Cards */}
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STUDENT_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="relative overflow-hidden rounded-2xl border border-brand-line bg-brand-canvas/55 p-6 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-sm"
                >
                  <div className={`absolute inset-x-0 top-0 h-1 ${item.topBar}`} />
                  <div className={`mb-4 grid h-10 w-10 place-items-center rounded-xl border ${item.iconBg}`}>
                    <Icon size={19} />
                  </div>
                  <h3 className="text-[15px] font-bold text-brand-ink">{item.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-brand-muted">{item.desc}</p>
                </article>
              );
            })}
          </div>

          {/* Simple 3-Step Student Journey Strip */}
          <div className="mt-10 grid gap-3 rounded-2xl border border-brand-line bg-brand-canvas p-5 sm:grid-cols-3 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                1
              </span>
              <div>
                <p className="text-sm font-bold text-brand-ink">Add your skills</p>
                <p className="text-xs text-brand-muted">Enter manually, upload resume PDF, or link GitHub.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-plum text-xs font-bold text-white">
                2
              </span>
              <div>
                <p className="text-sm font-bold text-brand-ink">Verify with quick proof</p>
                <p className="text-xs text-brand-muted">Take adaptive MCQs, coding tests, or mock interviews.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-warm text-xs font-bold text-white">
                3
              </span>
              <div>
                <p className="text-sm font-bold text-brand-ink">Close your skill gaps</p>
                <p className="text-xs text-brand-muted">Follow your ordered study plan until you are role-ready.</p>
              </div>
            </div>
          </div>

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Back to Sign In ↑
            </button>
          </div>
        </div>
      </section>

      <footer className="border-t border-brand-line bg-brand-canvas px-5 py-6 text-center text-xs text-brand-muted">
        <strong className="font-semibold text-brand-ink">DnyanSetu</strong> · Team Yugantar · PICT TECHFIESTA&apos;27 (EE-02)
      </footer>
    </div>
  );
}
