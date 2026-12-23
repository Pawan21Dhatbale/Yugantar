-- Migration 3: Grant standard Supabase table/sequence privileges to service_role and authenticated
-- (RLS policies from migrations 1 & 2 still strictly enforce per-user and department access.)
-- Also ensures RLS is enabled on skill_embeddings and backfills any existing auth.users into profiles.

grant usage on schema public to authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public
  grant all privileges on tables to service_role;
alter default privileges in schema public
  grant all privileges on sequences to service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;

alter table public.skill_embeddings enable row level security;

-- Backfill any users who signed up BEFORE the handle_new_user() trigger existed.
do $$
declare
  u record;
  dept_id uuid;
  dept_name text;
  req_role text;
begin
  for u in select id, email, raw_user_meta_data from auth.users loop
    dept_id := null;
    dept_name := nullif(trim(coalesce(u.raw_user_meta_data ->> 'department_name', '')), '');
    if dept_name is not null then
      insert into public.departments (name)
      values (dept_name)
      on conflict (name) do update set name = excluded.name
      returning id into dept_id;
    end if;

    req_role := lower(coalesce(u.raw_user_meta_data ->> 'role', 'student'));
    if req_role not in ('student', 'faculty', 'hod') then
      req_role := 'student';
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
      u.id,
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
      u.email,
      req_role,
      dept_id,
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'roll_number', '')), ''),
      nullif(trim(coalesce(u.raw_user_meta_data ->> 'designation', '')), ''),
      case
        when coalesce(u.raw_user_meta_data ->> 'graduation_year', '') ~ '^\d{4}$'
        then (u.raw_user_meta_data ->> 'graduation_year')::integer
        else null
      end
    )
    on conflict (id) do nothing;
  end loop;
end;
$$;
