-- 009_interview_preparation.sql
-- Migration for Interview Preparation feature

create table interview_preparation (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) not null,
  title text not null,
  questions jsonb not null, -- array of strings
  model_used text not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table interview_preparation enable row level security;

create policy "allow select for owner" on interview_preparation
  for select
  using (auth.uid() = user_id);

create policy "allow insert for owner" on interview_preparation
  for insert
  with check (auth.uid() = user_id);

create policy "allow update for owner" on interview_preparation
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
