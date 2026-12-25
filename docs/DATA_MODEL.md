# Current data model and scoring

The prototype has two data paths: a local in-memory store for immediate development/demo use, and optional Supabase-backed routes. They are not interchangeable: local data is reset when the backend restarts.

## Local prototype entities

- **Skills:** canonical display name, aliases, category, description, and reference ontology labels.
- **Skill relationships:** prerequisite and related-skill edges used to order learning actions.
- **Roles and requirements:** starter target roles or roles created from pasted job descriptions, with canonical skill, required level, importance, requirement type, and source excerpt.
- **Users and departments:** prototype student/faculty accounts and department labels.
- **Evidence:** source, skill, claim/proficiency, confidence, verification status, description, and timestamp.
- **Assessments and results:** assessment attempts and outcomes used by supported verification flows.
- **Learning resources and recommendations:** resource links and actions associated with skills and their prerequisites.
- **Courses and outcomes:** reference or faculty-maintained course mappings to skills, scoped to a department.
- **Readiness snapshots:** recorded points used for readiness history.

The local store starts with reference catalog data (skills, relationships, starter roles, resources, and reference courses), but not a synthetic student cohort. Student and evidence data must be entered through the prototype.

## Supabase schema

The SQL migrations under `supabase/migrations/` define the optional database schema. It includes departments, profiles, skills and relationships, roles and requirements, student skill profiles, evidence, assessments/results, learning resources/recommendations, embeddings, courses/course outcomes, readiness snapshots, normalization reviews, and prototype user mappings. The migrations enable row-level security on protected tables and include student/faculty policies. Review the migrations and deployment configuration before using real student data.

The embedding column is migrated to 768 dimensions. Embeddings are an optional matching aid; canonical skill IDs and deterministic scoring remain the basis of the prototype's gap output.

## Skill evidence and readiness

- `proficiency_level` is a claimed/current level on a 0–5 scale.
- `confidence` represents evidence confidence on a 0–1 scale.
- `effective_level = clamp(proficiency_level × confidence, 0, 5)`.
- Resume-derived claims are explicitly unverified and receive a source-specific confidence cap. A claim should not be presented as verified mastery.

For each role requirement:

```text
raw_gap = max(0, required_level - current_level)
learning_gap = max(0, required_level - effective_level)
learning_priority = importance_weight × learning_gap × unlock_weight
verification_priority =
  importance_weight × (1 - confidence) × max(current_level, required_level × 0.5)
```

The prerequisite graph increases the learning priority of skills that unlock other missing skills. The engine keeps learning priority separate from verification priority so a skill that is claimed but weakly evidenced is not silently treated as either mastered or wholly unknown.

Role-level scores are weighted over requirements:

```text
claimed_readiness =
  100 × Σ(weight × min(current_level, required_level))
      / Σ(weight × required_level)

verified_readiness =
  100 × Σ(weight × min(effective_level, required_level))
      / Σ(weight × required_level)
```

These are transparent prototype metrics, not empirically validated predictions of employment outcomes.

## Department analytics

Department heatmaps use evidence-weighted effective levels and anonymized display labels. Curriculum drift compares role requirements with the selected department's reference and faculty-entered course mappings. Empty or incomplete cohort/course data should be shown as such; it must not be filled with invented student or vacancy statistics.
