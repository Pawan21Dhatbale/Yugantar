# Antigravity instructions

Treat this repository and `docs/` as the source of truth. Preserve the finalized stack:
React + Vite + TypeScript; Tailwind CSS; Apache ECharts; React Flow; Python + FastAPI + Pydantic; FastAPI BackgroundTasks; Gemini API; Sentence Transformers; scikit-learn/Pandas/NumPy; Supabase PostgreSQL/Auth/Storage; Supabase pgvector; Python NetworkX; PyMuPDF/pdfplumber; GitHub REST API; Judge0; browser Web Speech API; Vercel + Render.

Do not silently replace React/Vite with Next.js, NetworkX with Neo4j, Supabase with another database, ECharts with another chart library, or the selected providers.

## Product principles
- This is an explainable engineering skill intelligence and career-readiness platform, not just a job board or placement predictor.
- Every skill uses a stable canonical ID. Preserve original extracted phrases and source provenance.
- Proficiency and confidence are distinct.
- A resume mention or certificate does not automatically prove proficiency.
- Job requirements include target proficiency, importance and source.
- Gap/priority arithmetic must be deterministic and explainable.
- Validate Gemini outputs with Pydantic; treat model output as untrusted input.
- Keep provider secrets on the backend.
- Apply Supabase RLS to student-specific data and private storage.

## Code conventions
- Keep routers, schemas, domain services and integration clients separate.
- Use migrations for schema changes.
- Use typed frontend interfaces and Pydantic backend schemas.
- Add tests for scoring, normalization and APIs.
- Include loading, empty, error and success UI states.
- Never fabricate real job-market, student or assessment data. Clearly label demo data.
- Do not add Redis/Celery/Neo4j unless the team explicitly revises the architecture.

## First tasks
1. Inspect the repository and report its current structure.
2. Verify frontend/backend start commands.
3. Build a responsive dashboard shell with demo data clearly labelled.
4. Implement navigation for Overview, Skill Profile, Target Roles, Learning Roadmap, Assessments and Faculty Analytics.
5. Keep integrations honest: show unconfigured state rather than fake success.
6. Run available tests/build and report results.
