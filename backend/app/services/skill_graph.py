import networkx as nx

def build_skill_graph(skills: list[dict], relationships: list[dict]) -> nx.DiGraph:
    """Build an in-memory directed graph from canonical DB records."""
    graph = nx.DiGraph()
    for skill in skills:
        graph.add_node(skill["id"], name=skill["canonical_name"],
                       category=skill.get("category", "technical"))
    allowed = {"PREREQUISITE_OF", "RELATED_TO", "REQUIRED_BY"}
    for rel in relationships:
        if rel.get("relationship_type") in allowed:
            graph.add_edge(rel["source_skill_id"], rel["target_skill_id"],
                           relationship_type=rel["relationship_type"])
    return graph
