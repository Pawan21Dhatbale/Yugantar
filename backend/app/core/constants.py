"""Shared domain constants for DnyanSetu.

Keeping rules like confidence caps and normalization thresholds in one place
prevents accidental drift between ingestion, scoring, and tests.
"""

# Anti-keyword-stuffing caps: maximum trust/confidence (0-1) allowed per evidence source.
# A resume mention or certificate alone is NEVER automatic proof of mastery.
SOURCE_CONFIDENCE_CAPS: dict[str, float] = {
    "resume": 0.30,
    "certificate": 0.45,
    "coursework": 0.50,
    "project": 0.55,
    "github": 0.65,
    "mcq": 0.75,
    "assessment": 0.75,
    "coding": 0.85,
    "technical_interview": 0.90,
    "interview": 0.90,
    "faculty_review": 0.90,
    "other": 0.25,
}

# Allowed source types stored in public.evidence_items.source_type
ALLOWED_SOURCE_TYPES: tuple[str, ...] = (
    "resume",
    "github",
    "certificate",
    "coursework",
    "assessment",
    "interview",
    "project",
    "faculty_review",
    "other",
)

# Allowed values for public.evidence_items.verification_status
VERIFICATION_STATUSES: tuple[str, ...] = (
    "unverified",
    "partially_verified",
    "verified",
    "rejected",
)

# Skill-to-skill graph relationships (role-to-skill lives in job_requirements)
ALLOWED_SKILL_RELATIONSHIPS: tuple[str, ...] = (
    "PREREQUISITE_OF",
    "RELATED_TO",
)

# 3-tier skill normalization cosine similarity thresholds (pgvector)
NORMALIZATION_AUTO_MAP_THRESHOLD: float = 0.82
NORMALIZATION_REVIEW_THRESHOLD: float = 0.65


def cap_confidence(source_type: str, raw_confidence: float) -> float:
    """Clamp a confidence score to [0.0, cap] for the given evidence source type."""
    cap = SOURCE_CONFIDENCE_CAPS.get(source_type, SOURCE_CONFIDENCE_CAPS["other"])
    clamped = max(0.0, min(float(raw_confidence), 1.0))
    return round(min(clamped, cap), 3)
