-- Run after 20261123_student_pro_payments.sql.
-- The three-day trial is computed from auth.users.created_at in the API.
-- Existing paid memberships keep their original expiry and all-exam access.

create table if not exists public.trial_choices (
  user_id uuid primary key references auth.users(id) on delete cascade,
  trial_eligible boolean not null,
  created_at timestamptz not null default now()
);

alter table public.trial_choices enable row level security;
revoke all on public.trial_choices from anon, authenticated;
grant all on public.trial_choices to service_role;

-- Existing accounts keep a trial tied to their original signup date.
insert into public.trial_choices (user_id, trial_eligible)
  select id, true from auth.users
  on conflict (user_id) do nothing;

create or replace function public.record_trial_choice()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.trial_choices (user_id, trial_eligible)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'signup_choice', 'trial') <> 'paid')
    on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists record_trial_choice_on_signup on auth.users;
create trigger record_trial_choice_on_signup
  after insert on auth.users
  for each row execute function public.record_trial_choice();

revoke all on function public.record_trial_choice() from public, anon, authenticated;
grant execute on function public.record_trial_choice() to service_role;

alter table public.payment_orders
  add column if not exists exam_type text,
  add column if not exists billing_period text;

alter table public.memberships
  add column if not exists primary_exam text,
  add column if not exists billing_period text;

alter table public.payment_orders
  add constraint payment_orders_exam_type_check
  check (exam_type is null or exam_type in ('common-entrance', 'junior-waec', 'waec', 'neco', 'jamb'));

alter table public.payment_orders
  add constraint payment_orders_billing_period_check
  check (billing_period is null or billing_period in ('monthly', 'yearly'));

create or replace function public.activate_student_pro_payment(
  p_reference text,
  p_transaction_id text,
  p_amount_minor integer,
  p_currency text
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  paid_order public.payment_orders%rowtype;
  new_paid_until timestamptz;
  expected_amount integer;
  access_duration interval;
begin
  select * into paid_order from public.payment_orders
    where reference = p_reference for update;

  if not found then raise exception 'Payment order not found'; end if;
  if paid_order.status = 'paid' then
    select paid_until into new_paid_until from public.memberships
      where user_id = paid_order.user_id;
    return new_paid_until;
  end if;

  if paid_order.exam_type is null
    or paid_order.billing_period is null
    or paid_order.exam_type not in ('common-entrance', 'junior-waec', 'waec', 'neco', 'jamb')
    or paid_order.billing_period not in ('monthly', 'yearly') then
    raise exception 'Invalid exam or billing period';
  end if;

  expected_amount := case
    when paid_order.exam_type in ('common-entrance', 'junior-waec') and paid_order.billing_period = 'monthly' then 50000
    when paid_order.exam_type in ('common-entrance', 'junior-waec') and paid_order.billing_period = 'yearly' then 500000
    when paid_order.billing_period = 'monthly' then 60000
    else 620000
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

  insert into public.memberships (user_id, plan, paid_until, primary_exam, billing_period)
    values (paid_order.user_id, 'student-pro', now() + access_duration,
      paid_order.exam_type, paid_order.billing_period)
    on conflict (user_id) do update
      set paid_until = greatest(public.memberships.paid_until, now()) + access_duration,
          primary_exam = excluded.primary_exam,
          billing_period = excluded.billing_period,
          updated_at = now()
    returning paid_until into new_paid_until;

  return new_paid_until;
end;
$$;

revoke all on function public.activate_student_pro_payment(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.activate_student_pro_payment(text, text, integer, text)
  to service_role;
