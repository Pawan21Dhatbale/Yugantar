# DnyanSetu — AI-Based Engineering Employability & Skill-Gap Intelligence

> **Team Yugantar** · PICT TECHFIESTA'27 International Hackathon · Problem Statement **EE-02** (Education)

DnyanSetu ("Bridge of Knowledge") helps engineering students understand what industry roles actually expect, verify claimed skills through multi-source evidence, and close prioritized skill gaps with prerequisite-aware learning roadmaps — while giving faculty cohort-level and curriculum-drift insights.

## Finalized Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + Apache ECharts + React Flow (`@xyflow/react`)
- **Backend:** Python + FastAPI + Pydantic v2 + FastAPI BackgroundTasks
- **Database / Auth / Storage:** Supabase PostgreSQL + Supabase Auth + Supabase Storage + `pgvector`
- **AI / LLM:** Google Gemini API (`google-genai`, default `gemini-3.8-flash`), backend-only
- **Embeddings:** **Gemini Embeddings API** (`gemini-embedding-001`, `768`-dim) — chosen instead of PyTorch `sentence-transformers` so Render free tier (512 MB RAM) never OOM-crashes on cold start
- **ML / Analytics:** `scikit-learn` + `pandas` + `numpy`
- **Knowledge Graph:** Python `NetworkX` (in-process graph built from Supabase records — NOT Neo4j)
- **Documents:** `PyMuPDF` (`fitz`) with `pdfplumber` fallback
- **Code Verification:** GitHub REST API (backend-only `GITHUB_TOKEN`)
- **Coding Assessments:** Judge0 API (backend-only, returns honest `503` when unconfigured)
- **Speech:** Browser Web Speech API with full typed-text fallback
- **Deployment:** Vercel (frontend) + Render (backend)

## Repository Structure
```text
frontend/       React + Vite dashboard (Phase 4 connects to live APIs)
backend/        FastAPI app, core config/auth, schemas, services, integrations, tests
supabase/       SQL migrations (schema + security fixes + RPC) and clearly labeled seed data
docs/           Architecture, data model, finalized decisions, roadmap
scripts/        Local development helpers
.github/        CI workflow
```

## Team Branch Ownership
- **Workstream 1 (`Om`):** Schema/migrations, seed data, auth, ingestion, skill extraction & normalization
- **Workstream 2 (`Harshal`):** NetworkX graph, gap engine, recommender/roadmap, faculty analytics
- **Workstream 3 (`Pawan`):** GitHub verifier, adaptive MCQ, Judge0 coding, mock interview, profile recalibrator

## Core Product Rules
1. Every skill uses a stable canonical UUID (`skills.id`); raw extracted phrases and source provenance are always preserved.
2. **Proficiency (`0–5`)** and **evidence confidence (`0–1`)** are strictly separate fields.
3. Anti-keyword-stuffing caps by `source_type`:
   - `resume`: `0.30` · `certificate`: `0.45` · `coursework`: `0.50` · `github`: `0.65` · `mcq`: `0.75` · `coding`: `0.85` · `technical_interview`: `0.90`
4. **Deterministic Python does all numeric scoring.** Gemini only extracts structured text, generates questions, and writes explanations.
5. All Gemini outputs are validated with Pydantic `response_schema`. Uploaded PDFs/JDs are treated as untrusted input.
6. All secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `GITHUB_TOKEN`, `JUDGE0_API_KEY`) stay backend-only.
7. Demo/seed data is clearly labeled and never presented as real student or job-market statistics.

## Local Setup (Beginner-Friendly)
**Requirements:** Node.js 20+, Python 3.11+ (or `uv`), Git.

1. **Copy environment templates** (never commit `.env` files):
   ```powershell
   Copy-Item backend\.env.example backend\.env
   Copy-Item frontend\.env.example frontend\.env
   ```
   Fill in your Supabase and Gemini keys when ready. **The backend still boots cleanly without keys** and returns honest `503 unconfigured` messages for endpoints that need external services.

2. **Start the backend API:**
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
   Open interactive API docs at `http://localhost:8000/docs`.

3. **Start the frontend (in a second terminal):**
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Open the dashboard at `http://localhost:5173`.

4. **Database setup (Supabase SQL Editor):**
   Run the SQL files in order:
   1. `supabase/migrations/202612190001_initial_schema.sql`
   2. `supabase/migrations/202612210001_security_and_ontology.sql`
   3. `supabase/seed/seed.sql` (clearly labeled sample/curated data)

5. **Run backend tests & linter:**
   ```powershell
   cd backend
   ruff check .
   pytest
   ```

See `docs/IMPLEMENTATION_ROADMAP.md` for milestone order and `ANTIGRAVITY_PROMPT.md` for agent rules.
