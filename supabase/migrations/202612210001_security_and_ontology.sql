-- =============================================================================
-- DnyanSetu Migration 2: Security fixes, vector(768) upgrade, missing tables,
-- signup trigger, match_skills RPC, and department-scoped faculty/admin RLS.
--
-- Keeps 202612190001_initial_schema.sql untouched so history stays clean.
-- Run this AFTER 202612190001_initial_schema.sql in Supabase SQL Editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SECURITY HELPER FUNCTIONS (avoids infinite RLS recursion on public.profiles)
-- -----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_department_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select department_id from public.profiles where id = auth.uid();
$$;

revoke all on function public.current_user_role() from public;
grant execute on function public.current_user_role() to authenticated;
revoke all on function public.current_user_department_id() from public;
grant execute on function public.current_user_department_id() to authenticated;

-- -----------------------------------------------------------------------------
-- 2. FIX `profiles` PRIVILEGE ESCALATION (stop users editing role / department_id)
-- -----------------------------------------------------------------------------
drop policy if exists "update own profile" on public.profiles;

create policy "update own profile safe fields"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = public.current_user_role()
    and department_id is not distinct from public.current_user_department_id()
  );

create or replace function public.prevent_profile_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Service-role (backend) requests have auth.uid() = null; only block end-user JWT updates.
  if auth.uid() is not null then
    if new.role is distinct from old.role then
      raise exception 'Users cannot change their own role.';
    end if;
    if new.department_id is distinct from old.department_id then
      raise exception 'Users cannot change their own department_id.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_escalation on public.profiles;
create trigger trg_prevent_profile_role_escalation
  before update on public.profiles
  for each row
  execute function public.prevent_profile_role_escalation();

-- Auto-create a student profile whenever a new Supabase Auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, ''), '@', 1)),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 3. FIX `evidence_items` RLS BYPASS (prevent self-verifying or spoofing trust)
-- -----------------------------------------------------------------------------
drop policy if exists "insert own evidence" on public.evidence_items;

create policy "insert own unverified evidence"
  on public.evidence_items
  for insert
  to authenticated
  with check (
    student_id = auth.uid()
    and verification_status = 'unverified'
    and verified_at is null
    and (confidence is null or confidence <= 0.30)
  );

-- Defense-in-depth trigger: cap confidence by source_type even for backend inserts.
create or replace function public.enforce_evidence_confidence_cap()
returns trigger
language plpgsql
as $$
declare
  max_cap numeric(4,3);
begin
  max_cap := case new.source_type
    when 'resume' then 0.300
    when 'certificate' then 0.450
    when 'coursework' then 0.500
    when 'project' then 0.550
    when 'github' then 0.650
    when 'assessment' then 0.750
    when 'interview' then 0.900
    when 'faculty_review' then 0.900
    else 0.250
  end;
  if new.confidence is not null and new.confidence > max_cap then
    new.confidence := max_cap;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_evidence_confidence_cap on public.evidence_items;
create trigger trg_enforce_evidence_confidence_cap
  before insert or update on public.evidence_items
  for each row
  execute function public.enforce_evidence_confidence_cap();

-- -----------------------------------------------------------------------------
-- 4. FIX `skill_relationships` (remove 'REQUIRED_BY' — role↔skill lives in job_requirements)
-- -----------------------------------------------------------------------------
delete from public.skill_relationships where relationship_type = 'REQUIRED_BY';

alter table public.skill_relationships
  drop constraint if exists skill_relationships_relationship_type_check;

alter table public.skill_relationships
  add constraint skill_relationships_relationship_type_check
  check (relationship_type in ('PREREQUISITE_OF', 'RELATED_TO'));

-- Add missing index on job_requirements.skill_id for fast reverse role lookups
create index if not exists idx_job_requirements_skill on public.job_requirements(skill_id);

-- -----------------------------------------------------------------------------
-- 5. UPGRADE `skill_embeddings` TO GEMINI EMBEDDINGS (768-dim) + RLS + HNSW INDEX
-- -----------------------------------------------------------------------------
-- Matches `gemini-embedding-001` with output_dimensionality=768 (avoids PyTorch RAM crash on Render).
drop table if exists public.skill_embeddings;

create table public.skill_embeddings (
  skill_id uuid primary key references public.skills(id) on delete cascade,
  embedding extensions.vector(768) not null,
  model_name text not null default 'gemini-embedding-001',
  updated_at timestamptz not null default now()
);

create index if not exists idx_skill_embeddings_hnsw
  on public.skill_embeddings
  using hnsw (embedding extensions.vector_cosine_ops);

alter table public.skill_embeddings enable row level security;

create policy "read skill embeddings"
  on public.skill_embeddings
  for select
  to authenticated
  using (true);

-- Semantic cosine similarity search RPC used by backend/app/services/skill_normalizer.py
create or replace function public.match_skills(
  query_embedding extensions.vector(768),
  match_threshold float default 0.65,
  match_count int default 5
)
returns table (
  skill_id uuid,
  canonical_name text,
  normalized_name text,
  category text,
  similarity float
)
language sql
stable
as $$
  select
    s.id as skill_id,
    s.canonical_name,
    s.normalized_name,
    s.category,
    (1 - (se.embedding <=> query_embedding))::float as similarity
  from public.skill_embeddings se
  join public.skills s on s.id = se.skill_id
  where (1 - (se.embedding <=> query_embedding)) >= match_threshold
  order by se.embedding <=> query_embedding
  limit match_count;
