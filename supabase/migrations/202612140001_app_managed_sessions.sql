-- Keep one active Supabase auth session per account without relying on the
-- Supabase Pro single-session setting. The JWT session_id remains stable when
-- an auth session is refreshed, so page reloads keep the same app session.
create table if not exists public.active_app_sessions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  session_id uuid not null,
  updated_at timestamptz not null default now()
);

alter table public.active_app_sessions enable row level security;
revoke all on public.active_app_sessions from public, anon, authenticated;
grant select on public.active_app_sessions to authenticated;

drop policy if exists "Users can read their active app session" on public.active_app_sessions;
create policy "Users can read their active app session"
  on public.active_app_sessions for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.claim_active_app_session(p_replace boolean default false)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  current_session_id uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if current_user_id is null or current_session_id is null then
    raise exception 'Authenticated app session required' using errcode = '42501';
  end if;

  if p_replace then
    insert into public.active_app_sessions (user_id, session_id, updated_at)
    values (current_user_id, current_session_id, now())
    on conflict (user_id) do update
      set session_id = excluded.session_id, updated_at = excluded.updated_at;
  else
    -- The first app instance to restore after this migration claims an empty
    -- slot. Later instances must match the existing session.
    insert into public.active_app_sessions (user_id, session_id, updated_at)
    values (current_user_id, current_session_id, now())
    on conflict (user_id) do nothing;
  end if;

  return exists (
    select 1 from public.active_app_sessions as active
    where active.user_id = current_user_id
      and active.session_id = current_session_id
  );
end;
$$;

create or replace function public.release_active_app_session()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.active_app_sessions as active
  where active.user_id = auth.uid()
    and active.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid;
$$;

create or replace function public.is_current_app_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.active_app_sessions as active
    where active.user_id = auth.uid()
      and active.session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
  );
$$;

revoke all on function public.claim_active_app_session(boolean) from public, anon;
grant execute on function public.claim_active_app_session(boolean) to authenticated;
revoke all on function public.release_active_app_session() from public, anon;
grant execute on function public.release_active_app_session() to authenticated;
revoke all on function public.is_current_app_session() from public, anon;
grant execute on function public.is_current_app_session() to authenticated;

-- A restrictive policy adds the app-session check to existing access policies
-- on every public table that already has RLS enabled. Service-role access and
-- anonymous/public policies remain unaffected.
do $$
declare
  table_record record;
begin
  for table_record in
    select relation.relname
    from pg_catalog.pg_class as relation
    join pg_catalog.pg_namespace as namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relkind in ('r', 'p')
      and relation.relrowsecurity
      and relation.relname <> 'active_app_sessions'
  loop
    execute pg_catalog.format(
      'drop policy if exists app_session_required on public.%I',
      table_record.relname
    );
    execute pg_catalog.format(
      'create policy app_session_required on public.%I as restrictive for all to authenticated using (public.is_current_app_session()) with check (public.is_current_app_session())',
      table_record.relname
    );
  end loop;
end;
$$;

-- Enable row updates for the other signed-in app instance to detect a takeover.
do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'active_app_sessions'
    ) then
    alter publication supabase_realtime add table public.active_app_sessions;
  end if;
end;
$$;
