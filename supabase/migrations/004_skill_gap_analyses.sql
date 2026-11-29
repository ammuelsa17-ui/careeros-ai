-- Stage 6: AI-Powered Skill Gap Analyses table with strict per-user RLS

create table if not exists public.skill_gap_analyses (
  user_id uuid primary key references auth.users(id) on delete cascade,
  career_id text not null,
  input_signature text not null,
  analysis_data jsonb not null,
  model_used text not null,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.skill_gap_analyses enable row level security;

grant select, insert, update, delete on public.skill_gap_analyses to authenticated;

drop policy if exists "Users can view their own skill gap analysis" on public.skill_gap_analyses;
create policy "Users can view their own skill gap analysis"
  on public.skill_gap_analyses for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own skill gap analysis" on public.skill_gap_analyses;
create policy "Users can insert their own skill gap analysis"
  on public.skill_gap_analyses for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own skill gap analysis" on public.skill_gap_analyses;
create policy "Users can update their own skill gap analysis"
  on public.skill_gap_analyses for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own skill gap analysis" on public.skill_gap_analyses;
create policy "Users can delete their own skill gap analysis"
  on public.skill_gap_analyses for delete to authenticated
  using (auth.uid() = user_id);

create or replace function public.set_skill_gap_analyses_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_skill_gap_analyses_updated_at on public.skill_gap_analyses;
create trigger trg_skill_gap_analyses_updated_at
  before update on public.skill_gap_analyses
  for each row
  execute function public.set_skill_gap_analyses_updated_at();
