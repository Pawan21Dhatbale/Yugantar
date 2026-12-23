-- Migration 2: Distinct Student and HOD/Faculty role support, auto-profile trigger, and department-scoped RLS.
-- Run this AFTER 202612190001_initial_schema.sql in Supabase SQL Editor.

alter table public.profiles
  add column if not exists roll_number text,
  add column if not exists designation text;

-- Expand allowed roles to include 'hod' explicitly alongside 'student', 'faculty', and 'admin'.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('student', 'faculty', 'hod', 'admin'));

-- Security definer helpers prevent recursive RLS lookups on public.profiles.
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

create or replace function public.is_faculty_or_hod()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_user_role() in ('faculty', 'hod', 'admin'), false);
$$;

-- Helper: true when the caller is faculty/hod/admin covering the target student's department.
create or replace function public.can_access_student(target_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles viewer
    join public.profiles student on student.id = target_student_id
    where viewer.id = auth.uid()
      and viewer.role in ('faculty', 'hod', 'admin')
      and (
        viewer.role = 'admin'
        or viewer.department_id is null
        or student.department_id is null
        or viewer.department_id = student.department_id
      )
  );
$$;

-- Auto-create public.profiles row when a Supabase Auth user signs up.
-- SECURITY NOTE: In production, restrict 'faculty'/'hod' self-registration via
-- institutional email verification, invite codes, or admin approval.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  dept_id uuid;
  dept_name text;
begin
  requested_role := lower(coalesce(new.raw_user_meta_data ->> 'role', 'student'));
  if requested_role not in ('student', 'faculty', 'hod') then
    requested_role := 'student';
  end if;

  dept_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'department_name', '')), '');
  if dept_name is not null then
    insert into public.departments (name)
    values (dept_name)
    on conflict (name) do update set name = excluded.name
    returning id into dept_id;
  end if;

  insert into public.profiles (
    id,
    full_name,
    email,
    role,
    department_id,
    roll_number,
    designation,
    graduation_year
  )
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''),
    new.email,
    requested_role,
    dept_id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'roll_number', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'designation', '')), ''),
    case
      when coalesce(new.raw_user_meta_data ->> 'graduation_year', '') ~ '^\d{4}$'
      then (new.raw_user_meta_data ->> 'graduation_year')::integer
      else null
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Tighten self-update policy so users cannot escalate their own role.
drop policy if exists "update own profile" on public.profiles;
create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_user_role());

drop policy if exists "insert own profile" on public.profiles;
create policy "insert own profile" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and role in ('student', 'faculty', 'hod'));

-- Faculty / HOD department-scoped read policies
drop policy if exists "faculty read department profiles" on public.profiles;
create policy "faculty read department profiles" on public.profiles
  for select to authenticated
  using (public.is_faculty_or_hod() and public.can_access_student(id));

drop policy if exists "faculty read student skill profiles" on public.student_skill_profiles;
create policy "faculty read student skill profiles" on public.student_skill_profiles
  for select to authenticated
  using (public.can_access_student(student_id));

drop policy if exists "faculty read student evidence" on public.evidence_items;
create policy "faculty read student evidence" on public.evidence_items
  for select to authenticated
  using (public.can_access_student(student_id));

drop policy if exists "faculty verify student evidence" on public.evidence_items;
create policy "faculty verify student evidence" on public.evidence_items
  for update to authenticated
  using (public.can_access_student(student_id))
  with check (public.can_access_student(student_id));

drop policy if exists "faculty read student assessments" on public.assessments;
create policy "faculty read student assessments" on public.assessments
  for select to authenticated
  using (public.can_access_student(student_id));

drop policy if exists "faculty read student assessment results" on public.assessment_results;
create policy "faculty read student assessment results" on public.assessment_results
  for select to authenticated
  using (exists (
    select 1 from public.assessments a
    where a.id = assessment_results.assessment_id
      and public.can_access_student(a.student_id)
  ));

drop policy if exists "faculty read student recommendations" on public.learning_recommendations;
create policy "faculty read student recommendations" on public.learning_recommendations
  for select to authenticated
  using (public.can_access_student(student_id));

drop policy if exists "student update own recommendations" on public.learning_recommendations;
create policy "student update own recommendations" on public.learning_recommendations
  for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- Catalogue management policies for HOD & Faculty
drop policy if exists "faculty manage skills" on public.skills;
create policy "faculty manage skills" on public.skills
  for all to authenticated
  using (public.is_faculty_or_hod())
  with check (public.is_faculty_or_hod());

drop policy if exists "faculty manage job roles" on public.job_roles;
create policy "faculty manage job roles" on public.job_roles
  for all to authenticated
  using (public.is_faculty_or_hod())
  with check (public.is_faculty_or_hod());

drop policy if exists "faculty manage job requirements" on public.job_requirements;
create policy "faculty manage job requirements" on public.job_requirements
  for all to authenticated
  using (public.is_faculty_or_hod())
  with check (public.is_faculty_or_hod());

drop policy if exists "faculty manage departments" on public.departments;
create policy "faculty manage departments" on public.departments
  for all to authenticated
  using (public.is_faculty_or_hod())
  with check (public.is_faculty_or_hod());

drop policy if exists "faculty manage learning resources" on public.learning_resources;
create policy "faculty manage learning resources" on public.learning_resources
  for all to authenticated
  using (public.is_faculty_or_hod())
  with check (public.is_faculty_or_hod());
