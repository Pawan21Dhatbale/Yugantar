import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, BriefcaseBusiness, Calendar, FileText, GraduationCap, Mail, ShieldCheck } from "lucide-react";
import PageShell from "../../components/PageShell";
import StatusBadge from "../../components/StatusBadge";
import EmptyDataState from "../../components/EmptyDataState";
import { useAuth } from "../../context/AuthContext";
import { fetchStudentDashboard } from "../../lib/api";
import type { StudentDashboardResponse } from "../../types/app";

export default function StudentProfilePage() {
  const { profile, session } = useAuth();
  const [data, setData] = useState<StudentDashboardResponse | null>(null);

  useEffect(() => {
    if (!session?.access_token) return;
    fetchStudentDashboard(session.access_token)
      .then(setData)
      .catch(() => setData(null));
  }, [session?.access_token]);

  const evidence = data?.recent_evidence ?? [];
  const projects = evidence.filter((e) => e.source_type === "project" || e.source_type === "github");
  const certs = evidence.filter((e) => e.source_type === "certificate");
  const resumes = evidence.filter((e) => e.source_type === "resume");

  return (
    <PageShell>
      {/* Profile Hero */}
      <section className="ds-card flex flex-wrap items-center justify-between gap-5 p-6">
        <div className="flex items-center gap-4">
          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-[#15803D] text-xl font-bold text-white">
            {(profile?.full_name || profile?.email || "S").slice(0, 2).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1C1917]">
              {profile?.full_name || "Student Profile"}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
              <span className="inline-flex items-center gap-1">
                <Mail size={13} /> {profile?.email || "—"}
              </span>
              <span className="inline-flex items-center gap-1">
                <GraduationCap size={13} /> {profile?.department_name || "Department not set"}
              </span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {profile?.roll_number ? (
            <span className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-[#44403C]">
              Roll No: <strong className="text-[#1C1917]">{profile.roll_number}</strong>
            </span>
          ) : null}
          {profile?.graduation_year ? (
            <span className="inline-flex items-center gap-1 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-[#44403C]">
              <Calendar size={12} /> Batch <strong className="text-[#1C1917]">{profile.graduation_year}</strong>
            </span>
          ) : null}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="ds-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
              <BriefcaseBusiness size={16} className="text-[#15803D]" /> Projects &amp; GitHub ({projects.length})
            </h2>
            <Link to="/student/skills" className="text-xs text-[#15803D] hover:underline">
              + Add
            </Link>
          </div>
          {projects.length > 0 ? (
            <ul className="space-y-2.5">
              {projects.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">{p.title}</p>
                    <p className="truncate text-[11px] text-[#57534E]">{p.source_reference || p.source_type}</p>
                  </div>
                  <StatusBadge status={p.verification_status} showIcon={false} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyDataState
              icon={<BriefcaseBusiness size={18} />}
              title="No projects added yet"
              description="Submit projects or GitHub repos under Skill Verification."
            />
          )}
        </section>

        <section className="ds-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
              <Award size={16} className="text-[#15803D]" /> Certifications ({certs.length})
            </h2>
            <Link to="/student/skills" className="text-xs text-[#15803D] hover:underline">
              + Add
            </Link>
          </div>
          {certs.length > 0 ? (
            <ul className="space-y-2.5">
              {certs.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#1C1917]">{c.title}</p>
                    <p className="truncate text-[11px] text-[#57534E]">{c.source_reference || "Certificate"}</p>
                  </div>
                  <StatusBadge status={c.verification_status} showIcon={false} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyDataState
              icon={<Award size={18} />}
              title="No certifications added yet"
              description="Add certificates as evidence — they remain unverified until reviewed."
            />
          )}
        </section>

        <section className="ds-card p-5">
          <h2 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <FileText size={16} className="text-[#15803D]" /> Resume Submissions ({resumes.length})
          </h2>
          {resumes.length > 0 ? (
            <ul className="space-y-2">
              {resumes.map((r) => (
                <li key={r.id} className="flex items-center justify-between rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-3 text-xs">
                  <span className="truncate font-medium text-[#1C1917]">{r.title}</span>
                  <StatusBadge status={r.verification_status} showIcon={false} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyDataState
              icon={<FileText size={18} />}
              title="No resumes saved to profile"
              description="Upload a PDF resume in Skill Gap Analysis to extract ESCO skills instantly."
              action={
                <Link to="/student/esco" className="ds-btn-primary px-3 py-1.5 text-xs">
                  Upload Resume PDF
                </Link>
              }
            />
          )}
        </section>

        <section className="ds-card p-5">
          <h2 className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <ShieldCheck size={16} className="text-[#15803D]" /> Mapped Skills ({data?.skill_items.length ?? 0})
          </h2>
          {data?.skill_items && data.skill_items.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {data.skill_items.map((sk) => (
                <span
                  key={sk.skill_id}
                  className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-xs text-[#44403C]"
                >
                  <strong className="text-[#1C1917]">{sk.skill_name}</strong> · L{sk.proficiency_level.toFixed(1)}
                </span>
              ))}
            </div>
          ) : (
            <EmptyDataState
              icon={<ShieldCheck size={18} />}
              title="No mapped skills yet"
              description="Skills appear here once assessed or imported into Supabase."
            />
          )}
        </section>
      </div>
    </PageShell>
  );
}
