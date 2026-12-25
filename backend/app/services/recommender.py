"""Prerequisite-aware learning roadmap & multi-skill resource recommender.

Returns both:
1. Topologically ordered learning steps (foundations first).
2. React Flow-ready graph (`nodes[]` and `edges[]`) colored by skill status:
   `met` | `verify` | `gap` | `locked_by_prereq`
3. Ranked learning resources preferring projects that close MULTIPLE gaps at once.
"""

from __future__ import annotations

import heapq
from collections import defaultdict
from typing import Any

import networkx as nx

from app.services.gap_engine import analyze_student_role
from app.services.skill_graph import build_role_subgraph, build_skill_graph, get_prerequisites


def _compute_layered_positions(
    subgraph: nx.DiGraph,
) -> dict[str, dict[str, float]]:
    """Assign clean left-to-right (x, y) positions for React Flow nodes."""
    prereq_edges = [
        (u, v) for u, v, d in subgraph.edges(data=True) if d.get("relationship_type") == "PREREQUISITE_OF"
    ]
    dag = nx.DiGraph()
    dag.add_nodes_from(subgraph.nodes())
    dag.add_edges_from(prereq_edges)

    depth: dict[str, int] = {n: 0 for n in dag.nodes()}
    if nx.is_directed_acyclic_graph(dag):
        for node in nx.topological_sort(dag):
            preds = list(dag.predecessors(node))
            if preds:
                depth[node] = max(depth[p] + 1 for p in preds)

    layers: dict[int, list[str]] = defaultdict(list)
    for node, col in depth.items():
        layers[col].append(node)

    positions: dict[str, dict[str, float]] = {}
    for col in sorted(layers):
        nodes_in_col = sorted(layers[col])
        for row, node in enumerate(nodes_in_col):
            positions[node] = {"x": float(col * 255), "y": float(row * 120)}
    return positions


def _topological_order(
    subgraph: nx.DiGraph,
    node_ids: list[str],
    priority_by_id: dict[str, tuple[float, float]],
) -> list[str]:
    prereq_edges = [
        (u, v)
        for u, v, d in subgraph.edges(data=True)
        if d.get("relationship_type") == "PREREQUISITE_OF" and u in node_ids and v in node_ids
    ]
    dag = nx.DiGraph()
    dag.add_nodes_from(node_ids)
    dag.add_edges_from(prereq_edges)

    def priority_key(node_id: str) -> tuple[float, float, str]:
        learning_priority, verification_priority = priority_by_id.get(node_id, (0.0, 0.0))
        return (-learning_priority, -verification_priority, node_id)

    if nx.is_directed_acyclic_graph(dag):
        indeg = {n: dag.in_degree(n) for n in dag.nodes()}
        queue = [(priority_key(n), n) for n, degree in indeg.items() if degree == 0]
        heapq.heapify(queue)
        order: list[str] = []
        while queue:
            _, u = heapq.heappop(queue)
            order.append(u)
            for v in sorted(dag.successors(u)):
                indeg[v] -= 1
                if indeg[v] == 0:
                    heapq.heappush(queue, (priority_key(v), v))
        return order
    return sorted(node_ids, key=priority_key)


