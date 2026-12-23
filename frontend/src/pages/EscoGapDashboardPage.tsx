import { useCallback, useEffect, useState } from "react";
import ReactECharts from "echarts-for-react";
import {
  AlertCircle,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Link2,
  LoaderCircle,
  Plus,
  Search,
  Sparkles,
  Target,
  Trash2,
  Upload,
} from "lucide-react";
import StatCard from "../components/StatCard";
import EmptyDataState from "../components/EmptyDataState";
import PageShell from "../components/PageShell";
import CircularProgress from "../components/CircularProgress";
import AnimatedNumber from "../components/AnimatedNumber";
import AiAnalysisLoader from "../components/AiAnalysisLoader";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import {
  extractSkillsFromCsv,
  extractSkillsFromPdf,
  extractSkillsFromProjectLink,
  extractSkillsFromText,
  fetchEscoStats,
  fetchEscoStudentSources,
  runEscoGapAnalysis,
  saveEscoRoleToSupabase,
  searchEscoOccupations,
  searchEscoSkills,
} from "../lib/api";
import type {
  EscoExtractionResponse,
  EscoGapAnalysisResponse,
  EscoOccupationSummary,
  EscoRequiredSkill,
  EscoSkillSummary,
  EscoStats,
  EscoStudentSkillInput,
} from "../types/esco";

const QUICK_OCCUPATION_TERMS = [
  "software developer",
  "data analyst",
  "data scientist",
  "web developer",
  "artificial intelligence engineer",
  "database administrator",
  "cyber incident responder",
];

const CHART_TOOLTIP = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E7E5E4",
  textStyle: { color: "#1C1917", fontSize: 12 },
};

