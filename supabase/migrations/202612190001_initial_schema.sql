create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto;

create table if not exists public.departments (
 id uuid primary key default gen_random_uuid(), name text not null unique,
 institution_name text, created_at timestamptz not null default now()
);
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text, email text, role text not null default 'student'
 check(role in ('student','faculty','admin')),
 department_id uuid references public.departments(id), graduation_year integer,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.skills (
 id uuid primary key default gen_random_uuid(), canonical_name text not null,
 normalized_name text not null unique, category text not null default 'technical',
 aliases text[] not null default '{}', ontology_source text, ontology_reference text,
 description text, created_at timestamptz not null default now()
);
create table if not exists public.skill_relationships (
 id uuid primary key default gen_random_uuid(),
 source_skill_id uuid not null references public.skills(id) on delete cascade,
 target_skill_id uuid not null references public.skills(id) on delete cascade,
 relationship_type text not null check(relationship_type in ('PREREQUISITE_OF','RELATED_TO','REQUIRED_BY')),
 weight numeric(6,3) not null default 1,
 unique(source_skill_id,target_skill_id,relationship_type),
 check(source_skill_id<>target_skill_id)
);
create table if not exists public.job_roles (
 id uuid primary key default gen_random_uuid(), title text not null,
 normalized_title text not null, department_id uuid references public.departments(id),
 description text, source_name text, source_url text, created_at timestamptz not null default now()
);
create table if not exists public.job_requirements (
 id uuid primary key default gen_random_uuid(),
 job_role_id uuid not null references public.job_roles(id) on delete cascade,
 skill_id uuid not null references public.skills(id),
 required_level numeric(3,2) not null check(required_level between 0 and 5),
 importance_weight numeric(5,2) not null default 1 check(importance_weight between 0 and 5),
 requirement_type text not null default 'must_have'
 check(requirement_type in ('must_have','good_to_have','nice_to_have')),
 source_excerpt text, unique(job_role_id,skill_id)
);
create table if not exists public.student_skill_profiles (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 skill_id uuid not null references public.skills(id),
 proficiency_level numeric(3,2) not null default 0 check(proficiency_level between 0 and 5),
 confidence numeric(4,3) not null default 0 check(confidence between 0 and 1),
 last_assessed_at timestamptz, updated_at timestamptz not null default now(),
 unique(student_id,skill_id)
);
create table if not exists public.evidence_items (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 skill_id uuid references public.skills(id),
 source_type text not null check(source_type in ('resume','github','certificate','coursework','assessment','interview','project','faculty_review','other')),
 source_reference text, title text not null, description text, storage_path text,
 verification_status text not null default 'unverified'
 check(verification_status in ('unverified','partially_verified','verified','rejected')),
 confidence numeric(4,3) check(confidence between 0 and 1),
 metadata jsonb not null default '{}', created_at timestamptz not null default now(), verified_at timestamptz
);
create table if not exists public.assessments (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 assessment_type text not null check(assessment_type in ('mcq','coding','technical_interview','project_review')),
 title text not null, status text not null default 'created'
 check(status in ('created','in_progress','completed','cancelled')),
 provider text, started_at timestamptz, completed_at timestamptz,
 metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create table if not exists public.assessment_results (
 id uuid primary key default gen_random_uuid(),
 assessment_id uuid not null references public.assessments(id) on delete cascade,
 skill_id uuid not null references public.skills(id),
 proficiency_observed numeric(3,2) not null check(proficiency_observed between 0 and 5),
 confidence numeric(4,3) not null check(confidence between 0 and 1),
 score numeric(6,2), rubric jsonb not null default '{}', feedback text,
 created_at timestamptz not null default now()
);
create table if not exists public.learning_resources (
 id uuid primary key default gen_random_uuid(), title text not null,
 resource_type text not null check(resource_type in ('course','project','article','video','book','micro_task')),
 provider text, url text, difficulty text, estimated_hours numeric(6,2),
 description text, metadata jsonb not null default '{}', created_at timestamptz not null default now()
);
create table if not exists public.learning_recommendations (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.profiles(id) on delete cascade,
 skill_id uuid references public.skills(id), resource_id uuid references public.learning_resources(id),
 reason text not null, priority_score numeric(8,3),
 status text not null default 'suggested' check(status in ('suggested','accepted','in_progress','completed','dismissed')),
 created_at timestamptz not null default now()
);
-- 384 dimensions for all-MiniLM-L6-v2; update if the selected embedding model changes.
create table if not exists public.skill_embeddings (
 skill_id uuid primary key references public.skills(id) on delete cascade,
 embedding extensions.vector(384),
 model_name text not null default 'sentence-transformers/all-MiniLM-L6-v2',
 updated_at timestamptz not null default now()
);

create index if not exists idx_job_requirements_role on public.job_requirements(job_role_id);
create index if not exists idx_student_skill_student on public.student_skill_profiles(student_id);
create index if not exists idx_evidence_student on public.evidence_items(student_id);
create index if not exists idx_assessments_student on public.assessments(student_id);

alter table public.profiles enable row level security;
alter table public.student_skill_profiles enable row level security;
alter table public.evidence_items enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_results enable row level security;
alter table public.learning_recommendations enable row level security;
alter table public.skills enable row level security;
alter table public.job_roles enable row level security;
alter table public.job_requirements enable row level security;
alter table public.departments enable row level security;
alter table public.skill_relationships enable row level security;
alter table public.learning_resources enable row level security;

create policy "read own profile" on public.profiles for select to authenticated using(id=auth.uid());
create policy "update own profile" on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy "read own skill profile" on public.student_skill_profiles for select to authenticated using(student_id=auth.uid());
create policy "read own evidence" on public.evidence_items for select to authenticated using(student_id=auth.uid());
create policy "insert own evidence" on public.evidence_items for insert to authenticated with check(student_id=auth.uid());
create policy "read own assessments" on public.assessments for select to authenticated using(student_id=auth.uid());
create policy "read own assessment results" on public.assessment_results for select to authenticated
 using(exists(select 1 from public.assessments a where a.id=assessment_results.assessment_id and a.student_id=auth.uid()));
create policy "read own recommendations" on public.learning_recommendations for select to authenticated using(student_id=auth.uid());

create policy "read skill catalogue" on public.skills for select to authenticated using(true);
create policy "read job roles" on public.job_roles for select to authenticated using(true);
create policy "read job requirements" on public.job_requirements for select to authenticated using(true);
create policy "read departments" on public.departments for select to authenticated using(true);
create policy "read skill relationships" on public.skill_relationships for select to authenticated using(true);
create policy "read learning resources" on public.learning_resources for select to authenticated using(true);

-- Add institution-scoped faculty/admin policies before production.
-- Use backend service-role credentials only for trusted server-side writes.
