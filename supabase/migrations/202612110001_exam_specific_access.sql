-- Replace the merged all-exam membership model with one entitlement per exam.
-- Existing active Student Pro memberships are copied to all supported exams so
-- current subscribers keep the access they already paid for until expiry.

create table if not exists public.exam_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_type text not null,
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_payment_reference text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, exam_type)
);

alter table public.exam_entitlements
  drop constraint if exists exam_entitlements_exam_type_check;
alter table public.exam_entitlements
  drop constraint if exists exam_entitlements_last_payment_reference_fkey;
alter table public.exam_entitlements
  add constraint exam_entitlements_exam_type_check
  check (exam_type in ('common-entrance', 'junior-waec', 'jamb', 'waec', 'neco', 'post_utme'));

create index if not exists exam_entitlements_user_expiry_idx
  on public.exam_entitlements (user_id, expires_at);

alter table public.exam_entitlements enable row level security;
grant select on public.exam_entitlements to authenticated;
grant all on public.exam_entitlements to service_role;

insert into public.exam_entitlements (
  user_id, exam_type, billing_period, starts_at, expires_at,
  last_payment_reference, updated_at
)
select
  memberships.user_id,
  supported.exam_type,
  case when memberships.billing_period in ('monthly', 'yearly') then memberships.billing_period else 'monthly' end,
  now(),
  memberships.paid_until,
  'legacy-student-pro-' || memberships.user_id::text,
  now()
from public.memberships as memberships
cross join unnest(array['common-entrance', 'junior-waec', 'jamb', 'waec', 'neco']::text[]) as supported(exam_type)
where memberships.paid_until > now()
on conflict (user_id, exam_type) do update set
  expires_at = greatest(public.exam_entitlements.expires_at, excluded.expires_at),
  last_payment_reference = case
    when public.exam_entitlements.expires_at >= excluded.expires_at then public.exam_entitlements.last_payment_reference
    else excluded.last_payment_reference
  end,
  updated_at = now();

alter table public.payment_orders
  drop constraint if exists payment_orders_plan_check;
alter table public.payment_orders
  add constraint payment_orders_plan_check
  check (plan in ('student-pro', 'common-entrance', 'junior-waec', 'jamb', 'waec', 'neco'));

create or replace function public.activate_exam_payment(
  p_reference text,
  p_transaction_id text,
  p_amount_minor integer,
  p_currency text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  paid_order public.payment_orders%rowtype;
  entitlement_row public.exam_entitlements%rowtype;
  expected_amount integer;
  access_duration interval;
  access_start timestamptz;
  access_end timestamptz;
  entitled_exam text;
  entitled_exams text[];
begin
  select * into paid_order
  from public.payment_orders
  where reference = p_reference
  for update;

  if not found then raise exception 'Payment order not found'; end if;
  if paid_order.status = 'paid' then
    return jsonb_build_object('already_applied', true);
  end if;

  if paid_order.exam_type not in ('common-entrance', 'junior-waec', 'jamb', 'waec', 'neco')
    or paid_order.billing_period not in ('monthly', 'yearly')
    or paid_order.plan not in ('student-pro', paid_order.exam_type) then
    raise exception 'Invalid exam payment order';
  end if;

  expected_amount := case
    when paid_order.plan = 'student-pro' and paid_order.exam_type in ('common-entrance', 'junior-waec') and paid_order.billing_period = 'monthly' then 50000
    when paid_order.plan = 'student-pro' and paid_order.exam_type in ('common-entrance', 'junior-waec') and paid_order.billing_period = 'yearly' then 500000
    when paid_order.plan = 'student-pro' and paid_order.billing_period = 'monthly' then 60000
    when paid_order.plan = 'student-pro' then 620000
    when paid_order.billing_period = 'monthly' then 50000
    else 500000
  end;
  access_duration := case when paid_order.billing_period = 'monthly'
    then interval '1 month' else interval '1 year' end;

  if paid_order.status <> 'pending'
    or paid_order.amount_minor <> expected_amount
    or p_amount_minor <> expected_amount
    or paid_order.currency <> 'NGN'
    or p_currency <> 'NGN'
    or nullif(p_transaction_id, '') is null then
    raise exception 'Payment order details do not match';
  end if;

  update public.payment_orders
  set status = 'paid', provider_transaction_id = p_transaction_id, paid_at = now()
  where reference = p_reference;

  -- Pending orders created before this migration promised all-exam access.
  entitled_exams := case
    when paid_order.plan = 'student-pro'
      then array['common-entrance', 'junior-waec', 'jamb', 'waec', 'neco']::text[]
    else array[paid_order.exam_type]::text[]
  end;

  foreach entitled_exam in array entitled_exams loop
    perform pg_advisory_xact_lock(hashtextextended(paid_order.user_id::text || ':' || entitled_exam, 0));
    select * into entitlement_row
    from public.exam_entitlements
    where user_id = paid_order.user_id and exam_type = entitled_exam
    for update;

    access_start := greatest(coalesce(entitlement_row.expires_at, now()), now());
    access_end := access_start + access_duration;

    insert into public.exam_entitlements (
      user_id, exam_type, billing_period, starts_at, expires_at,
      last_payment_reference, updated_at
    ) values (
      paid_order.user_id, entitled_exam, paid_order.billing_period, access_start,
      access_end, paid_order.reference, now()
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
  end loop;

  return jsonb_build_object('already_applied', false, 'exam_types', entitled_exams);
end;
$$;

revoke all on function public.activate_exam_payment(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.activate_exam_payment(text, text, integer, text)
  to service_role;
