import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  LoaderCircle,
  Lock,
  Mail,
  Sparkles,
  User,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { PortalType } from "../types/app";

export default function LoginPage({ initialPortal = "student" }: { initialPortal?: PortalType }) {
  const navigate = useNavigate();
  const { supabaseConfigured, signInForPortal, signUpForPortal } = useAuth();

  const [portal, setPortal] = useState<PortalType>(initialPortal);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [facultyRole, setFacultyRole] = useState<"faculty" | "hod">("faculty");
  const [designation, setDesignation] = useState("");

  const isStudent = portal === "student";

  function switchPortal(next: PortalType) {
    setPortal(next);
    setError(null);
    setNotice(null);
    navigate(next === "student" ? "/login/student" : "/login/faculty", { replace: true });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === "signin") {
        await signInForPortal(email.trim(), password, portal);
        navigate(portal === "student" ? "/student" : "/faculty", { replace: true });
      } else {
        if (!fullName.trim()) {
          throw new Error("Please enter your full name.");
        }
        const parsedYear = graduationYear.trim() ? Number(graduationYear.trim()) : undefined;
        if (parsedYear !== undefined && (Number.isNaN(parsedYear) || parsedYear < 2000 || parsedYear > 2050)) {
          throw new Error("Please enter a valid graduation year (2000–2050).");
        }
        const result = await signUpForPortal({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          role: isStudent ? "student" : facultyRole,
          department_name: departmentName.trim() || undefined,
          roll_number: isStudent ? rollNumber.trim() || undefined : undefined,
          designation: !isStudent ? designation.trim() || undefined : undefined,
          graduation_year: isStudent ? parsedYear : undefined,
        });

        if (result.needsEmailConfirmation) {
          setNotice(
            "Account created! Please check your email inbox to confirm your account, then sign in here."
          );
          setMode("signin");
          setPassword("");
        } else {
          navigate(isStudent ? "/student" : "/faculty", { replace: true });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917] lg:grid lg:grid-cols-[1.05fr_1fr]">
      {/* Left Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[#E7E5E4] bg-[#F4F2EE] p-12 lg:flex">
        <div
          className={`pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full hidden ${
            isStudent ? "bg-[#F0FDF4]" : "bg-[#F0FDF4]"
          }`}
        />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917]">
            <ArrowLeft size={14} /> Back to home
          </Link>

          <div className="mt-10 flex items-center gap-3">
            <div
              className={`grid h-11 w-11 place-items-center rounded-xl ${
                isStudent
                  ? "bg-[#15803D] text-white"
                  : "bg-[#1C1917] text-white"
              }`}
            >
              {isStudent ? <GraduationCap size={23} /> : <Building2 size={23} />}
            </div>
            <div>
              <p className="text-lg font-bold leading-tight text-[#1C1917]">DnyanSetu AI</p>
              <p className="text-xs text-[#57534E]">Career Intelligence Platform</p>
            </div>
          </div>

          <h1 className="mt-12 max-w-md text-4xl font-bold leading-tight tracking-tight text-[#1C1917]">
            {isStudent
              ? "Student Career Readiness Workspace"
              : "HOD & Faculty Intelligence Console"}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-[#57534E]">
            {isStudent
              ? "Track verified skills, inspect evidence-backed gaps against real ESCO occupations, and follow your prioritized learning roadmap."
              : "Analyze department skill gaps, verify student proof submissions, and align curriculum & job roles using real institutional data."}
          </p>
        </div>

        <div className="relative space-y-4">
          <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
              <Sparkles size={14} /> Evidence-first security
            </div>
            <p className="mt-2 text-xs leading-5 text-[#57534E]">
              Powered by Supabase Auth &amp; PostgreSQL Row Level Security. Dashboards render strictly
              from real database records — zero demo or fabricated results.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E7E5E4] bg-white p-3.5">
              <p className="font-semibold text-[#1C1917]">Student Portal</p>
              <p className="mt-1 text-[#57534E]">Skills, ESCO gaps, proof &amp; roadmap</p>
            </div>
            <div className="rounded-xl border border-[#E7E5E4] bg-white p-3.5">
              <p className="font-semibold text-[#1C1917]">HOD &amp; Faculty Portal</p>
              <p className="mt-1 text-[#57534E]">Cohort gaps, review &amp; catalogue</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Auth Panel */}
      <main className="flex min-h-screen items-center justify-center p-6 sm:p-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-md space-y-5"
        >
          {/* Mobile Header */}
          <div className="flex items-center justify-between lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#15803D] text-white">
                <Sparkles size={18} />
              </div>
              <span className="font-bold text-[#1C1917]">DnyanSetu AI</span>
            </Link>
            <Link to="/" className="text-xs text-[#57534E] hover:text-[#1C1917]">
              Home
            </Link>
          </div>

          {/* Portal Switcher */}
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#57534E]">
              Select login portal
            </p>
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E7E5E4] bg-[#F4F2EE] p-1.5">
              <button
                type="button"
                onClick={() => switchPortal("student")}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  isStudent
                    ? "bg-[#1C1917] text-white shadow-sm"
                    : "text-[#57534E] hover:bg-white hover:text-[#1C1917]"
                }`}
              >
                <GraduationCap size={16} /> Student
              </button>
              <button
                type="button"
                onClick={() => switchPortal("faculty")}
                className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                  !isStudent
                    ? "bg-[#15803D] text-white shadow-sm"
                    : "text-[#57534E] hover:bg-white hover:text-[#1C1917]"
                }`}
              >
                <Building2 size={16} /> HOD &amp; Faculty
              </button>
            </div>
          </div>

          {/* Form Card */}
          <section className="ds-card p-6 sm:p-7">
            <div className="mb-5">
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  isStudent
                    ? "border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]"
                    : "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                }`}
              >
                {isStudent ? "Student Portal" : "HOD & Faculty Portal"}
              </span>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#1C1917]">
                {mode === "signin" ? "Sign in to continue" : "Create your account"}
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                {mode === "signin"
                  ? isStudent
                    ? "Access your skill profile, gap analysis, and learning roadmap."
                    : "Access department analytics, student roster, and evidence review."
                  : isStudent
                    ? "Register as a student to connect with your department dataset."
                    : "Register as Faculty or Head of Department (HOD)."}
              </p>
            </div>

            {!supabaseConfigured ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3 text-xs text-[#78350F]">
                <AlertCircle size={15} className="mt-0.5 shrink-0 text-[#B45309]" />
                <div>
                  <p className="font-semibold">Supabase is not configured</p>
                  <p className="mt-0.5 text-[#78350F]">
                    Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{" "}
                    <code>frontend/.env</code> and restart Vite.
                  </p>
                </div>
              </div>
            ) : null}

            {error ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
                <AlertCircle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            ) : null}

            {notice ? (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#15803D]">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
                <span>{notice}</span>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "signup" ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Full name</label>
                    <div className="relative">
                      <User size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder={isStudent ? "e.g. Aarav Patil" : "e.g. Dr. Snehal Kulkarni"}
                        className="ds-input pl-9"
                      />
                    </div>
                  </div>

                  {!isStudent ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Role</label>
                        <select
                          value={facultyRole}
                          onChange={(e) => setFacultyRole(e.target.value as "faculty" | "hod")}
                          className="ds-input"
                        >
                          <option value="faculty">Faculty</option>
                          <option value="hod">HOD</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Designation</label>
                        <input
                          type="text"
                          value={designation}
                          onChange={(e) => setDesignation(e.target.value)}
                          placeholder="e.g. Professor"
                          className="ds-input"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Roll number</label>
                        <input
                          type="text"
                          value={rollNumber}
                          onChange={(e) => setRollNumber(e.target.value)}
                          placeholder="e.g. CS2026-014"
                          className="ds-input"
                        />
                      </div>
                      <div>
                        <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Graduation year</label>
                        <input
                          type="number"
                          min={2000}
                          max={2050}
                          value={graduationYear}
                          onChange={(e) => setGraduationYear(e.target.value)}
                          placeholder="e.g. 2027"
                          className="ds-input"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Department</label>
                    <input
                      type="text"
                      value={departmentName}
                      onChange={(e) => setDepartmentName(e.target.value)}
                      placeholder="e.g. Computer Engineering"
                      className="ds-input"
                    />
                  </div>
                </>
              ) : null}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Email address</label>
                <div className="relative">
                  <Mail size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isStudent ? "student@college.edu" : "faculty@college.edu"}
                    className="ds-input pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#44403C]">Password</label>
                <div className="relative">
                  <Lock size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="ds-input pl-9"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !supabaseConfigured}
                className={`mt-1 w-full ${isStudent ? "ds-btn-primary" : "ds-btn-emerald"}`}
              >
                {submitting ? <LoaderCircle size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                {mode === "signin"
                  ? isStudent
                    ? "Sign in as Student"
                    : "Sign in as HOD / Faculty"
                  : isStudent
                    ? "Create Student Account"
                    : "Create HOD / Faculty Account"}
              </button>
            </form>

            <div className="mt-5 border-t border-[#E7E5E4] pt-4 text-center text-xs text-[#57534E]">
              {mode === "signin" ? "New to DnyanSetu AI?" : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === "signin" ? "signup" : "signin");
                  setError(null);
                  setNotice(null);
                }}
                className={`font-semibold hover:underline ${isStudent ? "text-[#15803D]" : "text-[#15803D]"}`}
              >
                {mode === "signin" ? "Create account" : "Sign in"}
              </button>
            </div>
          </section>

          <p className="text-center text-[11px] text-[#78716C]">
            Role separation enforced strictly via Supabase Auth &amp; PostgreSQL RLS.
          </p>
        </motion.div>
      </main>
    </div>
  );
}
