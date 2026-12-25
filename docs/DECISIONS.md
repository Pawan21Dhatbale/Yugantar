# Current technology and product decisions

This records the current prototype choices. A technology listed as optional is not required for the local demo and should not be described as active unless configured and verified.

## In use in the prototype

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide React.
- **Charts and roadmap UI:** Recharts for the dashboard and React Flow for the interactive roadmap.
- **Backend:** Python, FastAPI, and Pydantic.
- **Skill graph:** NetworkX in-process prerequisite/related-skill graph.
- **Local data:** thread-safe in-memory prototype store when Supabase is not configured.
- **Scoring:** deterministic Python calculations for gaps, priorities, and claimed/evidence-weighted readiness.
- **Tests and quality:** pytest, Ruff, TypeScript build, and ESLint.

## Optional integrations

- **Supabase:** PostgreSQL schema/migrations and optional backend integration paths. The local email-only demo login is not production Supabase Auth; verify persistence and storage paths before relying on them. The local demo works without Supabase and does not persist in-memory changes across backend restarts.
- **Gemini:** structured language extraction and optional embedding-related matching. Local alias matching is the fallback.
- **GitHub API:** optional public repository evidence checks.
- **Judge0:** optional remote coding execution.
- **Browser speech APIs:** optional interview input/output capability where supported.
- **Deployment:** `vercel.json` describes a Vercel frontend/backend deployment. A deployment still needs correct environment variables and a successful live verification.

Secrets such as service-role keys, Gemini keys, and provider tokens belong in backend/deployment secrets only; never put them in frontend code or commit them.

## Deliberately not part of the current implementation

- Sentence Transformers/SBERT, Neo4j, Redis/Celery, and a separate vector database.
- scikit-learn, Pandas, or NumPy as required scoring dependencies.
- A live job-board feed or vacancy-count provider.
- A validated predictive placement model.

Revisit these only when a concrete requirement justifies the operational cost and an explicit decision is recorded.

## Important product boundaries

- Treat extracted resume/JD skills as mapped evidence with provenance, not as unquestioned truth.
- Keep job-market alignment tied to configured role requirements; do not label it live market data.
- Clearly distinguish reference syllabus mappings from institution-verified curriculum data.
- Prototype email-only login and in-memory persistence are for demonstrations, not production identity or storage.
