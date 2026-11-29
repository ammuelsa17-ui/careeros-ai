-- Stage 7: Personalised Adaptive Learning Roadmaps with versioning and RLS

create table if not exists public.learning_roadmaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version integer not null default 1,
  career_id text not null,
  input_signature text not null,
  roadmap_data jsonb not null,
  completed_milestone_keys text[] not null default '{}',
  model_used text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_learning_roadmaps_user_version
  on public.learning_roadmaps (user_id, version desc);

alter table public.learning_roadmaps enable row level security;

grant select, insert, update, delete on public.learning_roadmaps to authenticated;

drop policy if exists "Users can view their own roadmaps" on public.learning_roadmaps;
create policy "Users can view their own roadmaps"
  on public.learning_roadmaps for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own roadmaps" on public.learning_roadmaps;
create policy "Users can insert their own roadmaps"
  on public.learning_roadmaps for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own roadmaps" on public.learning_roadmaps;
create policy "Users can update their own roadmaps"
  on public.learning_roadmaps for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own roadmaps" on public.learning_roadmaps;
create policy "Users can delete their own roadmaps"
  on public.learning_roadmaps for delete to authenticated
  using (auth.uid() = user_id);

create or replace function public.set_learning_roadmaps_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_learning_roadmaps_updated_at on public.learning_roadmaps;
create trigger trg_learning_roadmaps_updated_at
  before update on public.learning_roadmaps
  for each row
  execute function public.set_learning_roadmaps_updated_at();
