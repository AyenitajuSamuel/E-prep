-- Atomic per-user limits for payment checkout creation and provider verification.
create table if not exists public.payment_action_limits (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('checkout', 'verify')),
  window_started_at timestamptz not null,
  attempt_count integer not null check (attempt_count > 0),
  primary key (user_id, action)
);

alter table public.payment_action_limits enable row level security;
revoke all on public.payment_action_limits from public, anon, authenticated;
grant all on public.payment_action_limits to service_role;

create or replace function public.claim_payment_action(
  p_user_id uuid,
  p_action text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_window_start timestamptz;
  current_attempt_count integer;
  now_at timestamptz := pg_catalog.now();
begin
  if p_user_id is null
    or p_action is null or p_action not in ('checkout', 'verify')
    or p_limit is null
    or p_limit < 1 or p_limit > 1000
    or p_window_seconds is null
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'Invalid payment action limit';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_user_id::text || ':payment:' || p_action, 0)
  );

  select limits.window_started_at, limits.attempt_count
    into current_window_start, current_attempt_count
  from public.payment_action_limits as limits
  where limits.user_id = p_user_id and limits.action = p_action
  for update;

  if current_window_start is null
    or now_at >= current_window_start + pg_catalog.make_interval(secs => p_window_seconds) then
    insert into public.payment_action_limits (user_id, action, window_started_at, attempt_count)
      values (p_user_id, p_action, now_at, 1)
    on conflict (user_id, action) do update set
      window_started_at = excluded.window_started_at,
      attempt_count = 1;
    return true;
  end if;

  if current_attempt_count >= p_limit then
    return false;
  end if;

  update public.payment_action_limits
    set attempt_count = attempt_count + 1
  where user_id = p_user_id and action = p_action;
  return true;
end;
$$;

revoke all on function public.claim_payment_action(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.claim_payment_action(uuid, text, integer, integer)
  to service_role;
