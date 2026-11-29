-- Stage 5: Skill Assessments table with strict per-user RLS

create table if not exists public.skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  career_id text not null,
  career_title text not null,
  question_ids text[] not null default '{}',
  answers jsonb not null default '[]'::jsonb,
  overall_score integer not null check (overall_score >= 0 and overall_score <= 100),
  competency_results jsonb not null default '[]'::jsonb,
  strengths text[] not null default '{}',
  weaknesses text[] not null default '{}',
  suggested_next_actions text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_skill_assessments_user_created
  on public.skill_assessments (user_id, created_at desc);

alter table public.skill_assessments enable row level security;

grant select, insert, delete on public.skill_assessments to authenticated;

drop policy if exists "Users can view their own skill assessments" on public.skill_assessments;
create policy "Users can view their own skill assessments"
  on public.skill_assessments for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own skill assessments" on public.skill_assessments;
create policy "Users can insert their own skill assessments"
  on public.skill_assessments for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own skill assessments" on public.skill_assessments;
create policy "Users can delete their own skill assessments"
  on public.skill_assessments for delete to authenticated
  using (auth.uid() = user_id);
