-- 009_interview_preparation.sql
-- Migration for Interview Preparation feature

create table if not exists public.interview_preparation (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  title text not null,
  questions jsonb not null, -- array of strings
  model_used text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.interview_preparation enable row level security;

grant select, insert, update, delete on public.interview_preparation to authenticated;

drop policy if exists "allow select for owner" on public.interview_preparation;
create policy "allow select for owner" on public.interview_preparation
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "allow insert for owner" on public.interview_preparation;
create policy "allow insert for owner" on public.interview_preparation
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "allow update for owner" on public.interview_preparation;
create policy "allow update for owner" on public.interview_preparation
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
