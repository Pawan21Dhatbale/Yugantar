"""In-process NetworkX canonical skill graph (no Neo4j).

Edge direction convention:
- `PREREQUISITE_OF`: A -> B means "learn skill A before skill B".
- `RELATED_TO`: A -> B represents semantic/domain relatedness.
Role-to-skill mappings live in `job_requirements`, not in this graph.
"""

from collections.abc import Iterable

import networkx as nx

from app.core.constants import ALLOWED_SKILL_RELATIONSHIPS


def build_skill_graph(skills: list[dict], relationships: list[dict]) -> nx.DiGraph:
    """Build an in-memory directed graph from canonical DB records, preserving edge weights."""
    graph = nx.DiGraph()

    for skill in skills:
        graph.add_node(
            skill["id"],
            name=skill["canonical_name"],
            normalized_name=skill.get("normalized_name", ""),
            category=skill.get("category", "technical"),
        )

    allowed = set(ALLOWED_SKILL_RELATIONSHIPS)
    for rel in relationships:
        rel_type = rel.get("relationship_type")
        source_id = rel.get("source_skill_id")
        target_id = rel.get("target_skill_id")
        if rel_type not in allowed or not source_id or not target_id or source_id == target_id:
            continue
        raw_weight = rel.get("weight", 1.0)
        try:
            weight = float(raw_weight) if raw_weight is not None else 1.0
        except (TypeError, ValueError):
            weight = 1.0

        graph.add_edge(
            source_id,
            target_id,
            relationship_type=rel_type,
            weight=weight,
        )

    return graph


def _prerequisite_subgraph(graph: nx.DiGraph) -> nx.DiGraph:
    """Return a subgraph containing only `PREREQUISITE_OF` edges."""
    prereq_edges = [
        (u, v, data)
        for u, v, data in graph.edges(data=True)
        if data.get("relationship_type") == "PREREQUISITE_OF"
    ]
    sub = nx.DiGraph()
    sub.add_nodes_from(graph.nodes(data=True))
    sub.add_edges_from(prereq_edges)
    return sub


def has_cycle(graph: nx.DiGraph) -> bool:
    """Return True if the `PREREQUISITE_OF` subgraph contains a dependency cycle."""
    return not nx.is_directed_acyclic_graph(_prerequisite_subgraph(graph))


def find_cycles(graph: nx.DiGraph) -> list[list[str]]:
    """Return all cycles found in the `PREREQUISITE_OF` subgraph (empty if valid DAG)."""
    return list(nx.simple_cycles(_prerequisite_subgraph(graph)))


def get_prerequisites(graph: nx.DiGraph, skill_id: str, *, transitive: bool = True) -> list[str]:
    """Return prerequisite skill IDs for `skill_id`.

    If `transitive=True`, returns all upstream prerequisites; otherwise only direct parents.
    """
    prereq_graph = _prerequisite_subgraph(graph)
    if skill_id not in prereq_graph:
        return []
    if transitive:
        return sorted(nx.ancestors(prereq_graph, skill_id))
    return sorted(prereq_graph.predecessors(skill_id))


def get_downstream_skills(graph: nx.DiGraph, skill_id: str) -> list[str]:
    """Return all skills that directly or transitively depend on `skill_id`."""
    prereq_graph = _prerequisite_subgraph(graph)
    if skill_id not in prereq_graph:
        return []
    return sorted(nx.descendants(prereq_graph, skill_id))


def get_prereq_unlock_weight(
    graph: nx.DiGraph,
    skill_id: str,
    missing_role_skill_ids: Iterable[str],
    *,
    per_skill_boost: float = 0.25,
) -> float:
    """Compute prerequisite unlock multiplier for gap prioritization.

    Formula: `1 + 0.25 * count(missing downstream target-role skills unlocked by skill_id)`
    """
    missing_set = set(missing_role_skill_ids) - {skill_id}
    if not missing_set or skill_id not in graph:
        return 1.0

    downstream = set(get_downstream_skills(graph, skill_id))
    unlocked_count = len(downstream & missing_set)
    return round(1.0 + per_skill_boost * unlocked_count, 3)


def build_role_subgraph(graph: nx.DiGraph, role_skill_ids: Iterable[str]) -> nx.DiGraph:
    """Build a subgraph containing the target role's skills plus their prerequisites."""
    prereq_graph = _prerequisite_subgraph(graph)
    role_set = {sid for sid in role_skill_ids if sid in graph}
    included_nodes = set(role_set)

    for sid in role_set:
        if sid in prereq_graph:
            included_nodes.update(nx.ancestors(prereq_graph, sid))

    return graph.subgraph(included_nodes).copy()
