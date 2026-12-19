# Architecture

## Layer 1 — Data sources and inputs
Industry/job descriptions and ESCO/O*NET/SFIA references; academic syllabi/course outcomes/transcripts; resumes, GitHub portfolios and certificates; adaptive MCQ, coding and AI interview assessment data.

## Layer 2 — Processing, normalization and verification
Skill extraction and category/requirement tagging; SBERT embeddings and canonical skill mapping; multi-source evidence assessment and active verification; NetworkX canonical skill graph with skills, roles, courses, projects and assessments.

## Layer 3 — Explainable intelligence engine
Skill-gap analysis and prioritization; personalized learning planner; project/practical recommender; adaptive assessment engine; department and curriculum analytics.

## Layer 4 — Presentation and active verification loop
Student employability dashboard; faculty/department dashboard; assessment -> update proficiency and confidence -> recalibrate evidence -> update profile and graph.

## Runtime
React/Vite frontend -> FastAPI -> domain services, Gemini/SBERT, Supabase, GitHub/Judge0, document parsers and NetworkX -> Supabase PostgreSQL/pgvector/Auth/Storage.

## Boundaries
React owns presentation, not scoring rules. FastAPI owns business rules, validation and secrets. Supabase is persistent source of truth. NetworkX is an in-process graph built from canonical database records. pgvector supports semantic retrieval but does not replace canonical IDs. Gemini understands language and produces explanations; deterministic Python calculates numeric scores.
