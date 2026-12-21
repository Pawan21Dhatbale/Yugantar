# Seed Data

Run `seed.sql` in the Supabase SQL Editor **after** both migration files:
1. `supabase/migrations/202612190001_initial_schema.sql`
2. `supabase/migrations/202612210001_security_and_ontology.sql`
3. `supabase/seed/seed.sql`

What `seed.sql` loads (all safe to re-run):
- 1 sample department (`Computer Engineering (Sample)`)
- 55 canonical CS/engineering skills inspired by ESCO, O*NET, SFIA, and roadmap.sh
- 52 weighted `PREREQUISITE_OF` / `RELATED_TO` skill relationships (verified cycle-free DAG)
- 3 target roles (`Backend Developer`, `Full-Stack Developer`, `ML / Data Engineer`) with 12 requirements each
- 28 curated free learning resources mapped to canonical skills
- 9 sample courses and syllabus outcomes (intentionally missing Docker/Cloud/API Security/CI/CD/LLM so curriculum drift shows realistic gaps)
- 30 **synthetic** demo students (`@demo.dnyansetu.local`) for testing faculty analytics ONLY — never represent these as real students or real placement stats.
