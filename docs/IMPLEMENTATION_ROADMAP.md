# Prototype implementation status and next work

Status below describes the current repository. Optional integrations remain conditional on configuration; their code existing does not mean a live provider is connected.

## Implemented prototype workflows

1. **Application foundation — implemented.** React/Vite/TypeScript frontend, FastAPI backend, versioned API, shared skill and role catalog, and Supabase migration files.
2. **Student and faculty views — prototype implemented.** Role-scoped pages and email-based demo login/registration. Without Supabase, user records are in memory and login is not production authentication.
3. **Resume and job-description intake — implemented in prototype mode.** PDF/text resume intake and pasted job-description intake. Local deterministic skill/alias matching works without external credentials; Gemini structured extraction is optional. Extraction mode and mapping limitations are surfaced.
4. **Skill normalization and graph — implemented.** Canonical skill catalog with aliases and reference labels, plus NetworkX prerequisite/related-skill relationships. Embedding-based matching is optional.
5. **Role gap analysis — implemented.** Starter roles and roles created from job descriptions; deterministic claimed/evidence-weighted readiness, skill gaps, priorities, and explanations.
6. **Learning roadmap — implemented.** Prerequisite-aware action ordering, learning resources, and progress-oriented roadmap UI.
7. **Verification — partially integrated.** Knowledge assessments and interview workflows are available. GitHub verification and Judge0 coding execution depend on provider availability/configuration. Coding practice is not currently used to recalculate readiness.
8. **Faculty analytics — implemented for entered data.** Department-scoped cohort views, anonymized student labels, evidence-weighted heatmaps, curriculum-drift analysis, and department-specific course-to-skill mapping. The local store does not include a fake student cohort.

## Remaining before a production deployment

- Replace demo email-only login with verified authentication and enforce authorization consistently across every route.
- Confirm persistent Supabase behavior, row-level policies, storage access, and migrations in a deployed environment.
- Add institution-authorized, representative job-description data or a properly licensed job-feed integration if live market coverage is required.
- Validate scoring and confidence thresholds with domain experts and real, authorized evaluation data; document the model's limitations.
- Review privacy, consent, retention, security, and access controls before collecting personal student data.
- Verify each optional Gemini, GitHub, Judge0, and speech feature in the actual deployment environment.
- Provide real cohort/course inputs before presenting department analytics as institution-specific findings.

## Demo data and reporting

The default local catalog includes reference engineering skills, role requirements, resources, and syllabus courses. Student records and evidence are created through the app, not loaded as a synthetic cohort. Present results as prototype outputs for the entered/configured data; do not claim real placements, live vacancies, or statistically validated readiness.
