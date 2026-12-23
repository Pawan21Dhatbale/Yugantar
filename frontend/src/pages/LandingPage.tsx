import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Compass,
  FileSearch,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { fetchEscoStats } from "../lib/api";
import type { EscoStats } from "../types/esco";
import CircularProgress from "../components/CircularProgress";

const DIFFERENTIATORS = [
  {
    icon: Compass,
    title: "Industry Intelligence",
    desc: "Grounded in official ESCO v1.2.1 occupation standards linking real jobs to essential and optional competencies.",
    accent: "text-[#15803D] bg-[#F5F5F4] border-[#D6D3D1]",
  },
  {
    icon: ShieldCheck,
    title: "Evidence-Based Verification",
    desc: "Separates claimed skills from evidence-backed and assessed proficiency. Resume mentions never auto-count as proof.",
    accent: "text-[#15803D] bg-[#F0FDF4] border-[#BBF7D0]",
  },
  {
    icon: Target,
    title: "Explainable Skill Gap Analysis",
    desc: "Transparent deterministic arithmetic: Matched Essential ÷ Total Essential × 100, with full URI normalization audit.",
    accent: "text-[#15803D] bg-[#F0FDF4] border-[#15803D]/25",
  },
  {
    icon: BookOpen,
    title: "Personalized Recommendations",
    desc: "Essential-first learning roadmaps with practical project suggestions and zero fabricated course URLs.",
    accent: "text-[#B45309] bg-[#FFFBEB] border-[#FBBF24]/25",
  },
];

const WORKFLOW_STEPS = [
  { step: "01", title: "Upload Skills & Evidence", desc: "PDF resume, CSV, plain text, GitHub repo link, or manual entry." },
  { step: "02", title: "Normalize & Validate", desc: "Map student phrasing to canonical ESCO URIs with false-positive guards." },
  { step: "03", title: "Analyze Exact Gaps", desc: "Compare against essential vs optional requirements for any target role." },
  { step: "04", title: "Follow Priority Roadmap", desc: "Close essential gaps first and submit proof for faculty verification." },
];

