# Initial data model

The initial migration creates: departments, profiles, skills, skill_relationships, job_roles, job_requirements, student_skill_profiles, evidence_items, assessments, assessment_results, learning_resources, learning_recommendations and skill_embeddings.

## Important fields
- `proficiency_level`: estimated demonstrated level, 0–5.
- `confidence`: reliability of evidence, 0–1.
- `verification_status`: unverified, partially_verified, verified or rejected.
- Evidence records preserve source type, source reference, timestamps and metadata.
- Job requirements preserve required level, importance, requirement tier and source excerpt.

## Baseline gap formula
`gap = max(0, required_level - current_level)`
`priority = gap * importance_weight * confidence`

This is an explainable baseline, not a validated psychometric model. Low confidence may mean “needs verification”, not “low ability”; keep inputs and explanations visible.

## Security
Enable RLS on student-specific tables. Scope faculty access by institution/department. Service-role keys are backend-only. Keep resume files in private storage and use short-lived signed URLs. Review and extend policies before production.
