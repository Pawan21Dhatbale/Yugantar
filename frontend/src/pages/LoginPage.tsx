import { Building2, GraduationCap, Hash, Mail, School, UserPlus, UserRound } from "lucide-react";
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-600 text-white">
            <GraduationCap size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">DnyanSetu</h1>
            <p className="text-sm text-slate-500">
              {mode === "signin"
                ? "Sign in with your registered email"
                : "Register a new student or teacher account"}
            </p>
          </div>
        </div>

        {/* Sign In / New Registration Toggle */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              mode === "signin"
                ? "bg-white text-slate-950 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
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
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <UserPlus size={14} /> New Registration
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === "register" && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Register as
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRegRole("student")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      regRole === "student"
                        ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <UserRound size={14} /> Student
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegRole("faculty")}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      regRole === "faculty"
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <School size={14} /> Teacher / HOD
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">Full name</label>
                <div className="relative">
                  <UserRound size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setError(null);
                    }}
                    placeholder={regRole === "student" ? "e.g. Pawan Dhatbale" : "e.g. Prof. Snehal Kulkarni"}
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
                    autoFocus
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">Email address</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3.5 top-3 text-slate-400" />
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
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-indigo-500 focus:outline-none"
                autoFocus={mode === "signin"}
              />
            </div>

            {mode === "signin" && detected === "student" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                <UserRound size={12} /> Student account detected
              </p>
            )}
            {mode === "signin" && detected === "faculty" && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                <School size={12} /> Teacher account detected
              </p>
            )}
          </div>

          {mode === "register" && (
            <div className={`grid gap-3 ${regRole === "student" ? "grid-cols-2" : "grid-cols-1"}`}>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Department <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <div className="relative">
                  <Building2 size={15} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Computer Eng."
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
              {regRole === "student" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Roll no. <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <div className="relative">
                    <Hash size={15} className="pointer-events-none absolute left-3 top-3 text-slate-400" />
                    <input
                      type="text"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="e.g. 52"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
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
          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              Prototype emails (click to fill &amp; enter)
            </p>
            <div className="mt-2.5 space-y-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setEmail(studentExample);
                  void signInWith(studentExample);
                }}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-emerald-300 hover:bg-emerald-50/50 disabled:opacity-50"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <UserRound size={14} className="text-emerald-600" />
                  {studentExample}
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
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
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/50 disabled:opacity-50"
              >
                <span className="flex items-center gap-2 font-medium text-slate-800">
                  <School size={14} className="text-indigo-600" />
                  {facultyExample}
                </span>
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                  Teacher
                </span>
              </button>
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
              New student with Gmail or another college email? Switch to{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className="font-semibold text-indigo-600 hover:underline"
              >
                New Registration
              </button>{" "}
              above.
              {supabaseConnected ? " Connected to Supabase." : " Saving locally for now (connect Supabase anytime)."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
