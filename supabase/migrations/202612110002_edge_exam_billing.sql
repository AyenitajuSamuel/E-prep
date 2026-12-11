-- Keep the original Supabase Edge Function payment flow while issuing access
-- per exam. Historical plan values stay valid for recorded payments.

alter table public.payments
  drop constraint if exists payments_exam_type_check;

alter table public.payments
  add constraint payments_exam_type_check
  check (exam_type in (
    'common-entrance', 'junior-waec', 'jamb', 'waec', 'neco',
    'post_utme', 'jamb_waec'
  ));

create or replace function public.apply_verified_paystack_payment(
  p_reference text,
  p_provider_reference text,
  p_paid_at timestamptz default now()
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  payment_row public.payments%rowtype;
  entitlement_row public.exam_entitlements%rowtype;
  access_start timestamptz;
  access_end timestamptz;
  paid_time timestamptz := coalesce(p_paid_at, now());
  entitled_exam text;
  entitled_exams text[];
  expected_amount integer;
begin
  select * into payment_row
  from public.payments
  where reference = p_reference
  for update;

  if not found then
    raise exception 'Payment reference not found';
  end if;

  if payment_row.status = 'paid' then
    select expires_at into access_end
    from public.exam_entitlements
    where user_id = payment_row.user_id
      and exam_type = case
        when payment_row.exam_type = 'jamb_waec' then 'jamb'
        else payment_row.exam_type
      end;

    return jsonb_build_object('already_applied', true, 'expires_at', access_end);
  end if;

  if payment_row.exam_type not in (
      'common-entrance', 'junior-waec', 'jamb', 'waec', 'neco',
      'post_utme', 'jamb_waec'
    )
    or payment_row.billing_period not in ('monthly', 'yearly') then
    raise exception 'Invalid exam payment order';
  end if;

  expected_amount := case
    when payment_row.billing_period = 'monthly' then 50000
    else 500000
  end;

  if payment_row.status <> 'pending'
    or payment_row.amount_kobo <> expected_amount
    or payment_row.currency <> 'NGN'
    or nullif(p_provider_reference, '') is null then
    raise exception 'Payment order details do not match';
  end if;

  entitled_exams := case
    when payment_row.exam_type = 'jamb_waec' then array['jamb', 'waec']::text[]
    else array[payment_row.exam_type]::text[]
  end;

  foreach entitled_exam in array entitled_exams loop
    perform pg_advisory_xact_lock(hashtextextended(payment_row.user_id::text || ':' || entitled_exam, 0));
  end loop;

  update public.payments
  set status = 'paid', provider_reference = p_provider_reference, paid_at = paid_time
  where id = payment_row.id;

  foreach entitled_exam in array entitled_exams loop
    select * into entitlement_row
    from public.exam_entitlements
    where user_id = payment_row.user_id and exam_type = entitled_exam
    for update;

    access_start := greatest(coalesce(entitlement_row.expires_at, paid_time), paid_time);
    access_end := access_start + case
      when payment_row.billing_period = 'monthly' then interval '1 month'
      else interval '1 year'
    end;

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
        when public.exam_entitlements.expires_at > paid_time then public.exam_entitlements.starts_at
        else excluded.starts_at
      end,
      expires_at = excluded.expires_at,
      last_payment_reference = excluded.last_payment_reference,
      updated_at = now();
  end loop;

  return jsonb_build_object('already_applied', false, 'expires_at', access_end);
end;
$$;

revoke all on function public.apply_verified_paystack_payment(text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.apply_verified_paystack_payment(text, text, timestamptz)
  to service_role;
