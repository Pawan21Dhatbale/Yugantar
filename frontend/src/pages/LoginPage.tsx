import { GraduationCap, Mail, School, UserRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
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

export default function LoginPage() {
  const { loginUser } = useAppContext();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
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
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    await signInWith(email);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-600 text-white">
            <GraduationCap size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">DnyanSetu</h1>
            <p className="text-sm text-slate-500">Enter your college email to continue</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email address</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="name@student.dnyansetu.edu"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
                autoFocus
              />
            </div>

            {detected === "student" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <UserRound size={12} /> Student account detected
              </p>
            )}
            {detected === "faculty" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <School size={12} /> Teacher account detected
              </p>
            )}
          </div>

          {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Opening…" : "Continue →"}
          </button>
        </form>

        {/* Prototype quick-pick sample emails */}
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            Prototype emails (click to fill & enter)
          </p>
          <div className="mt-2.5 space-y-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEmail(studentExample);
                signInWith(studentExample);
              }}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <UserRound size={14} className="text-emerald-600" />
                {studentExample}
              </span>
              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">Student</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEmail(facultyExample);
                signInWith(facultyExample);
              }}
              className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/40"
            >
              <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                <School size={14} className="text-indigo-600" />
                {facultyExample}
              </span>
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">Teacher</span>
            </button>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Any <code className="font-semibold">@student.*</code> email enters Student view. Any{" "}
            <code className="font-semibold">@faculty.*</code> or <code className="font-semibold">@teacher.*</code> email enters Teacher view.
            {supabaseConnected ? " Connected to Supabase." : " Saving locally for now (connect Supabase anytime)."}
          </p>
        </div>
      </div>
    </div>
  );
}
