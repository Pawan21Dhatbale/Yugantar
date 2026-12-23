import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactECharts from "echarts-for-react";
import { ArrowRight, BriefcaseBusiness, Compass, LoaderCircle, Search, Sparkles } from "lucide-react";
import EmptyDataState from "../../components/EmptyDataState";
import PageShell from "../../components/PageShell";
import StatCard from "../../components/StatCard";
import { fetchEscoStats, searchEscoOccupations, searchEscoSkills } from "../../lib/api";
import type { EscoOccupationSummary, EscoSkillSummary, EscoStats } from "../../types/esco";

export default function StudentRolesPage() {
  const [stats, setStats] = useState<EscoStats | null>(null);
  const [query, setQuery] = useState("software");
  const [occupations, setOccupations] = useState<EscoOccupationSummary[]>([]);
  const [digitalSkills, setDigitalSkills] = useState<EscoSkillSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetchEscoStats().catch(() => null),
      searchEscoSkills("", 18, true).catch(() => []),
    ]).then(([st, ds]) => {
      setStats(st);
      setDigitalSkills(ds);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      searchEscoOccupations(query, 10)
        .then(setOccupations)
        .catch(() => setOccupations([]));
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  const roleChartOption =
    occupations.length > 0
      ? {
          backgroundColor: "transparent",
          tooltip: {
            trigger: "axis",
            backgroundColor: "#FFFFFF",
            borderColor: "#E7E5E4",
            textStyle: { color: "#1C1917", fontSize: 12 },
          },
          legend: { bottom: 0, textStyle: { color: "#57534E", fontSize: 11 } },
          grid: { left: 16, right: 20, top: 16, bottom: 48, containLabel: true },
          xAxis: {
            type: "category",
            data: occupations.slice(0, 8).map((o) =>
              o.preferred_label.length > 18 ? `${o.preferred_label.slice(0, 18)}…` : o.preferred_label
            ),
            axisLabel: { color: "#57534E", rotate: 18, fontSize: 10 },
            axisLine: { lineStyle: { color: "#E7E5E4" } },
          },
          yAxis: {
            type: "value",
            axisLabel: { color: "#57534E" },
            splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
          },
          series: [
            {
              name: "Essential skills",
              type: "bar",
              stack: "total",
              data: occupations.slice(0, 8).map((o) => o.essential_count),
              itemStyle: { color: "#15803D" },
            },
            {
              name: "Optional skills",
              type: "bar",
              stack: "total",
              data: occupations.slice(0, 8).map((o) => o.optional_count),
              itemStyle: { color: "#D97706", borderRadius: [6, 6, 0, 0] },
            },
          ],
        }
      : null;

  return (
    <PageShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#15803D]">
            Official ESCO v1.2.1 Classification
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            Industry Intelligence
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Explore real occupation skill requirements and digital competencies — zero fabricated trend numbers.
          </p>
        </div>

        <Link to="/student/esco" className="ds-btn-primary px-4 py-2 text-xs">
          <Sparkles size={14} /> Compare My Skills <ArrowRight size={13} />
        </Link>
      </div>

      {/* Live Dataset KPIs */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="ESCO Occupations"
          value={stats ? stats.unique_occupations.toLocaleString() : "—"}
          detail="Official unique occupation URIs"
          icon={<BriefcaseBusiness size={18} />}
          accent="blue"
        />
        <StatCard
          label="Canonical Skills"
          value={stats ? stats.unique_skills.toLocaleString() : "—"}
          detail="Deduplicated skills & knowledge"
          icon={<Compass size={18} />}
          accent="cyan"
        />
        <StatCard
          label="Digital Skills"
          value={stats ? stats.digital_skills_count.toLocaleString() : "—"}
          detail="From digitalSkillsCollection"
          icon={<Sparkles size={18} />}
          accent="emerald"
        />
        <StatCard
          label="Skill Relations"
          value={stats ? stats.unique_relations.toLocaleString() : "—"}
          detail={stats ? `${stats.essential_relations.toLocaleString()} essential links` : "Loading…"}
          icon={<BriefcaseBusiness size={18} />}
          accent="amber"
        />
      </section>

      {/* Role Distribution Chart */}
      <section className="ds-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#1C1917]">Role-wise Skill Distribution (Essential vs Optional)</h2>
            <p className="text-xs text-[#57534E]">Real counts from ESCO occupationSkillRelations</p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter roles (e.g. data, web, cyber)…"
              className="ds-input py-2 pl-9 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-10 text-sm text-[#57534E]">
            <LoaderCircle size={16} className="animate-spin text-[#15803D]" /> Loading ESCO intelligence…
          </div>
        ) : roleChartOption ? (
          <ReactECharts option={roleChartOption} style={{ height: 300 }} />
        ) : (
          <EmptyDataState
            icon={<Compass size={20} />}
            title="No matching ESCO roles"
            description="Try a broader keyword like 'software', 'data', 'network', or 'engineer'."
          />
        )}
      </section>

      {/* Occupation Cards */}
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {occupations.map((occ) => (
          <article key={occ.uri} className="ds-card-hover flex flex-col justify-between p-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-mono text-[#15803D]">ISCO {occ.code || occ.isco_group}</span>
                <span className="text-[#57534E]">
                  {occ.essential_count} ess · {occ.optional_count} opt
                </span>
              </div>
              <h3 className="text-sm font-semibold capitalize text-[#1C1917]">{occ.preferred_label}</h3>
              <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-[#57534E]">
                {occ.description || "Official ESCO occupation classification."}
              </p>
            </div>
            <Link
              to="/student/esco"
              className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#15803D]"
            >
              Analyze my gap for this role <ArrowRight size={12} />
            </Link>
          </article>
        ))}
      </section>

      {/* Digital Skills Sample */}
      <section className="ds-card p-5">
        <h2 className="text-sm font-semibold text-[#1C1917]">Featured ESCO Digital Competencies</h2>
        <p className="mb-3 text-xs text-[#57534E]">Real entries from ESCO digitalSkillsCollection_en.csv</p>
        <div className="flex flex-wrap gap-2">
          {digitalSkills.map((s) => (
            <span
              key={s.uri}
              className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1.5 text-xs font-medium text-[#44403C]"
            >
              {s.preferred_label}
            </span>
          ))}
        </div>
      </section>
    </PageShell>
  );
}
