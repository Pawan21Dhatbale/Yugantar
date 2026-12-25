# Current prototype architecture

This document describes the implementation in the repository, not every component proposed for a future production system.

## Application layers

1. **Frontend:** React, TypeScript, Vite, and Tailwind CSS. The dashboard uses Recharts; the learning roadmap uses React Flow. Student pages cover the dashboard, skill profile, roadmap, and assessments. Faculty pages cover role/JD management and department analytics.
2. **API:** Python, FastAPI, and Pydantic. The frontend calls the versioned API under `/api/v1`.
3. **Domain services:** deterministic skill normalization and gap scoring, a NetworkX prerequisite graph, recommendation ordering, assessment workflows, and department/curriculum analytics.
4. **Data and integrations:** a local in-memory store is the default when Supabase is not configured. Supabase, Gemini, GitHub, and Judge0 integrations are optional and require their backend configuration.

## Main workflows

### Student

1. Select a target role from the available role catalog.
2. Add evidence through the skill profile, resume text/PDF, GitHub check, or supported assessments.
3. Compare claimed and evidence-weighted readiness; review skill-level requirements, evidence, gaps, and explanations.
4. Follow the prerequisite-aware roadmap and relevant learning resources.

Resume claims are treated as unverified evidence, not proof of mastery. Local resume and job-description extraction uses deterministic skill-name/alias matching. If Gemini is configured, structured extraction is attempted first and the local matcher is the fallback.

### Faculty

Faculty can add job descriptions as target roles, inspect extraction/mapping details, maintain department-specific course-to-skill mappings, and review department-scoped cohort and curriculum-gap analytics. Student analytics use entered student data; the local store does not seed a fake student cohort.

## Local mode and persistence

- With no Supabase credentials, the backend runs in prototype mode using an in-memory store.
- The store preloads a reference skill catalog, skill relationships, starter roles, learning resources, and reference courses. Student accounts, evidence, assessment results, and custom course mappings are created through use of the app.
- In-memory changes are lost when the backend process restarts. Do not use local mode as a persistent production database.
- Supabase schema migrations and integration code are present. Configure and verify the relevant Supabase/auth/storage paths before describing the application as using persistent production data; local prototype behavior does not imply every route is persisted.

## Optional integrations

| Integration | Current behavior |
| --- | --- |
| Gemini | Structured resume/job-description extraction and supported language/embedding features when configured. Local alias matching remains available without it. |
| Supabase | Database schema and integration code are present. The local email-only demo login is not production Supabase Auth; verify database/storage paths before describing them as active. Keep credentials backend-only. |
| GitHub | Optional public-repository evidence check; availability and rate limits depend on configuration/provider access. |
| Judge0 | Optional remote coding execution; requires an endpoint and API key. Coding practice is separate from the readiness calculation. |
| Browser speech APIs | Optional browser capability for supported interview interactions; typed input is the fallback. |

These integrations are not prerequisites for the local demo. An unavailable integration must be presented as unavailable, not as a successful live result.

## Boundaries and limitations

- Python computes numeric readiness and skill-gap values; the frontend presents them.
- The readiness score is an explainable prototype metric, not a validated hiring, placement, or psychometric prediction.
- Market alignment compares a student with configured role requirements. There is no live job feed or live vacancy count.
- Department analytics are meaningful only when there is entered student/course data. Reference courses are not evidence that a department actually teaches those outcomes.
- The local email-only prototype login is not production authentication. Do not use it for real student personal data.
