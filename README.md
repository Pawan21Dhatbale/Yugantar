# DnyanSetu

**AI-Based Engineering Employability & Skill-Gap Intelligence**
Team Yugantar · PICT TECHFIESTA'27 · Problem Statement EE-02

DnyanSetu is a prototype that compares a student's evidence-backed skills with the requirements of a selected engineering role. It explains the gaps and suggests learning actions. Faculty can review department-level skill gaps and map course outcomes to skills.

## Current prototype

### Student workflows

- Select a target role and view claimed and evidence-weighted readiness.
- Review skill requirements, evidence sources, confidence, prioritized gaps, and explanations.
- Add skills and resume text/PDF evidence. Resume claims are marked unverified until supported by further evidence.
- Follow an ordered learning roadmap and use available assessments/interview workflows.
- Optionally check public GitHub evidence when provider access is available.

### Faculty workflows

- Add a target role from a pasted job description and inspect the extraction/mapping mode.
- Review department-scoped cohort and curriculum-gap analytics.
- Add or update department-specific course-to-skill mappings.

### How the analysis works

1. Role requirements and student evidence are mapped to canonical skills using exact names/aliases. Gemini structured extraction is optional; local alias matching works without it.
2. Python computes per-skill learning gaps, verification priorities, and claimed/evidence-weighted readiness.
3. A NetworkX prerequisite graph helps order learning actions.
4. New supported assessment evidence can update the student profile and its analysis.

The readiness score is an explainable prototype metric. It is not a validated psychometric score or a prediction of placement.

## Technology

| Area | Current implementation |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Lucide React |
| Dashboard charts / roadmap | Recharts / React Flow |
| API | Python, FastAPI, Pydantic |
| Skill graph and scoring | NetworkX and deterministic Python services |
| Local data mode | In-memory prototype store |
| Optional integrations | Supabase, Gemini, GitHub, Judge0, browser speech APIs |
| Deployment configuration | Vercel multi-service configuration in `vercel.json` |

Optional integrations require configuration and should only be presented as live after verification. SBERT, Neo4j, Redis/Celery, scikit-learn, Pandas, and NumPy are not required by the current prototype.

## Run locally

Requirements: Python 3.11 or newer and Node.js/npm.

### 1. Start the backend

In PowerShell:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

### 2. Start the frontend

In a second PowerShell window:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. The Vite development server proxies `/api` requests to the backend on port 8000. The API health endpoint is `http://127.0.0.1:8000/api/v1/health`; interactive API documentation is available at `http://127.0.0.1:8000/docs`.

The local prototype can run without Supabase, Gemini, GitHub, or Judge0 credentials. To configure optional integrations, use the root `.env.example` as a guide and keep secrets in backend/deployment environment variables—not in frontend code or committed files.

## Demo data and limitations

- The local store preloads reference skills, relationships, starter roles, learning resources, and syllabus courses.
- It does **not** preload a synthetic student cohort. Student and evidence data must be entered through the app.
- Local in-memory user/evidence/course changes are lost when the backend restarts.
- Local email-based demo login is not production authentication.
- Job-market alignment is based on configured role requirements. There is no live job-board feed or live vacancy count.
- Reference course mappings are not proof of an institution's actual syllabus.
- Gemini extraction, GitHub verification, Judge0 execution, and speech features are conditional on configuration/provider support.
- Do not use local demo mode with real student personal data or present prototype scores as validated employment outcomes.

## Documentation

- [Current architecture](docs/ARCHITECTURE.md)
- [Data model and scoring](docs/DATA_MODEL.md)
- [Technology decisions](docs/DECISIONS.md)
- [Implementation status and next work](docs/IMPLEMENTATION_ROADMAP.md)

