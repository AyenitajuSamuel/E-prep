create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider = 'paystack'),
  reference text not null unique,
  provider_reference text,
  exam_type text not null check (exam_type in ('jamb', 'waec', 'neco', 'post_utme', 'jamb_waec')),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  amount_kobo integer not null check (amount_kobo in (50000, 500000)),
  currency text not null default 'NGN' check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_type text not null check (exam_type in ('jamb', 'waec', 'neco', 'post_utme')),
  billing_period text not null check (billing_period in ('monthly', 'yearly')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_payment_reference text not null references public.payments(reference),
  updated_at timestamptz not null default now(),
  unique (user_id, exam_type)
);

create index if not exists exam_entitlements_user_expiry_idx
  on public.exam_entitlements (user_id, expires_at);

alter table public.payments enable row level security;
alter table public.exam_entitlements enable row level security;
grant select on public.payments, public.exam_entitlements to authenticated;

create policy "Users can read their own payments"
  on public.payments for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can read their own exam entitlements"
  on public.exam_entitlements for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.apply_verified_paystack_payment(
  p_reference text,
  p_provider_reference text,
  p_paid_at timestamptz default now()
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  payment_row public.payments%rowtype;
  entitlement_row public.exam_entitlements%rowtype;
  access_start timestamptz;
  access_end timestamptz;
  entitled_exam text;
  entitled_exams text[];
begin
  select * into payment_row
  from public.payments
  where reference = p_reference
  for update;

  if not found then
    raise exception 'Payment reference not found';
  end if;

  entitled_exams := case
    when payment_row.exam_type = 'jamb_waec' then array['jamb', 'waec']::text[]
    else array[payment_row.exam_type]::text[]
  end;

  foreach entitled_exam in array entitled_exams loop
    perform pg_advisory_xact_lock(hashtextextended(payment_row.user_id::text || ':' || entitled_exam, 0));
  end loop;

  if payment_row.status = 'paid' then
    select * into entitlement_row
    from public.exam_entitlements
    where user_id = payment_row.user_id and exam_type = entitled_exams[1];

    return jsonb_build_object('already_applied', true, 'expires_at', entitlement_row.expires_at);
  end if;

  if payment_row.status <> 'pending' then
    raise exception 'Payment is not pending';
  end if;

  update public.payments
  set status = 'paid', provider_reference = p_provider_reference, paid_at = p_paid_at
  where id = payment_row.id;

  foreach entitled_exam in array entitled_exams loop
    select * into entitlement_row
    from public.exam_entitlements
    where user_id = payment_row.user_id and exam_type = entitled_exam
    for update;

    access_start := greatest(coalesce(entitlement_row.expires_at, p_paid_at), p_paid_at);
    if payment_row.billing_period = 'monthly' then
      access_end := access_start + interval '1 month';
    else
      access_end := access_start + interval '1 year';
    end if;

    insert into public.exam_entitlements (
      user_id, exam_type, billing_period, starts_at, expires_at,
      last_payment_reference, updated_at
    ) values (
      payment_row.user_id, entitled_exam, payment_row.billing_period,
      access_start, access_end, payment_row.reference, now()
    )
    on conflict (user_id, exam_type) do update set
      billing_period = excluded.billing_period,
      starts_at = case
        when public.exam_entitlements.expires_at > p_paid_at then public.exam_entitlements.starts_at
        else excluded.starts_at
      end,
      expires_at = excluded.expires_at,
      last_payment_reference = excluded.last_payment_reference,
      updated_at = now();
  end loop;

  return jsonb_build_object('already_applied', false, 'expires_at', access_end);
end;
$$;

revoke all on function public.apply_verified_paystack_payment(text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_verified_paystack_payment(text, text, timestamptz) to service_role;
