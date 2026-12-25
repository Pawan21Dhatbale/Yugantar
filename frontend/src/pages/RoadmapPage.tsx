import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { CheckCircle2, Clock, ExternalLink, GitBranch, Layers, ListChecks, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type RoadmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const STATUS_STYLE: Record<string, { bg: string; border: string; text: string; badge: string; label: string }> = {
  met: { bg: "#ecfdf5", border: "#10b981", text: "#065f46", badge: "bg-emerald-100 text-emerald-800", label: "Ready" },
  verify: { bg: "#eff6ff", border: "#2563eb", text: "#1e40af", badge: "bg-blue-50 text-blue-700", label: "Take quick test" },
  gap: { bg: "#fff1f2", border: "#f43f5e", text: "#9f1239", badge: "bg-rose-100 text-rose-800", label: "Learn next" },
  locked_by_prereq: { bg: "#f1f5f9", border: "#64748b", text: "#334155", badge: "bg-slate-200 text-slate-700", label: "Learn basics first" },
};

export default function RoadmapPage() {
  const { activeRoleId, refreshKey, refreshAll, setSelectedSkillForVerify } = useAppContext();
  const navigate = useNavigate();
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"checklist" | "map">("checklist");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [resourceSkillFilter, setResourceSkillFilter] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setData(null);
    setSelectedId(null);
    setResourceSkillFilter(null);
    setStatusFilter("all");
    api
      .roadmap(activeRoleId)
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setSelectedId((prev) => (prev && res.nodes.some((n) => n.id === prev) ? prev : res.nodes[0]?.id ?? null));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not build the study plan.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeRoleId, refreshKey]);

  const rfNodes: Node[] = useMemo(() => {
    if (!data) return [];
    return data.nodes.map((n) => {
      const s = STATUS_STYLE[n.status] ?? STATUS_STYLE.gap;
      const dimmed = statusFilter !== "all" && n.status !== statusFilter;
      return {
        id: n.id,
        position: n.position,
        data: {
          label: (
            <div className="text-left">
              <div className="text-xs font-bold leading-tight" style={{ color: s.text }}>
                {n.label}
              </div>
              <div className="mt-1 text-[10px] opacity-80" style={{ color: s.text }}>
                Evidence-weighted {n.effective_level.toFixed(1)} / 5 · Confidence {Math.round(n.confidence * 100)}%
              </div>
            </div>
          ),
        },
        style: {
          background: s.bg,
          border: `2px solid ${s.border}`,
          borderRadius: 12,
          padding: "8px 12px",
          width: 190,
          opacity: dimmed ? 0.25 : 1,
          boxShadow: selectedId === n.id ? "0 0 0 3px rgba(37,99,235,0.20)" : "0 1px 2px rgba(15,23,42,0.06)",
        },
      };
    });
  }, [data, selectedId, statusFilter]);

  const rfEdges: Edge[] = useMemo(() => {
    if (!data) return [];
    return data.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: e.animated,
      style: {
        stroke: e.relationship_type === "PREREQUISITE_OF" ? "#2563EB" : "#94a3b8",
        strokeWidth: e.relationship_type === "PREREQUISITE_OF" ? 2 : 1.5,
        strokeDasharray: e.relationship_type === "RELATED_TO" ? "5 4" : undefined,
      },
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 14,
        height: 14,
        color: e.relationship_type === "PREREQUISITE_OF" ? "#2563EB" : "#94a3b8",
      },
    }));
  }, [data]);

  const selectedNode = data?.nodes.find((n) => n.id === selectedId) ?? null;
  const selectedNodeStyle = STATUS_STYLE[selectedNode?.status ?? "gap"] ?? STATUS_STYLE.gap;

  if (error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <p>{error}</p>
        <button
          type="button"
          onClick={refreshAll}
          className="mt-3 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold hover:bg-amber-100"
        >
          Retry roadmap
        </button>
      </div>
    );
  }
  if (!data) {
    return <div className="rounded-2xl border border-brand-line bg-white p-10 text-center text-sm text-slate-500">Building your study plan…</div>;
  }

  const filteredResources = resourceSkillFilter
    ? data.recommended_resources.filter((resource) =>
        resource.skills_covered.some((skill) => skill.skill_id === resourceSkillFilter),
      )
    : data.recommended_resources;
  const resourceFilterLabel = data.nodes.find((node) => node.id === resourceSkillFilter)?.label;
  const showLearningResources = (skillId: string) => {
    setResourceSkillFilter(skillId);
    document.getElementById("recommended-resources")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const grouped = {
    verify: data.nodes.filter((n) => n.status === "verify"),
    gap: data.nodes.filter((n) => n.status === "gap"),
    locked_by_prereq: data.nodes.filter((n) => n.status === "locked_by_prereq"),
    met: data.nodes.filter((n) => n.status === "met"),
  };
  const selectedStatusLabel = selectedNode
    ? selectedNode.status === "met"
      ? selectedNode.is_role_requirement
        ? "Readiness threshold reached"
        : "Prerequisite available"
      : STATUS_STYLE[selectedNode.status]?.label ?? selectedNode.status
    : "";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-brand">Step-by-Step Guide</p>
          <h1 className="text-3xl font-bold tracking-tight text-brand-ink">{data.target_role} Study Plan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Clear checklist showing what to do first — or switch to Map View to see how skills connect.
          </p>
        </div>

        {/* Clean Checklist / Map toggle (replaces confusing MiniMap!) */}
        <div className="inline-flex rounded-xl border border-brand-line bg-white p-1 ">
          <button
            type="button"
            onClick={() => setViewMode("checklist")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              viewMode === "checklist" ? "bg-brand text-white" : "text-slate-600 hover:bg-brand-canvas"
            }`}
          >
            <ListChecks size={15} /> Simple Checklist
          </button>
          <button
            type="button"
            onClick={() => setViewMode("map")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              viewMode === "map" ? "bg-brand text-white" : "text-slate-600 hover:bg-brand-canvas"
            }`}
          >
            <GitBranch size={15} /> Skill Map
          </button>
        </div>
      </div>

      {/* Clickable status filter pills */}
      <div className="flex flex-wrap gap-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={`rounded-full px-3 py-1 transition ${
            statusFilter === "all" ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-brand-line"
          }`}
        >
          All ({data.nodes.length})
        </button>
        {Object.entries(STATUS_STYLE).map(([key, st]) => {
          const count = data.nodes.filter((n) => n.status === key).length;
          const active = statusFilter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : key)}
              className={`rounded-full px-3 py-1 transition ${st.badge} ${active ? "ring-2 ring-slate-900/20" : "opacity-85 hover:opacity-100"}`}
            >
              {st.label} ({count})
            </button>
          );
        })}
      </div>
      <p className="text-[11px] leading-relaxed text-slate-500">
        A role skill reaches the readiness threshold at 78% of its target level with at least 55% evidence
        confidence. Non-role prerequisites are considered ready at an evidence-weighted level of 2/5.
      </p>

      {viewMode === "checklist" ? (
        <section className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["gap", "1. Open Skill Gaps", "Build these skills; no unmet prerequisite currently blocks them."],
              ["verify", "2. Verify Existing Skills", "Your claimed level is near the target, but needs stronger proof."],
              ["locked_by_prereq", "3. Learn Prerequisites First", "Build the listed foundations before tackling these skills."],
              ["met", "4. Ready Foundations & Thresholds", "Prerequisites are available or a role-readiness threshold is reached."],
            ] as const
          )
            .filter(([key]) => statusFilter === "all" || statusFilter === key)
            .map(([key, heading, subtitle]) => {
              const list = grouped[key];
              const st = STATUS_STYLE[key];
              return (
                <div key={key} className="rounded-2xl border border-brand-line bg-white p-5 ">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-bold text-slate-900">{heading}</h2>
                      <p className="text-xs text-slate-500">{subtitle}</p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${st.badge}`}>{list.length}</span>
                  </div>
                  {list.length === 0 ? (
                    <p className="rounded-xl bg-brand-canvas p-3 text-xs text-slate-500">Nothing in this group right now.</p>
                  ) : (
                    <ul className="space-y-2">
                      {list.map((n) => (
                        <li key={n.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-brand-canvas/70 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">{n.label}</p>
                            <p className="text-[11px] text-slate-500">
                              {n.prerequisites.length > 0 ? `First learn: ${n.prerequisites.join(", ")}` : "No basics needed"}
                              {" · "}Evidence confidence {Math.round(n.confidence * 100)}%
                            </p>
                          </div>
                          {key !== "met" ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (n.status === "verify") {
                                  setSelectedSkillForVerify(n.id);
                                  navigate("/assessments");
                                } else {
                                  showLearningResources(n.id);
                                }
                              }}
                              className="shrink-0 rounded-lg border border-brand-border bg-white px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand-soft"
                            >
                              {n.status === "verify" ? "Take test" : "Learn"}
                            </button>
                          ) : (
                            <span title={n.is_role_requirement ? "Readiness threshold reached" : "Prerequisite skill available"}>
                              <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
        </section>
      ) : (
        <section className="grid gap-5 xl:grid-cols-[1.65fr_0.9fr]">
          {/* Clean flowchart without the confusing MiniMap */}
          <div className="h-[460px] overflow-hidden rounded-2xl border border-brand-line bg-white ">
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              fitView
              onNodeClick={(_, node) => setSelectedId(node.id)}
            >
              <Background color="#e2e8f0" gap={20} />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>

          <aside className="flex flex-col justify-between rounded-2xl border border-brand-line bg-white p-5 ">
            {selectedNode ? (
              <div>
                <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${selectedNodeStyle.badge}`}>
                  {selectedStatusLabel}
                </span>
                <h2 className="mt-3 text-xl font-bold text-slate-900">{selectedNode.label}</h2>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-brand-canvas p-3">
                    <p className="text-slate-500">Claimed level</p>
                    <p className="text-lg font-bold">{selectedNode.current_level.toFixed(1)} / 5</p>
                  </div>
                  <div className="rounded-xl bg-brand-canvas p-3">
                    <p className="text-slate-500">Evidence confidence</p>
                    <p className="text-lg font-bold text-brand">{Math.round(selectedNode.confidence * 100)}%</p>
                  </div>
                  <div className="rounded-xl bg-brand-canvas p-3">
                    <p className="text-slate-500">Role target</p>
                    <p className="text-lg font-bold">
                      {selectedNode.required_level !== null ? `${selectedNode.required_level}/5` : "Prerequisite"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-brand-canvas p-3">
                    <p className="text-slate-500">Opens Next</p>
                    <p className="text-lg font-bold">{selectedNode.unlock_count} skill(s)</p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold text-slate-600">Learn before this:</p>
                  {selectedNode.prerequisites.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {selectedNode.prerequisites.map((p) => (
                        <span key={p} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                          {p}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">No basics needed — you can start right here!</p>
                  )}
                </div>

                {selectedNode.status === "verify" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSkillForVerify(selectedNode.id);
                      navigate("/assessments");
                    }}
                    className="mt-5 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    Verify with a quick assessment →
                  </button>
                )}
                {(selectedNode.status === "gap" || selectedNode.status === "locked_by_prereq") && (
                  <button
                    type="button"
                    onClick={() => showLearningResources(selectedNode.id)}
                    className="mt-5 w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover"
                  >
                    View matched learning resources →
                  </button>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Click any skill box to see details.</p>
            )}

            <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-500">
              Solid arrow = learn first. Dashed line = helpful related skill.
            </div>
          </aside>
        </section>
      )}

      <section className="grid gap-5 xl:grid-cols-[0.95fr_1.4fr]">
        <div className="rounded-2xl border border-brand-line bg-white p-5 ">
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
            <Layers size={18} className="text-brand" />
            Best Order to Follow
          </div>
          <ol className="space-y-2.5">
            {data.ordered_steps.length ? data.ordered_steps.slice(0, 10).map((step) => (
              <li key={step.skill_id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-brand-canvas/70 p-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                  {step.step}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{step.skill_name}</p>
                  <p className="text-xs text-slate-500">
                    {step.status === "verify" ? "Take a quick test to prove it" : "Study basics & build a small project"}
                  </p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[step.status]?.badge ?? "bg-slate-200"}`}>
                  {STATUS_STYLE[step.status]?.label ?? step.status}
                </span>
              </li>
            )) : (
              <li className="rounded-xl bg-brand-canvas p-3 text-xs leading-relaxed text-slate-500">
                No learning steps are needed for the current role profile.
              </li>
            )}
          </ol>
        </div>

        <div id="recommended-resources" className="scroll-mt-24 rounded-2xl border border-brand-line bg-white p-5 ">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <Sparkles size={18} className="text-brand" />
              Helpful Free Projects & Guides
            </div>
            {resourceFilterLabel && (
              <button
                type="button"
                onClick={() => setResourceSkillFilter(null)}
                className="rounded-full border border-brand-line px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-brand-canvas"
              >
                {resourceFilterLabel} · Show all
              </button>
            )}
          </div>
          {filteredResources.length ? (
            <div className="grid gap-3 md:grid-cols-2">
            {filteredResources.map((res) => (
              <div key={res.id} className="flex flex-col justify-between rounded-xl border border-brand-line p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold uppercase text-brand">
                      {res.resource_type}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Clock size={12} /> {res.estimated_hours}h
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-slate-900">{res.title}</h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">{res.description}</p>
                  <div className="mt-2.5 flex flex-wrap gap-1">
                    {res.skills_covered.map((sc) => (
                      <span key={sc.skill_id} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        +{sc.skill_name}
                      </span>
                    ))}
                  </div>
                </div>
                <a
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Open {res.provider} <ExternalLink size={12} />
                </a>
              </div>
            ))}
            </div>
          ) : (
            <p className="rounded-xl bg-brand-canvas p-4 text-xs leading-relaxed text-slate-500">
              {resourceFilterLabel
                ? `No curated resources are currently mapped to ${resourceFilterLabel}. You can review all available recommendations or choose another skill.`
                : "No learning resources currently match the skills in this roadmap."}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
