from app.schemas.analysis import SkillGapRequest, SkillGapResponse, SkillGapItem

def calculate_skill_gaps(payload: SkillGapRequest) -> SkillGapResponse:
    """Deterministic baseline; confidence remains distinct from proficiency."""
    items = []
    for skill in payload.skills:
        gap = max(0.0, skill.required_level - skill.current_level)
        priority = gap * skill.importance_weight * skill.confidence
        items.append(SkillGapItem(
            skill_id=skill.skill_id, skill_name=skill.skill_name,
            required_level=skill.required_level, current_level=skill.current_level,
            gap=round(gap, 2), importance_weight=skill.importance_weight,
            confidence=skill.confidence, priority_score=round(priority, 3),
            explanation=(f"{skill.skill_name}: target {skill.required_level:g}, "
                         f"estimated current {skill.current_level:g}, gap {gap:g}. "
                         "Priority = gap × importance × confidence. Low confidence "
                         "should also trigger evidence verification.")
        ))
    items.sort(key=lambda item: item.priority_score, reverse=True)
    return SkillGapResponse(target_role=payload.target_role, items=items,
                            total_gap=round(sum(x.gap for x in items), 2))
