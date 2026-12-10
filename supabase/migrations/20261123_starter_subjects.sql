-- Run after 20261123_student_pro_payments.sql.
-- A Starter user chooses one subject per exam body. Pro membership bypasses this limit.

create table if not exists public.starter_subjects (
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_type text not null,
  subject text not null,
  selected_at timestamptz not null default now(),
  primary key (user_id, exam_type)
);

alter table public.starter_subjects enable row level security;
revoke all on public.starter_subjects from anon, authenticated;
grant select on public.starter_subjects to authenticated;
grant all on public.starter_subjects to service_role;

create policy "Users can view their Starter subjects"
  on public.starter_subjects for select to authenticated
  using (auth.uid() = user_id);

create or replace function public.claim_starter_subject(
  p_user_id uuid,
  p_exam_type text,
  p_subject text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  chosen text;
begin
  if nullif(p_exam_type, '') is null or nullif(p_subject, '') is null then
    raise exception 'Exam and subject are required';
  end if;

  insert into public.starter_subjects (user_id, exam_type, subject)
    values (p_user_id, p_exam_type, p_subject)
    on conflict (user_id, exam_type) do nothing;

  select subject into chosen
    from public.starter_subjects
    where user_id = p_user_id and exam_type = p_exam_type;
  return chosen;
end;
$$;

revoke all on function public.claim_starter_subject(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.claim_starter_subject(uuid, text, text)
  to service_role;
