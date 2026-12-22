import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { Clock, ExternalLink, Layers, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, type RoadmapResponse } from "../lib/api";
import { useAppContext } from "../lib/AppContext";

const STATUS_STYLE: Record<string, { bg: string; border: string; text: string; badge: string; label: string }> = {
  met: { bg: "#ecfdf5", border: "#10b981", text: "#065f46", badge: "bg-emerald-100 text-emerald-800", label: "Ready" },
  verify: { bg: "#fffbeb", border: "#f59e0b", text: "#92400e", badge: "bg-amber-100 text-amber-800", label: "Take quick test" },
  gap: { bg: "#fff1f2", border: "#f43f5e", text: "#9f1239", badge: "bg-rose-100 text-rose-800", label: "Learn next" },
  locked_by_prereq: { bg: "#f1f5f9", border: "#64748b", text: "#334155", badge: "bg-slate-200 text-slate-700", label: "Learn basics first" },
};

export default function RoadmapPage() {
  const { activeRoleId, refreshKey, setSelectedSkillForVerify } = useAppContext();
  const navigate = useNavigate();
  const [data, setData] = useState<RoadmapResponse | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    api
      .roadmap(activeRoleId)
      .then((res) => {
        setData(res);
        setSelectedId((prev) => (prev && res.nodes.some((n) => n.id === prev) ? prev : res.nodes[0]?.id ?? null));
      })
      .catch((err: Error) => setError(err.message));
  }, [activeRoleId, refreshKey]);

  const rfNodes: Node[] = useMemo(() => {
    if (!data) return [];
    return data.nodes.map((n) => {
      const s = STATUS_STYLE[n.status] ?? STATUS_STYLE.gap;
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
                Proven {n.effective_level.toFixed(1)} · Trust {Math.round(n.confidence * 100)}%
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
          boxShadow: selectedId === n.id ? "0 0 0 3px rgba(79,70,229,0.28)" : "0 1px 2px rgba(15,23,42,0.06)",
        },
      };
    });
  }, [data, selectedId]);

  const rfEdges: Edge[] = useMemo(() => {
    if (!data) return [];
    return data.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      animated: e.animated,
      style: {
        stroke: e.relationship_type === "PREREQUISITE_OF" ? "#6366f1" : "#94a3b8",
        strokeWidth: e.relationship_type === "PREREQUISITE_OF" ? 2 : 1.5,
        strokeDasharray: e.relationship_type === "RELATED_TO" ? "5 4" : undefined,
      },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: e.relationship_type === "PREREQUISITE_OF" ? "#6366f1" : "#94a3b8" },
    }));
  }, [data]);

  const selectedNode = data?.nodes.find((n) => n.id === selectedId) ?? null;

  if (error) {
    return <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">{error}</div>;
  }
  if (!data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Building your study plan…</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-indigo-700">Step-by-Step Guide</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">{data.target_role} Study Plan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Shows the best order to learn skills. Click any box to see what comes before it.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          {Object.entries(STATUS_STYLE).map(([key, st]) => (
            <span key={key} className={`rounded-full px-2.5 py-1 ${st.badge}`}>
              {st.label}
            </span>
          ))}
        </div>
      </div>

      <section className="grid gap-5 xl:grid-cols-[1.65fr_0.9fr]">
        <div className="h-[460px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            fitView
            onNodeClick={(_, node) => setSelectedId(node.id)}
          >
            <Background color="#e2e8f0" gap={20} />
            <MiniMap zoomable pannable />
            <Controls />
          </ReactFlow>
        </div>

        <aside className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {selectedNode ? (
            <div>
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[selectedNode.status].badge}`}>
                {STATUS_STYLE[selectedNode.status].label}
              </span>
              <h2 className="mt-3 text-xl font-bold text-slate-900">{selectedNode.label}</h2>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Listed</p>
                  <p className="text-lg font-bold">{selectedNode.current_level.toFixed(1)} / 5</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Trust</p>
                  <p className="text-lg font-bold text-indigo-700">{Math.round(selectedNode.confidence * 100)}%</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Job Needs</p>
                  <p className="text-lg font-bold">{selectedNode.required_level ? `${selectedNode.required_level}/5` : "Basic"}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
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

              {selectedNode.status !== "met" && (
                <button
                  onClick={() => {
                    setSelectedSkillForVerify(selectedNode.id);
                    navigate("/assessments");
                  }}
                  className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Take a Quick Test →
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

      <section className="grid gap-5 xl:grid-cols-[0.95fr_1.4fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
            <Layers size={18} className="text-indigo-600" />
            Best Order to Follow
          </div>
          <ol className="space-y-2.5">
            {data.ordered_steps.slice(0, 10).map((step) => (
              <li key={step.skill_id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-xs font-bold text-white">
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
            ))}
          </ol>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-2 font-semibold text-slate-900">
            <Sparkles size={18} className="text-indigo-600" />
            Helpful Free Projects & Guides
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {data.recommended_resources.map((res) => (
              <div key={res.id} className="flex flex-col justify-between rounded-xl border border-slate-200 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold uppercase text-indigo-700">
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
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                >
                  Open {res.provider} <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
