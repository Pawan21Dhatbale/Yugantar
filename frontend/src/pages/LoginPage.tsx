import { GraduationCap, School, UserRound } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAppContext } from "../lib/AppContext";

export default function LoginPage() {
  const { loginUser } = useAppContext();
  const navigate = useNavigate();

  const [role, setRole] = useState<"student" | "faculty">("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await loginUser(name.trim(), email.trim(), role);
      navigate(role === "faculty" ? "/faculty" : "/");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-600 text-white">
            <GraduationCap size={26} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">DnyanSetu</h1>
            <p className="text-sm text-slate-500">Find the skills you need for your target job</p>
          </div>
        </div>

        <p className="mt-6 text-sm font-medium text-slate-700">Choose how you want to sign in:</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole("student")}
            className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
              role === "student" ? "border-indigo-600 bg-indigo-50/70" : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <UserRound size={20} className={role === "student" ? "text-indigo-700" : "text-slate-500"} />
            <span className="mt-2 font-bold text-slate-900">Student</span>
            <span className="mt-0.5 text-xs text-slate-500">Add skills, check gaps & take quizzes</span>
          </button>

          <button
            type="button"
            onClick={() => setRole("faculty")}
            className={`flex flex-col items-start rounded-2xl border p-4 text-left transition ${
              role === "faculty" ? "border-indigo-600 bg-indigo-50/70" : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <School size={20} className={role === "faculty" ? "text-indigo-700" : "text-slate-500"} />
            <span className="mt-2 font-bold text-slate-900">Teacher (Faculty)</span>
            <span className="mt-0.5 text-xs text-slate-500">See student progress & syllabus gaps</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={role === "student" ? "Example: Om Patil" : "Example: Prof. Kulkarni"}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email (optional)</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@college.edu"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Signing in…" : role === "student" ? "Enter as Student →" : "Enter as Teacher →"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          No fake data is pre-loaded. You enter your own skills and subjects.
        </p>
      </div>
    </div>
  );
}
