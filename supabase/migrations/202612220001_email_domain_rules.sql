-- Optional Supabase helper: automatically assign student vs faculty role from email domain.
-- Safe to run after `202612210001_security_and_ontology.sql`.

create or replace function public.infer_role_from_email(p_email text)
returns text
language sql
immutable
as $$
  select case
    when lower(coalesce(p_email, '')) like '%@faculty.%'
      or lower(coalesce(p_email, '')) like '%@teacher.%'
      or lower(coalesce(p_email, '')) like '%@teachers.%'
      or lower(coalesce(p_email, '')) like '%@staff.%'
    then 'faculty'
    else 'student'
  end;
$$;

-- Optional prototype table if you want email-only logins saved in Supabase
-- without creating full Supabase Auth password users first.
create table if not exists public.prototype_users (
  email text primary key,
  full_name text not null,
  role text not null check (role in ('student', 'faculty')),
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

alter table public.prototype_users enable row level security;
-- Keep reads/writes server-only via backend service role for safety.