export default function LandingPage() {
  const [stats, setStats] = useState<EscoStats | null>(null);

  useEffect(() => {
    fetchEscoStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#1C1917]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5E4] bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 md:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#15803D] text-white">
              <Sparkles size={19} strokeWidth={2.4} />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight text-[#1C1917]">DnyanSetu AI</p>
              <p className="text-[10px] font-medium uppercase tracking-widest text-[#57534E]">
                Career Intelligence
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-[#57534E] md:flex">
            <a href="#features" className="transition hover:text-[#1C1917]">
              Capabilities
            </a>
            <a href="#workflow" className="transition hover:text-[#1C1917]">
              How It Works
            </a>
            <a href="#intelligence" className="transition hover:text-[#1C1917]">
              Industry Data
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link to="/login/faculty" className="ds-btn-secondary hidden px-3.5 py-2 text-xs sm:inline-flex">
              <Building2 size={14} /> Faculty Console
            </Link>
            <Link to="/login/student" className="ds-btn-primary px-3.5 py-2 text-xs">
              Student Portal <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E7E5E4]">
        <div className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full hidden" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[1.15fr_0.85fr]">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="space-y-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#15803D]/30 bg-[#F0FDF4] px-3 py-1 text-xs font-semibold text-[#15803D]">
              <Layers size={13} /> Evidence-Driven Employability Intelligence
            </span>

            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[#1C1917] sm:text-5xl">
              Bridge the Gap Between Your Skills and{" "}
              <span className="text-[#15803D]">
                Industry Demands.
              </span>
            </h1>

            <p className="max-w-xl text-base leading-7 text-[#57534E]">
              Understand industry expectations, validate your capabilities, discover skill gaps, and
              build a personalized roadmap towards engineering employability.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/login/student" className="ds-btn-primary px-5 py-3 text-sm">
                <GraduationCap size={18} /> Launch Student Portal
              </Link>
              <Link to="/login/faculty" className="ds-btn-secondary px-5 py-3 text-sm">
                <Building2 size={18} /> HOD &amp; Faculty Console
              </Link>
            </div>

            {stats ? (
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-3 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#15803D]" />
                  <strong className="text-[#1C1917]">{stats.unique_occupations.toLocaleString()}</strong>{" "}
                  real ESCO occupations
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#15803D]" />
                  <strong className="text-[#1C1917]">{stats.unique_skills.toLocaleString()}</strong>{" "}
                  canonical skills
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#15803D]" />
                  <strong className="text-[#1C1917]">{stats.unique_relations.toLocaleString()}</strong>{" "}
                  verified links
                </span>
              </div>
            ) : (
              <p className="pt-2 text-xs text-[#78716C]">
                Powered by official ESCO v1.2.1 classification data, Supabase PostgreSQL, and FastAPI.
              </p>
            )}
          </motion.div>

          {/* Right Intelligence Preview Card */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="ds-card p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#E7E5E4] pb-3.5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                  Formula Preview
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                  Deterministic Skill Gap Engine
                </p>
              </div>
              <span className="rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-2.5 py-0.5 text-[10px] font-medium text-[#57534E]">
                Transparent Math
              </span>
            </div>

            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <CircularProgress value={null} label="A ÷ B" sublabel="Match %" color="#D97706" size={118} />
              <div className="flex-1 space-y-2.5 text-xs">
                <div className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3">
                  <p className="font-semibold text-[#1C1917]">A · Matched Essential Skills</p>
                  <p className="mt-0.5 text-[#57534E]">
                    Student skills validated against target occupation URIs.
                  </p>
                </div>
                <div className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3">
                  <p className="font-semibold text-[#1C1917]">B · Total Essential Skills</p>
                  <p className="mt-0.5 text-[#57534E]">
                    Optional skills are tracked separately — never inflated.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2 text-[#15803D]">
                ✓ Zero fake student scores
              </div>
              <div className="rounded-xl border border-[#15803D]/25 bg-[#F0FDF4] px-3 py-2 text-[#15803D]">
                ✓ Proficiency ≠ Confidence
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Core Differentiators */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            Platform Differentiators
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Built for verifiable employability intelligence
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {DIFFERENTIATORS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <motion.article
                key={item.title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06 }}
                className="ds-card-hover p-5"
              >
                <div className={`mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border ${item.accent}`}>
                  <Icon size={20} />
                </div>
                <h3 className="text-sm font-semibold text-[#1C1917]">{item.title}</h3>
                <p className="mt-2 text-xs leading-5 text-[#57534E]">{item.desc}</p>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="workflow" className="border-y border-[#E7E5E4] bg-[#F4F2EE]">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
                How It Works
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1917]">
                From raw resume to verified career readiness
              </h2>
            </div>
            <Link to="/login/student" className="text-xs font-semibold text-[#15803D] hover:underline">
              Try the Student Workspace →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.step} className="ds-card p-5">
                <span className="font-mono text-xs font-bold text-[#15803D]">{w.step}</span>
                <h3 className="mt-2 text-sm font-semibold text-[#1C1917]">{w.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[#57534E]">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Industry Intelligence Callout */}
      <section id="intelligence" className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="ds-card flex flex-wrap items-center justify-between gap-6 p-7 md:p-9">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#15803D]">
              <FileSearch size={15} /> Real Institutional &amp; ESCO Data
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1C1917]">
              One platform for Students, Faculty &amp; HODs
            </h2>
            <p className="text-sm leading-6 text-[#57534E]">
              Strict role separation via Supabase Auth &amp; Row Level Security. Students track
              personal readiness and evidence; Faculty &amp; HODs analyze cohort gaps and verify
              submissions.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/login/student" className="ds-btn-primary px-5 py-2.5 text-xs">
              Student Login <ArrowRight size={14} />
            </Link>
            <Link to="/login/faculty" className="ds-btn-secondary px-5 py-2.5 text-xs">
              HOD &amp; Faculty Login
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E7E5E4] bg-[#FAF9F6]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-[#78716C] md:px-8">
          <p>
            <strong className="text-[#57534E]">DnyanSetu AI</strong> · Engineering Employability &amp;
            Skill Gap Intelligence Platform
          </p>
          <p>Team Yugantar · React + FastAPI + Supabase + ESCO v1.2.1</p>
        </div>
      </footer>
    </div>
  );
}
