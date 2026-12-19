# Implementation roadmap

0. Foundation: app structure, health endpoint, environment templates, schema migration, API contracts.
1. Identity: Supabase Auth, student/faculty/admin roles, profiles, department, RLS, private storage.
2. Ingestion: resume/syllabus upload, type/size checks, PyMuPDF/pdfplumber, Gemini structured extraction, Pydantic validation, provenance.
3. Normalization: canonical skill catalogue, aliases, SBERT + pgvector, uncertain-match review, NetworkX graph.
4. Role mapping: import roles/requirements, deterministic gap and priority, evidence-backed explanations.
5. Recommendations: curated courses/projects, prerequisite-aware paths, expected evidence.
6. Verification: MCQ, Judge0 coding assessment, AI mock interview, speech, rubric-based proficiency/confidence updates.
7. Analytics/deployment: faculty cohort analytics, curriculum drift, privacy/security review, CI/CD, Vercel + Render.

Each milestone needs documented API contracts, authorization, tests, UI loading/empty/error states and no unlabelled fabricated data.