export default function EscoGapDashboardPage({ mode }: { mode: "student" | "faculty" }) {
  const { session, isFacultyRole } = useAuth();
  const accentHex = mode === "faculty" ? "#15803D" : "#15803D";
  const accentText = mode === "faculty" ? "text-[#15803D]" : "text-[#15803D]";
  const accentBtn = mode === "faculty" ? "ds-btn-emerald" : "ds-btn-primary";

  const [stats, setStats] = useState<EscoStats | null>(null);
  const [occQuery, setOccQuery] = useState("software developer");
  const [occupations, setOccupations] = useState<EscoOccupationSummary[]>([]);
  const [searchingOcc, setSearchingOcc] = useState(false);
  const [selectedOcc, setSelectedOcc] = useState<EscoOccupationSummary | null>(null);

  const [manualInput, setManualInput] = useState("");
  const [manualSource, setManualSource] = useState("manual");
  const [inputMode, setInputMode] = useState<"single" | "text" | "csv" | "pdf" | "link">("single");
  const [freeText, setFreeText] = useState("");
  const [projectUrl, setProjectUrl] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<EscoExtractionResponse | null>(null);
  const [skillSuggestions, setSkillSuggestions] = useState<EscoSkillSummary[]>([]);
  const [manualSkills, setManualSkills] = useState<EscoStudentSkillInput[]>([]);
  const [includeProfile, setIncludeProfile] = useState(mode === "student");
  const [profileSources, setProfileSources] = useState<Record<string, number>>({});

  const [analysis, setAnalysis] = useState<EscoGapAnalysisResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeSkillTab, setActiveSkillTab] = useState<
    "missing_essential" | "matched_essential" | "missing_optional" | "matched_optional"
  >("missing_essential");

  useEffect(() => {
    fetchEscoStats()
      .then(setStats)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load ESCO dataset statistics.");
      });
  }, []);

  useEffect(() => {
    if (mode !== "student" || !session?.access_token) return;
    fetchEscoStudentSources(session.access_token)
      .then((res) => setProfileSources(res.sources_count || {}))
      .catch(() => setProfileSources({}));
  }, [mode, session?.access_token]);

  const doOccupationSearch = useCallback(async (q: string) => {
    setSearchingOcc(true);
    try {
      const results = await searchEscoOccupations(q, 12);
      setOccupations(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to search ESCO occupations.");
    } finally {
      setSearchingOcc(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void doOccupationSearch(occQuery);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [doOccupationSearch, occQuery]);

  useEffect(() => {
    const q = manualInput.trim();
    if (q.length < 2) {
      setSkillSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      searchEscoSkills(q, 6)
        .then(setSkillSuggestions)
        .catch(() => setSkillSuggestions([]));
    }, 200);
    return () => window.clearTimeout(timer);
  }, [manualInput]);

  useEffect(() => {
    if (!analyzing) return;
    setAnalysisStep(0);
    const t1 = window.setTimeout(() => setAnalysisStep(1), 220);
    const t2 = window.setTimeout(() => setAnalysisStep(2), 480);
    const t3 = window.setTimeout(() => setAnalysisStep(3), 780);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [analyzing]);

  const runAnalysis = useCallback(
    async (occ: EscoOccupationSummary, extraManual: EscoStudentSkillInput[]) => {
      setAnalyzing(true);
      setError(null);
      setSyncNotice(null);
      try {
        const res = await runEscoGapAnalysis(
          occ.uri,
          extraManual,
          mode === "student" && includeProfile,
          session?.access_token
        );
        setAnalysis(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Skill gap analysis failed.");
      } finally {
        setAnalyzing(false);
      }
    },
    [includeProfile, mode, session?.access_token]
  );

  function addManualSkill(name: string, source = manualSource) {
    const trimmed = name.trim();
    if (!trimmed) return;
    if (manualSkills.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())) {
      setManualInput("");
      setSkillSuggestions([]);
      return;
    }
    const next = [...manualSkills, { name: trimmed, source }];
    setManualSkills(next);
    setManualInput("");
    setSkillSuggestions([]);
    if (selectedOcc) void runAnalysis(selectedOcc, next);
  }

  function removeManualSkill(name: string) {
    const next = manualSkills.filter((s) => s.name !== name);
    setManualSkills(next);
    if (selectedOcc) void runAnalysis(selectedOcc, next);
  }

  function mergeExtractedSkills(result: EscoExtractionResponse) {
    setExtractResult(result);
    if (!result.extracted_skills.length) return;
    const seen = new Set(manualSkills.map((s) => s.name.toLowerCase()));
    const added: EscoStudentSkillInput[] = [];
    for (const sk of result.extracted_skills) {
      const key = sk.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      added.push({ name: sk.name, source: sk.source });
    }
    if (!added.length) return;
    const next = [...manualSkills, ...added];
    setManualSkills(next);
    if (selectedOcc) void runAnalysis(selectedOcc, next);
  }

  async function handleExtractText() {
    if (!freeText.trim()) return;
    setExtracting(true);
    setError(null);
    setExtractResult(null);
    try {
      mergeExtractedSkills(await extractSkillsFromText(freeText.trim(), "text"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract skills from text.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleExtractFile(file: File | undefined, kind: "csv" | "pdf") {
    if (!file) return;
    setExtracting(true);
    setError(null);
    setExtractResult(null);
    try {
      const res = kind === "csv" ? await extractSkillsFromCsv(file) : await extractSkillsFromPdf(file);
      mergeExtractedSkills(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to process ${kind.toUpperCase()} file.`);
    } finally {
      setExtracting(false);
    }
  }

  async function handleExtractProjectLink() {
    if (!projectUrl.trim()) return;
    setExtracting(true);
    setError(null);
    setExtractResult(null);
    try {
      mergeExtractedSkills(await extractSkillsFromProjectLink(projectUrl.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze project link.");
    } finally {
      setExtracting(false);
    }
  }

  async function handleSelectOccupation(occ: EscoOccupationSummary) {
    setSelectedOcc(occ);
    await runAnalysis(occ, manualSkills);
  }

  async function handleSyncToSupabase() {
    if (!selectedOcc || !session?.access_token) return;
    setSyncing(true);
    setError(null);
    setSyncNotice(null);
    try {
      const res = await saveEscoRoleToSupabase(session.access_token, selectedOcc.uri, true);
      setSyncNotice(
        `Synced "${res.title}" to Supabase: ${res.skills_synced} ESCO skills and ${res.requirements_synced} requirements saved.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync occupation to Supabase.");
    } finally {
      setSyncing(false);
    }
  }

  const metrics = analysis?.metrics;

  const doughnutOption = metrics
    ? {
        backgroundColor: "transparent",
        tooltip: { ...CHART_TOOLTIP, trigger: "item", formatter: "{b}: {c} ({d}%)" },
        legend: { bottom: 0, textStyle: { color: "#57534E", fontSize: 11 } },
        series: [
          {
            name: "Essential Skills Match",
            type: "pie",
            radius: ["56%", "78%"],
            label: { show: true, formatter: "{d}%", color: "#1C1917", fontSize: 12 },
            data: [
              { value: metrics.essential_completed, name: "Matched essential", itemStyle: { color: "#15803D" } },
              { value: metrics.essential_remaining, name: "Missing essential", itemStyle: { color: "#DC2626" } },
            ],
          },
        ],
      }
    : null;

  const barOption = metrics
    ? {
        backgroundColor: "transparent",
        tooltip: { ...CHART_TOOLTIP, trigger: "axis" },
        legend: { bottom: 0, textStyle: { color: "#57534E", fontSize: 11 } },
        grid: { left: 16, right: 20, top: 18, bottom: 42, containLabel: true },
        xAxis: {
          type: "category",
          data: ["Essential Skills", "Optional Skills"],
          axisLabel: { color: "#44403C" },
          axisLine: { lineStyle: { color: "#E7E5E4" } },
        },
        yAxis: {
          type: "value",
          minInterval: 1,
          axisLabel: { color: "#57534E" },
          splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
        },
        series: [
          {
            name: "Matched",
            type: "bar",
            data: [metrics.essential_completed, metrics.optional_completed],
            barWidth: 30,
            itemStyle: { color: "#15803D", borderRadius: [6, 6, 0, 0] },
          },
          {
            name: "Missing",
            type: "bar",
            data: [metrics.essential_remaining, metrics.optional_remaining],
            barWidth: 30,
            itemStyle: { color: "#DC2626", borderRadius: [6, 6, 0, 0] },
          },
        ],
      }
    : null;

  const essentialPct =
    metrics && metrics.essential_total > 0
      ? Math.round((metrics.essential_completed / metrics.essential_total) * 100)
      : 0;
  const optionalPct =
    metrics && metrics.optional_total > 0
      ? Math.round((metrics.optional_completed / metrics.optional_total) * 100)
      : 0;

  const progressOption = metrics
    ? {
        backgroundColor: "transparent",
        tooltip: { ...CHART_TOOLTIP, trigger: "axis", formatter: "{b}: {c}%" },
        grid: { left: 16, right: 34, top: 16, bottom: 26, containLabel: true },
        xAxis: {
          type: "value",
          max: 100,
          axisLabel: { formatter: "{value}%", color: "#57534E" },
          splitLine: { lineStyle: { color: "#E7E5E4", type: "dashed" } },
        },
        yAxis: {
          type: "category",
          data: ["Optional", "Essential"],
          axisLabel: { color: "#44403C" },
          axisLine: { lineStyle: { color: "#E7E5E4" } },
        },
        series: [
          {
            type: "bar",
            barWidth: 22,
            data: [
              { value: optionalPct, itemStyle: { color: "#D97706", borderRadius: [0, 8, 8, 0] } },
              { value: essentialPct, itemStyle: { color: accentHex, borderRadius: [0, 8, 8, 0] } },
            ],
            label: { show: true, position: "right", formatter: "{c}%", color: "#1C1917" },
          },
        ],
      }
    : null;

  const gaugeOption = metrics
    ? {
        backgroundColor: "transparent",
        series: [
          {
            type: "gauge",
            startAngle: 200,
            endAngle: -20,
            min: 0,
            max: 100,
            progress: { show: true, width: 14, itemStyle: { color: accentHex } },
            axisLine: { lineStyle: { width: 14, color: [[1, "#E7E5E4"]] } },
            axisTick: { show: false },
            splitLine: { show: false },
            axisLabel: { show: false },
            pointer: { show: false },
            detail: {
              valueAnimation: true,
              fontSize: 30,
              fontWeight: 700,
              offsetCenter: [0, "0%"],
              formatter: "{value}%",
              color: "#1C1917",
            },
            title: { offsetCenter: [0, "34%"], fontSize: 12, color: "#57534E" },
            data: [{ value: metrics.skill_match_percentage, name: metrics.readiness_tier }],
          },
        ],
      }
    : null;

  const tabSkills: EscoRequiredSkill[] = analysis ? analysis[activeSkillTab] : [];
  const totalProfileSources = Object.values(profileSources).reduce((a, b) => a + b, 0);

  return (
    <PageShell>
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={`mb-1 text-xs font-semibold uppercase tracking-widest ${accentText}`}>
            DnyanSetu AI · Official ESCO v1.2.1 Knowledge Base
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1C1917] sm:text-3xl">
            {mode === "faculty" ? "ESCO Occupation & Skill Explorer" : "Explainable Skill Gap Analysis"}
          </h1>
          <p className="mt-1.5 max-w-3xl text-sm text-[#57534E]">
            Normalize student skills from resumes, CSVs, text, or GitHub repositories and compare
            them against official URI-linked occupation requirements.
          </p>
        </div>

        {stats ? (
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1 text-[#44403C]">
              <strong className="text-[#1C1917]">{stats.unique_occupations.toLocaleString()}</strong> occupations
            </span>
            <span className="rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1 text-[#44403C]">
              <strong className="text-[#1C1917]">{stats.unique_skills.toLocaleString()}</strong> skills
            </span>
            <span className="rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-1 text-[#44403C]">
              <strong className="text-[#1C1917]">{stats.unique_relations.toLocaleString()}</strong> links
            </span>
          </div>
        ) : null}
      </section>

      {error ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-xs text-[#B91C1C]">
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {syncNotice ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs text-[#15803D]">
          <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      ) : null}

      {/* Setup Grid */}
      <div className="grid gap-6 xl:grid-cols-[1.1fr_1fr]">
        {/* Step 1: Occupation Picker */}
        <section className="ds-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <BriefcaseBusiness size={17} className={accentText} />
            <h2 className="text-sm font-semibold text-[#1C1917]">1. Select Target ESCO Occupation</h2>
          </div>

          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={occQuery}
              onChange={(e) => setOccQuery(e.target.value)}
              placeholder="Search occupations (e.g. software developer, data scientist)…"
              className="ds-input pl-9"
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUICK_OCCUPATION_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setOccQuery(term)}
                className="rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-2.5 py-1 text-[11px] font-medium text-[#57534E] transition hover:border-[#15803D]/50 hover:text-[#1C1917]"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="mt-4 max-h-64 space-y-2 overflow-y-auto pr-1">
            {searchingOcc ? (
              <div className="flex items-center gap-2 py-4 text-xs text-[#57534E]">
                <LoaderCircle size={14} className="animate-spin text-[#15803D]" /> Searching 3,039 occupations…
              </div>
            ) : occupations.length > 0 ? (
              occupations.map((occ) => {
                const isSelected = selectedOcc?.uri === occ.uri;
                return (
                  <button
                    key={occ.uri}
                    type="button"
                    onClick={() => void handleSelectOccupation(occ)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? mode === "faculty"
                          ? "border-[#15803D] bg-[#F0FDF4]"
                          : "border-[#15803D] bg-[#F0FDF4]"
                        : "border-[#E7E5E4] bg-[#F4F2EE] hover:border-[#15803D]/40 hover:bg-[#F5F5F4]"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold capitalize text-[#1C1917]">
                        {occ.preferred_label}
                      </span>
                      <span className="text-[11px] text-[#57534E]">
                        {occ.essential_count} ess · {occ.optional_count} opt
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#57534E]">
                      {occ.description || `ISCO Group ${occ.isco_group}`}
                    </p>
                  </button>
                );
              })
            ) : (
              <p className="py-4 text-xs text-[#57534E]">
                No matching occupations found. Try "software", "data", "web", or "cyber".
              </p>
            )}
          </div>
        </section>

        {/* Step 2: 5-Tab Student Skill Input */}
        <section className="ds-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles size={17} className={accentText} />
            <h2 className="text-sm font-semibold text-[#1C1917]">
              {mode === "faculty" ? "2. Test Skill Input Against Role" : "2. Your Skills Input"}
            </h2>
          </div>

          {mode === "student" ? (
            <label className="mb-3 flex cursor-pointer items-center justify-between rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3 py-2.5 text-xs">
              <span>
                <span className="font-semibold text-[#1C1917]">Include Supabase skills</span>{" "}
                <span className="text-[#57534E]">({totalProfileSources} profile/evidence records)</span>
              </span>
              <input
                type="checkbox"
                checked={includeProfile}
                onChange={(e) => setIncludeProfile(e.target.checked)}
                className="h-4 w-4 accent-[#15803D]"
              />
            </label>
          ) : null}

          <div className="mb-3 flex flex-wrap gap-1.5">
            {[
              { id: "single", label: "Single", icon: Plus },
              { id: "text", label: "Text", icon: FileText },
              { id: "csv", label: "CSV", icon: FileSpreadsheet },
              { id: "pdf", label: "PDF", icon: Upload },
              { id: "link", label: "Project Link", icon: Link2 },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setInputMode(id as typeof inputMode);
                  setExtractResult(null);
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  inputMode === id
                    ? "border-[#15803D] bg-[#F0FDF4] text-[#1C1917]"
                    : "border-[#E7E5E4] bg-[#F4F2EE] text-[#57534E] hover:text-[#1C1917]"
                }`}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>

          {inputMode === "single" ? (
            <>
              <div className="grid grid-cols-[1fr_130px] gap-2">
                <div className="relative">
                  <input
                    type="text"
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addManualSkill(manualInput);
                      }
                    }}
                    placeholder="e.g. Python Programming, SQL, DBMS…"
                    className="ds-input"
                  />
                  {skillSuggestions.length > 0 ? (
                    <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-48 overflow-y-auto rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] shadow-xl">
                      {skillSuggestions.map((sk) => (
                        <button
                          key={sk.uri}
                          type="button"
                          onClick={() => addManualSkill(sk.preferred_label)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-[#F5F5F4]"
                        >
                          <span className="font-medium text-[#1C1917]">{sk.preferred_label}</span>
                          <span className="text-[10px] text-[#57534E]">
                            {sk.is_digital ? "digital · " : ""}
                            {sk.skill_type}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                <select
                  value={manualSource}
                  onChange={(e) => setManualSource(e.target.value)}
                  className="ds-input text-xs"
                >
                  <option value="manual">Manual</option>
                  <option value="resume">Resume</option>
                  <option value="assessment">Assessment</option>
                  <option value="academic_subject">Subject</option>
                  <option value="project">Project</option>
                  <option value="certificate">Certification</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() => addManualSkill(manualInput)}
                className={`${accentBtn} mt-2.5 px-3.5 py-2 text-xs`}
              >
                <Plus size={14} /> Add Skill
              </button>
            </>
          ) : null}

          {inputMode === "text" ? (
            <div className="space-y-2.5">
              <textarea
                rows={4}
                value={freeText}
                onChange={(e) => setFreeText(e.target.value)}
                placeholder="Paste your skills, resume summary, or coursework…"
                className="ds-input"
              />
              <button
                type="button"
                disabled={extracting || !freeText.trim()}
                onClick={() => void handleExtractText()}
                className={`${accentBtn} px-3.5 py-2 text-xs`}
              >
                {extracting ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
                Extract ESCO Skills from Text
              </button>
            </div>
          ) : null}

          {inputMode === "csv" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#E7E5E4] bg-[#F4F2EE] px-4 py-6 text-center transition hover:border-[#15803D] hover:bg-[#FAF9F6]">
              <FileSpreadsheet size={24} className={`mb-2 ${accentText}`} />
              <span className="text-xs font-semibold text-[#1C1917]">
                {extracting ? "Processing CSV…" : "Click to upload .csv file (max 2 MB)"}
              </span>
              <span className="mt-1 text-[11px] text-[#57534E]">
                Auto-detects <code>skill</code>, <code>skills</code>, or <code>name</code> columns or plain lists.
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                disabled={extracting}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void handleExtractFile(f, "csv");
                }}
              />
            </label>
          ) : null}

          {inputMode === "pdf" ? (
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#E7E5E4] bg-[#F4F2EE] px-4 py-6 text-center transition hover:border-[#15803D] hover:bg-[#FAF9F6]">
              <Upload size={24} className={`mb-2 ${accentText}`} />
              <span className="text-xs font-semibold text-[#1C1917]">
                {extracting ? "Reading PDF with PyMuPDF…" : "Click to upload resume/certificate .pdf (max 5 MB)"}
              </span>
              <span className="mt-1 text-[11px] text-[#57534E]">
                Extracts selectable text via PyMuPDF / pdfplumber and validates against ESCO.
              </span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                disabled={extracting}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  void handleExtractFile(f, "pdf");
                }}
              />
            </label>
          ) : null}

          {inputMode === "link" ? (
            <div className="space-y-2.5">
              <input
                type="url"
                value={projectUrl}
                onChange={(e) => setProjectUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleExtractProjectLink();
                  }
                }}
                placeholder="https://github.com/username/repository"
                className="ds-input"
              />
              <p className="text-[11px] text-[#57534E]">
                Reads public GitHub repository languages, topics, description &amp; README via GitHub REST API.
              </p>
              <button
                type="button"
                disabled={extracting || !projectUrl.trim()}
                onClick={() => void handleExtractProjectLink()}
                className={`${accentBtn} px-3.5 py-2 text-xs`}
              >
                {extracting ? <LoaderCircle size={14} className="animate-spin" /> : <Link2 size={14} />}
                Analyze Project Link
              </button>
            </div>
          ) : null}

          {extractResult ? (
            <div className="mt-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#15803D]">
              <p className="font-semibold">{extractResult.message}</p>
              {extractResult.repo_metadata ? (
                <p className="mt-1 text-[11px] text-[#166534]">
                  Repo: <strong>{extractResult.repo_metadata.full_name}</strong>
                  {extractResult.repo_metadata.languages.length
                    ? ` · Languages: ${extractResult.repo_metadata.languages.join(", ")}`
                    : ""}
                </p>
              ) : null}
              {extractResult.unmatched_terms.length > 0 ? (
                <p className="mt-1 text-[11px] text-[#B45309]">
                  Skipped unmatched terms: {extractResult.unmatched_terms.slice(0, 8).join(", ")}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4">
            <p className="mb-2 text-xs font-medium text-[#57534E]">
              Added skills ({manualSkills.length})
            </p>
            {manualSkills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {manualSkills.map((sk) => (
                  <span
                    key={sk.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E5E4] bg-[#F4F2EE] px-2.5 py-1 text-xs font-medium text-[#1C1917]"
                  >
                    {sk.name}
                    <span className="text-[10px] text-[#57534E]">({sk.source})</span>
                    <button
                      type="button"
                      onClick={() => removeManualSkill(sk.name)}
                      className="text-[#78716C] transition hover:text-[#B91C1C]"
                      title="Remove skill"
                    >
                      <Trash2 size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#78716C]">
                Add skills above using Single, Text, CSV, PDF resume, or GitHub link.
              </p>
            )}
          </div>

          {selectedOcc ? (
            <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E7E5E4] pt-4">
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void runAnalysis(selectedOcc, manualSkills)}
                className={`${accentBtn} px-4 py-2 text-xs`}
              >
                {analyzing ? <LoaderCircle size={14} className="animate-spin" /> : <Target size={14} />}
                Re-run Analysis
              </button>

              {isFacultyRole && session?.access_token ? (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={() => void handleSyncToSupabase()}
                  className="ds-btn-secondary border-[#15803D]/40 px-4 py-2 text-xs text-[#15803D]"
                >
                  {syncing ? <LoaderCircle size={14} className="animate-spin" /> : <Database size={14} />}
                  Sync Occupation to Supabase
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>

      {/* Results Area */}
      {!selectedOcc ? (
        <EmptyDataState
          icon={<BriefcaseBusiness size={22} />}
          title="Select an official ESCO occupation above"
          description="Pick any role from the 3,039 official ESCO occupations to run transparent gap scoring and build a prioritized learning roadmap."
        />
      ) : analyzing ? (
        <AiAnalysisLoader title={`Analyzing alignment for ${selectedOcc.preferred_label}…`} activeStep={analysisStep} />
      ) : analysis && metrics ? (
        <>
          {/* Selected Occupation Banner */}
          <section className="ds-card flex flex-wrap items-center justify-between gap-6 p-6">
            <div className="max-w-3xl flex-1">
              <p className={`text-[11px] font-semibold uppercase tracking-widest ${accentText}`}>
                ISCO {analysis.occupation.code || analysis.occupation.isco_group} · Official ESCO URI
              </p>
              <h2 className="mt-1 text-2xl font-bold capitalize text-[#1C1917]">
                {analysis.occupation.preferred_label}
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-[#57534E]">{analysis.occupation.description}</p>
              <p className="mt-3 inline-block rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] px-3.5 py-2 text-xs text-[#44403C]">
                <strong className="text-[#15803D]">Formula:</strong> {metrics.formula_explanation}
              </p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <CircularProgress
                value={metrics.skill_match_percentage}
                size={124}
                strokeWidth={11}
                color={accentHex}
                sublabel={metrics.readiness_tier}
              />
              <a
                href={analysis.occupation.uri}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-[#57534E] hover:text-[#15803D]"
              >
                Official ESCO URI <ExternalLink size={11} />
              </a>
            </div>
          </section>

          {/* KPI Row */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Skill Match"
              value={<AnimatedNumber value={metrics.skill_match_percentage} suffix="%" decimals={1} />}
              detail={metrics.readiness_tier}
              icon={<Target size={18} />}
              accent="blue"
            />
            <StatCard
              label="Essential Completed"
              value={`${metrics.essential_completed} / ${metrics.essential_total}`}
              detail={`${metrics.essential_remaining} essential remaining`}
              icon={<CheckCircle2 size={18} />}
              accent="emerald"
            />
            <StatCard
              label="Optional Completed"
              value={`${metrics.optional_completed} / ${metrics.optional_total}`}
              detail={`${metrics.optional_remaining} optional remaining`}
              icon={<Sparkles size={18} />}
              accent="cyan"
            />
            <StatCard
              label="Total Missing Skills"
              value={<AnimatedNumber value={metrics.total_missing} />}
              detail={`${metrics.student_skills_validated} student skills validated`}
              icon={<AlertCircle size={18} />}
              accent="rose"
            />
          </section>

          {/* 4 Dark-Theme ECharts */}
          <section className="grid gap-5 md:grid-cols-2">
            <div className="ds-card p-5">
              <h3 className="text-sm font-semibold text-[#1C1917]">Essential Skill Match (%)</h3>
              <p className="text-xs text-[#57534E]">Matched vs missing essential ESCO skills</p>
              {doughnutOption ? <ReactECharts option={doughnutOption} style={{ height: 265 }} /> : null}
            </div>
            <div className="ds-card p-5">
              <h3 className="text-sm font-semibold text-[#1C1917]">Matched vs Missing Skills</h3>
              <p className="text-xs text-[#57534E]">Essential and optional tracked separately</p>
              {barOption ? <ReactECharts option={barOption} style={{ height: 265 }} /> : null}
            </div>
            <div className="ds-card p-5">
              <h3 className="text-sm font-semibold text-[#1C1917]">Essential &amp; Optional Progress</h3>
              <p className="text-xs text-[#57534E]">Completion percentage per requirement tier</p>
              {progressOption ? <ReactECharts option={progressOption} style={{ height: 220 }} /> : null}
            </div>
            <div className="ds-card p-5">
              <h3 className="text-sm font-semibold text-[#1C1917]">Career Readiness Gauge</h3>
              <p className="text-xs text-[#57534E]">Essential-only suitability indicator</p>
              {gaugeOption ? <ReactECharts option={gaugeOption} style={{ height: 220 }} /> : null}
            </div>
          </section>

          {/* Normalization Audit Table */}
          {analysis.normalization_details.length > 0 ? (
            <section className="ds-card p-5">
              <h3 className="mb-1 text-sm font-semibold text-[#1C1917]">
                Skill Normalization Audit ({analysis.normalization_details.length})
              </h3>
              <p className="mb-3 text-xs text-[#57534E]">
                Every raw skill phrase mapped transparently to ESCO canonical URIs.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E7E5E4] text-[#57534E]">
                    <tr>
                      <th className="py-2.5 pr-3">Input Skill</th>
                      <th className="py-2.5 pr-3">Source</th>
                      <th className="py-2.5 pr-3">Matched ESCO Label</th>
                      <th className="py-2.5 pr-3">Method</th>
                      <th className="py-2.5 pr-3">Confidence</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7E5E4]">
                    {analysis.normalization_details.map((n, idx) => (
                      <tr key={`${n.raw_skill}-${idx}`} className="transition hover:bg-[#FAF9F6]">
                        <td className="py-2.5 pr-3 font-medium text-[#1C1917]">{n.raw_skill}</td>
                        <td className="py-2.5 pr-3 capitalize text-[#57534E]">{n.source}</td>
                        <td className="py-2.5 pr-3 text-[#44403C]">{n.preferred_label || "—"}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#57534E]">{n.match_method}</td>
                        <td className="py-2.5 pr-3 text-[#44403C]">{Math.round(n.confidence * 100)}%</td>
                        <td className="py-2.5">
                          <StatusBadge status={n.validated ? "verified" : "unverified"} showIcon={false} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}

          {/* Skill Comparison Tabs */}
          <section className="ds-card p-5">
            <div className="mb-4 flex flex-wrap gap-2">
              {[
                { key: "missing_essential", label: `Missing Essential (${metrics.essential_remaining})` },
                { key: "matched_essential", label: `Matched Essential (${metrics.essential_completed})` },
                { key: "missing_optional", label: `Missing Optional (${metrics.optional_remaining})` },
                { key: "matched_optional", label: `Matched Optional (${metrics.optional_completed})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveSkillTab(tab.key as typeof activeSkillTab)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    activeSkillTab === tab.key
                      ? "border-[#15803D] bg-[#F0FDF4] text-[#1C1917]"
                      : "border-[#E7E5E4] bg-[#F4F2EE] text-[#57534E] hover:text-[#1C1917]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {tabSkills.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-2">
                {tabSkills.map((sk) => (
                  <article key={sk.uri} className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-[#1C1917]">{sk.preferred_label}</h4>
                      <div className="flex gap-1.5">
                        {sk.is_digital ? (
                          <span className="rounded-full border border-[#D6D3D1] bg-[#F5F5F4] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]">
                            Digital
                          </span>
                        ) : null}
                        <span className="rounded-full border border-[#E7E5E4] bg-white px-2 py-0.5 text-[10px] text-[#57534E]">
                          {sk.skill_type}
                        </span>
                      </div>
                    </div>
                    {sk.description ? (
                      <p className="mt-1.5 text-xs leading-5 text-[#57534E]">{sk.description}</p>
                    ) : null}
                    {sk.matched_from ? (
                      <p className="mt-2 text-[11px] font-medium text-[#15803D]">
                        Matched from "{sk.matched_from}" ({sk.match_method})
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            ) : (
              <p className="py-4 text-xs text-[#57534E]">No skills in this category.</p>
            )}
          </section>

          {/* AI Recommendation & Roadmap Engine */}
          <section className="ds-card p-5">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="grid h-9 w-9 place-items-center rounded-xl border border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]">
                <BookOpen size={17} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#1C1917]">
                  Personalized Recommendations &amp; Roadmap ({analysis.roadmap.length} missing skills)
                </h3>
                <p className="text-xs text-[#57534E]">
                  Missing essential skills are strictly prioritized before optional skills.
                </p>
              </div>
            </div>

            {analysis.roadmap.length > 0 ? (
              <div className="space-y-3">
                {analysis.roadmap.slice(0, 20).map((item) => (
                  <article key={item.skill_uri} className="rounded-xl border border-[#E7E5E4] bg-[#F4F2EE] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ${
                            item.relation_type === "essential" ? "bg-[#DC2626]" : "bg-[#78716C]"
                          }`}
                        >
                          {item.step_order}
                        </span>
                        <h4 className="text-sm font-semibold text-[#1C1917]">{item.skill_name}</h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={item.relation_type} showIcon={false} />
                        <span className="rounded-full border border-[#E7E5E4] bg-white px-2 py-0.5 text-[10px] font-medium text-[#44403C]">
                          {item.learning_phase}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-xs leading-5 text-[#57534E]">{item.why_important}</p>
                    <p className="mt-2 rounded-lg border border-[#E7E5E4] bg-white px-3 py-2 text-xs text-[#44403C]">
                      <strong className="text-[#15803D]">Suggested project:</strong> {item.suggested_project}
                    </p>
                    {item.learning_resources.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-3">
                        {item.learning_resources.map((r) => (
                          <a
                            key={r.url}
                            href={r.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] hover:text-[#15803D]"
                          >
                            {r.title} <ExternalLink size={11} />
                          </a>
                        ))}
                      </div>
                    ) : item.resource_note ? (
                      <p className="mt-2 text-[11px] text-[#78716C]">{item.resource_note}</p>
                    ) : null}
                  </article>
                ))}
                {analysis.roadmap.length > 20 ? (
                  <p className="text-center text-xs text-[#57534E]">
                    Showing top 20 prioritized missing skills out of {analysis.roadmap.length}.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="py-4 text-xs font-medium text-[#15803D]">
                All required skills for this ESCO occupation are matched!
              </p>
            )}
          </section>
        </>
      ) : null}
    </PageShell>
  );
}
