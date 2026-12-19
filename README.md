# AI-Powered Skill Intelligence & Career Readiness Platform

Foundation repository for the team's finalized architecture.

## Final stack
- Frontend: React + Vite + TypeScript
- UI: Tailwind CSS + shadcn/ui-compatible components
- Charts: Apache ECharts (`echarts-for-react`)
- Interactive roadmap: React Flow (`@xyflow/react`)
- Backend: Python + FastAPI + Pydantic
- Background jobs: FastAPI BackgroundTasks (initial implementation)
- AI/LLM: Gemini API
- Embeddings: Sentence Transformers (SBERT)
- ML/analytics: scikit-learn + Pandas + NumPy
- Database/auth/storage: Supabase PostgreSQL + Supabase Auth + Supabase Storage
- Vector search: Supabase pgvector
- Knowledge graph: Python NetworkX
- Documents: PyMuPDF + pdfplumber
- Code verification: GitHub REST API
- Coding assessments: Judge0 API
- Speech: browser Web Speech API with typed fallback
- Deployment: Vercel + Render
- Development: Antigravity + Git + GitHub

## Structure
```text
frontend/       React/Vite application
backend/        FastAPI app, services, schemas, integrations, tests
supabase/       SQL migrations and seed guidance
docs/           Architecture, data model, decisions, roadmap
scripts/        Local development helpers
.github/        CI workflow
```

## Local setup
Requirements: Node.js 20+, Python 3.11+, Git.

1. Copy `.env.example` to `backend/.env` and `frontend/.env` as needed. Never commit real secrets.
2. Backend:
   ```bash
   cd backend
   python -m venv .venv
   # Windows: .venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
3. Frontend, in another terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open frontend at http://localhost:5173 and API docs at http://localhost:8000/docs.

The backend boots without provider credentials. External integrations are configuration-driven and must be wired before use.

## Critical rules
- Supabase PostgreSQL is the persistent source of truth.
- The finalized knowledge graph is NetworkX, not Neo4j.
- Keep proficiency and evidence confidence as separate fields.
- Resume/certificate mentions are not automatic proof of proficiency.
- Use deterministic Python for numeric gap/priority calculations; Gemini explains and extracts, not arithmetic truth.
- Keep service-role, Gemini, GitHub and Judge0 secrets backend-only.
- Enable and test Supabase RLS before production.
- Demo dashboard values are illustrative and must never be represented as real student data.

See `docs/IMPLEMENTATION_ROADMAP.md` for the build order and `ANTIGRAVITY_PROMPT.md` for project-agent instructions.
