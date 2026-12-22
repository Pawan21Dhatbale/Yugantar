# DnyanSetu — AI-Based Engineering Employability & Skill-Gap Intelligence

> **Bridge of Knowledge** · Team Yugantar · PICT TECHFIESTA'27 International Hackathon (Problem Statement **EE-02**, Education)

DnyanSetu helps engineering students understand what industry roles actually expect, verify claimed skills with real evidence, and close prioritized skill gaps through prerequisite-aware study plans — while giving faculty cohort-level insights and curriculum-drift visibility.

## How DnyanSetu Helps

### For Students
- **Clear Role Expectations:** Compare your current skills against structured target roles (`Backend Developer`, `Full-Stack Developer`, `ML / Data Engineer`) or any pasted job description.
- **Proof Over Resume Claims:** Separates **claimed proficiency (`0–5`)** from **evidence confidence (`0–1`)**, flagging skills that are listed without practical proof.
- **Active Skill Verification:** Validate knowledge through GitHub repository analysis, adaptive MCQs, coding challenges, and AI-powered mock technical interviews.
- **Prerequisite-Aware Roadmaps:** Generates ordered learning paths mapped to curated free documentation and hands-on projects so foundational gaps are closed first.
- **Continuous Tracking:** Automatically recalculates readiness scores whenever new evidence, projects, or test results are added.

### For Faculty & Institutions
- **Cohort Visibility:** Real-time skill heatmaps showing verified student strengths and weak spots across a department.
- **Curriculum-Drift Analysis:** Compares course syllabus outcomes against current industry role requirements to highlight missing, weak, or well-covered topics.
- **Role Management:** Add real job postings to dynamically recalibrate target benchmarks without manual spreadsheet tracking.

## How It Works

1. **Intake:** Students enter skills, upload resume PDFs, link GitHub profiles, or add certificates; faculty manage syllabus outcomes and job descriptions.
2. **Extraction & Normalization:** Documents are parsed and mapped to canonical skill UUIDs via semantic embeddings and a directed prerequisite graph.
3. **Deterministic Gap Scoring:** Python computes `gap`, `priority`, claimed readiness, and evidence-weighted verified readiness — keeping every number transparent and explainable.
4. **Active Verification & Recalibration:** Adaptive MCQs, coding tasks, and technical interviews update confidence caps and immediately refresh the student's profile and study plan.
5. **Institutional Feedback Loop:** Aggregated student gaps flow into faculty analytics and curriculum-alignment views.

## Complete Tech Stack

| Layer | Technology | How It Helps |
| :--- | :--- | :--- |
| **Frontend Framework** | **React 18 + Vite + TypeScript** | Fast, type-safe single-page web app with modular student and faculty portals. |
| **UI & Styling** | **Tailwind CSS + Lucide Icons** | Consistent, responsive, accessible design system with clean visual hierarchy. |
| **Data Visualization** | **Apache ECharts (`echarts-for-react`)** | Powers radar charts, priority bars, readiness trends, and faculty cohort heatmaps. |
| **Interactive Graph UI** | **React Flow (`@xyflow/react`)** | Renders interactive, prerequisite-ordered learning roadmaps students can explore step by step. |
| **Routing & State** | **React Router v6 + React Context** | Clean role-scoped navigation between student and faculty workflows. |
| **Backend API** | **Python 3.11+ + FastAPI + Pydantic v2** | High-performance async REST API with strict request/response validation and OpenAPI docs. |
| **AI / LLM** | **Google Gemini API (`google-genai`)** | Extracts structured skills from unstructured resumes/JDs, generates adaptive questions, conducts mock interviews, and explains gaps. All outputs are strictly validated with Pydantic schemas. |
| **Semantic Embeddings** | **Gemini Embeddings API (`gemini-embedding-001`, 768-dim)** | Matches raw skill phrases to canonical ontology skills without heavy local PyTorch/GPU memory usage. |
| **Skill Knowledge Graph** | **Python NetworkX** | In-process directed acyclic graph (DAG) modeling `PREREQUISITE_OF` and `RELATED_TO` skill relationships for accurate roadmap ordering. |
| **Document Parsing** | **PyMuPDF (`fitz`) + pdfplumber** | Extracts clean text from uploaded PDF resumes and academic documents before AI parsing. |
| **Database, Auth & Storage** | **Supabase (PostgreSQL + Auth + Storage + `pgvector`)** | Persistent source of truth with Row-Level Security (RLS), private document storage, and 768-dim vector similarity search. |
| **Code Verification** | **GitHub REST API (`httpx`)** | Reads public repositories, languages, and root manifests to verify project-based skill claims. |
| **Coding Assessments** | **Judge0 API** | Executes coding submissions across Python, JavaScript, TypeScript, Java, and C++. |
| **Voice Interviews** | **Browser Web Speech API** | Enables optional voice-based mock interviews with seamless typed-text fallback. |
| **Deployment** | **Vercel (Multi-Service)** | Hosts both the Vite frontend and FastAPI serverless backend under a unified `/api` origin. |
| **Quality & Testing** | **pytest + pytest-asyncio + Ruff + ESLint** | Automated unit/API tests for scoring engines, normalization, linting, and type safety. |

## Core Engineering Principles

- **Canonical Skill Ontology:** Every skill maps to a stable canonical ID inspired by **ESCO**, **O\*NET**, **SFIA**, and **roadmap.sh**, while preserving original extracted phrases and source provenance.
- **Anti-Keyword-Stuffing Confidence Caps:** Unverified claims never equal proven mastery — maximum confidence by source is capped at `resume: 0.30` · `certificate: 0.45` · `coursework: 0.50` · `github: 0.65` · `mcq: 0.75` · `coding: 0.85` · `technical_interview: 0.90`.
- **Explainable Deterministic Scoring:** Python calculates all numeric gap, priority, and readiness scores. Gemini handles language understanding, question generation, and explanations only.
- **Security & Honesty First:** API keys and service-role secrets remain backend-only, uploaded documents are treated as untrusted input, and unconfigured integrations return explicit unconfigured states instead of fake results.
- **Transparent Data:** Sample/seed cohorts and pre-loaded syllabus benchmarks are clearly labeled and never presented as real student or job-market statistics.

Link to access Web --> https://yugantar-omega.vercel.app
