-- Run this migration in the Supabase SQL Editor before enabling checkout.
-- Only the server-side service role can write payment and membership records.

create table if not exists public.payment_orders (
  reference text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  provider text not null check (provider in ('opay', 'paystack', 'flutterwave')),
  plan text not null check (plan = 'student-pro'),
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency = 'NGN'),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  provider_transaction_id text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create unique index if not exists payment_orders_provider_transaction_unique
  on public.payment_orders(provider, provider_transaction_id)
  where provider_transaction_id is not null;

create index if not exists payment_orders_user_created_idx
  on public.payment_orders(user_id, created_at desc);

create table if not exists public.memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan = 'student-pro'),
  paid_until timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.payment_orders enable row level security;
alter table public.memberships enable row level security;

revoke all on public.payment_orders from anon, authenticated;
revoke all on public.memberships from anon, authenticated;
grant select on public.payment_orders to authenticated;
grant select on public.memberships to authenticated;
grant all on public.payment_orders to service_role;
grant all on public.memberships to service_role;

create policy "Users can view their payment orders"
  on public.payment_orders for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can view their memberships"
  on public.memberships for select to authenticated
  using (auth.uid() = user_id);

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
begin
  select * into paid_order
    from public.payment_orders
    where reference = p_reference
    for update;

  if not found then raise exception 'Payment order not found'; end if;
  if paid_order.status = 'paid' then
    select paid_until into new_paid_until from public.memberships where user_id = paid_order.user_id;
    return new_paid_until;
  end if;
  if paid_order.status <> 'pending'
    or paid_order.amount_minor <> p_amount_minor
    or paid_order.currency <> p_currency
    or nullif(p_transaction_id, '') is null then
    raise exception 'Payment order details do not match';
  end if;

  update public.payment_orders
    set status = 'paid', provider_transaction_id = p_transaction_id, paid_at = now()
    where reference = p_reference;

  insert into public.memberships (user_id, plan, paid_until)
    values (paid_order.user_id, 'student-pro', now() + interval '1 month')
    on conflict (user_id) do update
      set paid_until = greatest(public.memberships.paid_until, now()) + interval '1 month',
          updated_at = now()
    returning paid_until into new_paid_until;

  return new_paid_until;
end;
$$;

revoke all on function public.activate_student_pro_payment(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.activate_student_pro_payment(text, text, integer, text)
  to service_role;