def build_role_roadmap(store: Any, student_id: str, role_id: str) -> dict[str, Any]:
    """Build an interactive prerequisite-aware roadmap and ranked resource plan."""
    gap_analysis = analyze_student_role(store, student_id, role_id)
    gap_by_id = {item["skill_id"]: item for item in gap_analysis["items"]}
    role_skill_ids = list(gap_by_id.keys())

    full_graph = build_skill_graph(store.skills, store.relationships)
    subgraph = build_role_subgraph(full_graph, role_skill_ids)
    positions = _compute_layered_positions(subgraph)
    skills_map = store.skills_by_id()

    # Determine status per node (`met`, `verify`, `gap`, `locked_by_prereq`)
    student_profiles = store.get_student_profiles(student_id)
    raw_status: dict[str, str] = {}
    for nid in subgraph.nodes():
        item = gap_by_id.get(nid)
        prof = student_profiles.get(nid, {})
        if item:
            bucket = item["action_bucket"]
            if bucket == "met":
                raw_status[nid] = "met"
            elif bucket == "verify":
                raw_status[nid] = "verify"
            else:
                raw_status[nid] = "gap"
        else:
            # Prerequisite skill not directly listed on JD
            eff = float(prof.get("effective_level", 0.0))
            conf = float(prof.get("confidence", 0.0))
            if eff >= 2.0:
                raw_status[nid] = "met"
            elif float(prof.get("proficiency_level", 0.0)) >= 2.0 and conf < 0.55:
                raw_status[nid] = "verify"
            else:
                raw_status[nid] = "gap"

    node_status: dict[str, str] = {}
    for nid in subgraph.nodes():
        st = raw_status[nid]
        if st == "gap":
            direct_prereqs = get_prerequisites(full_graph, nid, transitive=False)
            unmet_prereqs = [p for p in direct_prereqs if p in subgraph and raw_status.get(p) == "gap"]
            if unmet_prereqs:
                st = "locked_by_prereq"
        node_status[nid] = st

    nodes: list[dict[str, Any]] = []
    for nid in sorted(subgraph.nodes()):
        meta = skills_map.get(nid, {})
        item = gap_by_id.get(nid)
        prof = student_profiles.get(nid, {})
        prereq_names = [
            skills_map[p]["canonical_name"]
            for p in get_prerequisites(full_graph, nid, transitive=False)
            if p in skills_map and p in subgraph
        ]
        nodes.append(
            {
                "id": nid,
                "label": meta.get("canonical_name", nid),
                "category": meta.get("category", "technical"),
                "status": node_status[nid],
                "is_role_requirement": nid in gap_by_id,
                "required_level": item["required_level"] if item else None,
                "current_level": item["current_level"] if item else float(prof.get("proficiency_level", 0.0)),
                "effective_level": item["effective_level"] if item else float(prof.get("effective_level", 0.0)),
                "confidence": item["confidence"] if item else float(prof.get("confidence", 0.0)),
                "learning_gap": item["learning_gap"] if item else 0.0,
                "learning_priority": item["learning_priority"] if item else 0.0,
                "verification_priority": item["verification_priority"] if item else 0.0,
                "prerequisites": prereq_names,
                "unlock_count": item["unlock_count"] if item else 0,
                "position": positions.get(nid, {"x": 0.0, "y": 0.0}),
            }
        )

    edges: list[dict[str, Any]] = []
    for i, (u, v, data) in enumerate(subgraph.edges(data=True), start=1):
        rtype = data.get("relationship_type", "PREREQUISITE_OF")
        edges.append(
            {
                "id": f"e-{i}-{u}-{v}",
                "source": u,
                "target": v,
                "relationship_type": rtype,
                "weight": float(data.get("weight", 1.0)),
                "animated": rtype == "PREREQUISITE_OF" and node_status.get(u) in {"gap", "verify"},
            }
        )

    # Topologically ordered study steps for skills that need work
    missing_ids = [nid for nid in subgraph.nodes() if node_status[nid] != "met"]
    priority_by_id = {
        nid: (
            float(gap_by_id[nid]["learning_priority"]),
            float(gap_by_id[nid]["verification_priority"]),
        )
        if nid in gap_by_id
        else (0.0, 0.0)
        for nid in missing_ids
    }
    ordered_ids = _topological_order(subgraph, missing_ids, priority_by_id)
    steps: list[dict[str, Any]] = []
    for step_num, nid in enumerate(ordered_ids, start=1):
        meta = skills_map.get(nid, {})
        item = gap_by_id.get(nid)
        steps.append(
            {
                "step": step_num,
                "skill_id": nid,
                "skill_name": meta.get("canonical_name", nid),
                "status": node_status[nid],
                "is_role_requirement": nid in gap_by_id,
                "action": "Verify via quiz / interview / GitHub" if node_status[nid] == "verify" else "Study & build a small project",
                "learning_priority": item["learning_priority"] if item else 0.0,
            }
        )

    # Rank learning resources by how much weighted gap they cover across multiple missing skills
    missing_weight: dict[str, float] = {}
    for nid in missing_ids:
        if nid in gap_by_id:
            missing_weight[nid] = max(0.5, gap_by_id[nid]["learning_priority"])
        else:
            missing_weight[nid] = 1.0

    ranked_resources: list[dict[str, Any]] = []
    for res in store.resources:
        covered = []
        impact_score = 0.0
        for sid, gain in res.get("skills", []):
            if sid in missing_weight:
                covered.append(
                    {
                        "skill_id": sid,
                        "skill_name": skills_map.get(sid, {}).get("canonical_name", sid),
                        "target_level_gain": gain,
                    }
                )
                impact_score += missing_weight[sid] * min(1.0, gain / 1.5)
        if covered:
            ranked_resources.append(
                {
                    "id": res["id"],
                    "title": res["title"],
                    "resource_type": res["resource_type"],
                    "provider": res["provider"],
                    "url": res["url"],
                    "difficulty": res["difficulty"],
                    "estimated_hours": res["estimated_hours"],
                    "description": res["description"],
                    "skills_covered": covered,
                    "coverage_count": len(covered),
                    "impact_score": round(impact_score, 2),
                }
            )
    ranked_resources.sort(key=lambda r: (r["impact_score"], r["coverage_count"]), reverse=True)

    return {
        "role_id": role_id,
        "target_role": gap_analysis["target_role"],
        "claimed_readiness": gap_analysis["claimed_readiness"],
        "verified_readiness": gap_analysis["verified_readiness"],
        "nodes": nodes,
        "edges": edges,
        "ordered_steps": steps,
        "recommended_resources": ranked_resources[:8],
    }