$$;

-- -----------------------------------------------------------------------------
-- 6. MISSING DOMAIN TABLES
-- -----------------------------------------------------------------------------

-- Links learning resources (courses/projects) to the canonical skills they build.
create table if not exists public.learning_resource_skills (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.learning_resources(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  target_level_gain numeric(3,2) not null default 1.0 check (target_level_gain between 0 and 5),
  primary_skill boolean not null default false,
  unique (resource_id, skill_id)
);

-- Academic courses belonging to a department.
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null references public.departments(id) on delete cascade,
  code text not null,
  title text not null,
  semester integer check (semester between 1 and 8),
  syllabus_text text,
  source_name text,
  created_at timestamptz not null default now(),
  unique (department_id, code)
);

-- Maps academic courses to canonical skills and syllabus coverage level (0-5).
create table if not exists public.course_outcomes (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  coverage_level numeric(3,2) not null default 2.0 check (coverage_level between 0 and 5),
  source_excerpt text,
  unique (course_id, skill_id)
);

-- Historical snapshots powering Dynamic Recalculation & readiness trend charts.
create table if not exists public.readiness_snapshots (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  job_role_id uuid not null references public.job_roles(id) on delete cascade,
  claimed_readiness numeric(5,2) not null check (claimed_readiness between 0 and 100),
  verified_readiness numeric(5,2) not null check (verified_readiness between 0 and 100),
  learning_gap_total numeric(8,2) not null default 0 check (learning_gap_total >= 0),
  trigger_event text not null,
  created_at timestamptz not null default now()
);

-- Queue for uncertain skill matches (0.65 <= cosine similarity < 0.82) awaiting review.
create table if not exists public.skill_normalization_reviews (
  id uuid primary key default gen_random_uuid(),
  raw_phrase text not null,
  suggested_skill_id uuid references public.skills(id) on delete set null,
  similarity_score numeric(4,3) check (similarity_score between 0 and 1),
  source_context text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_lrs_skill on public.learning_resource_skills(skill_id);
create index if not exists idx_courses_department on public.courses(department_id);
create index if not exists idx_course_outcomes_skill on public.course_outcomes(skill_id);
create index if not exists idx_readiness_student_role on public.readiness_snapshots(student_id, job_role_id, created_at desc);
create index if not exists idx_norm_reviews_status on public.skill_normalization_reviews(status);

-- Enable RLS on all new tables
alter table public.learning_resource_skills enable row level security;
alter table public.courses enable row level security;
alter table public.course_outcomes enable row level security;
alter table public.readiness_snapshots enable row level security;
alter table public.skill_normalization_reviews enable row level security;

create policy "read learning resource skills"
  on public.learning_resource_skills for select to authenticated using (true);

create policy "read courses"
  on public.courses for select to authenticated using (true);

create policy "read course outcomes"
  on public.course_outcomes for select to authenticated using (true);

create policy "read own readiness snapshots"
  on public.readiness_snapshots for select to authenticated using (student_id = auth.uid());

-- Only faculty/admin can read the skill normalization review queue.
create policy "faculty admin read normalization reviews"
  on public.skill_normalization_reviews for select to authenticated
  using (public.current_user_role() in ('faculty', 'admin'));

-- -----------------------------------------------------------------------------
-- 7. DEPARTMENT-SCOPED FACULTY & ADMIN READ POLICIES
-- -----------------------------------------------------------------------------
-- Faculty can read ONLY students belonging to their own department.
-- Admins can read across all departments.
-- Writes still go through the FastAPI backend using the service-role client.

create policy "faculty read department profiles"
  on public.profiles for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and department_id is not null
      and department_id = public.current_user_department_id()
    )
  );

create policy "faculty read department student skills"
  on public.student_skill_profiles for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and exists (
        select 1 from public.profiles p
        where p.id = student_skill_profiles.student_id
          and p.department_id = public.current_user_department_id()
      )
    )
  );

create policy "faculty read department evidence"
  on public.evidence_items for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and exists (
        select 1 from public.profiles p
        where p.id = evidence_items.student_id
          and p.department_id = public.current_user_department_id()
      )
    )
  );

create policy "faculty read department assessments"
  on public.assessments for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and exists (
        select 1 from public.profiles p
        where p.id = assessments.student_id
          and p.department_id = public.current_user_department_id()
      )
    )
  );

create policy "faculty read department assessment results"
  on public.assessment_results for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and exists (
        select 1 from public.assessments a
        join public.profiles p on p.id = a.student_id
        where a.id = assessment_results.assessment_id
          and p.department_id = public.current_user_department_id()
      )
    )
  );

create policy "faculty read department readiness snapshots"
  on public.readiness_snapshots for select to authenticated
  using (
    public.current_user_role() = 'admin'
    or (
      public.current_user_role() = 'faculty'
      and exists (
        select 1 from public.profiles p
        where p.id = readiness_snapshots.student_id
          and p.department_id = public.current_user_department_id()
      )
    )
  );

-- -----------------------------------------------------------------------------
-- 8. PRIVATE STORAGE BUCKET NOTE (create `resumes` bucket via Dashboard or SQL)
-- -----------------------------------------------------------------------------
-- Run manually if storage schema is enabled in your project:
-- insert into storage.buckets (id, name, public)
-- values ('resumes', 'resumes', false)
-- on conflict (id) do nothing;
