create table if not exists public.admin_exam_access_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  granted_by uuid not null references auth.users(id),
  exam_type text not null check (exam_type in ('common-entrance', 'junior-waec', 'jamb', 'waec', 'neco')),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists admin_exam_access_grants_created_at_idx
  on public.admin_exam_access_grants (created_at desc);

alter table public.admin_exam_access_grants enable row level security;
revoke all on public.admin_exam_access_grants from public, anon, authenticated;
grant all on public.admin_exam_access_grants to service_role;

create or replace function public.admin_grant_exam_access(
  p_admin_user_id uuid,
  p_email text,
  p_exam_type text,
  p_billing_period text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_email text := lower(btrim(coalesce(p_email, '')));
  target_user_id uuid;
  target_email text;
  target_name text;
  current_expiry timestamptz;
  access_start timestamptz;
  access_end timestamptz;
  grant_id uuid;
begin
  if p_admin_user_id is null or not public.has_role('admin', p_admin_user_id) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  if normalized_email = '' or p_exam_type is null
    or p_exam_type not in ('common-entrance', 'junior-waec', 'jamb', 'waec', 'neco')
    or p_billing_period is null or p_billing_period not in ('monthly', 'yearly') then
    raise exception 'Invalid exam access grant';
  end if;

  select users.id, users.email, coalesce(users.raw_user_meta_data ->> 'full_name', '')
    into target_user_id, target_email, target_name
  from auth.users as users
  where lower(users.email) = normalized_email
  limit 1;

  if target_user_id is null then
    raise exception 'Account not found';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(target_user_id::text || ':' || p_exam_type, 0)
  );

  select entitlements.expires_at into current_expiry
  from public.exam_entitlements as entitlements
  where entitlements.user_id = target_user_id and entitlements.exam_type = p_exam_type
  for update;

  access_start := greatest(coalesce(current_expiry, now()), now());
  access_end := access_start + case
    when p_billing_period = 'monthly' then interval '1 month'
    else interval '1 year'
  end;

  insert into public.admin_exam_access_grants (
    user_id, granted_by, exam_type, billing_period, starts_at, expires_at
  ) values (
    target_user_id, p_admin_user_id, p_exam_type, p_billing_period, access_start, access_end
  ) returning id into grant_id;

  insert into public.exam_entitlements (
    user_id, exam_type, billing_period, starts_at, expires_at, last_payment_reference, updated_at
  ) values (
    target_user_id, p_exam_type, p_billing_period, access_start, access_end,
    'admin-grant:' || grant_id::text, now()
  )
  on conflict (user_id, exam_type) do update set
    billing_period = excluded.billing_period,
    starts_at = case
      when public.exam_entitlements.expires_at > now() then public.exam_entitlements.starts_at
      else excluded.starts_at
    end,
    expires_at = excluded.expires_at,
    last_payment_reference = excluded.last_payment_reference,
    updated_at = now();

  return jsonb_build_object(
    'email', target_email,
    'fullName', target_name,
    'examType', p_exam_type,
    'billingPeriod', p_billing_period,
    'startsAt', access_start,
    'expiresAt', access_end
  );
end;
$$;

revoke all on function public.admin_grant_exam_access(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function public.admin_grant_exam_access(uuid, text, text, text)
  to service_role;
