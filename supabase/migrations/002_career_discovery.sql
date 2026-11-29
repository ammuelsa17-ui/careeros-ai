-- Stage 4: Career Discovery recommendations & selected career with RLS

create table if not exists public.career_discoveries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile_signature text not null,
  selected_career_id text,
  recommendations jsonb not null default '[]'::jsonb,
  model_used text not null,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.career_discoveries enable row level security;

grant select, insert, update, delete on public.career_discoveries to authenticated;

drop policy if exists "Users can view their own career discovery" on public.career_discoveries;
create policy "Users can view their own career discovery"
  on public.career_discoveries for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own career discovery" on public.career_discoveries;
create policy "Users can insert their own career discovery"
  on public.career_discoveries for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own career discovery" on public.career_discoveries;
create policy "Users can update their own career discovery"
  on public.career_discoveries for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own career discovery" on public.career_discoveries;
create policy "Users can delete their own career discovery"
  on public.career_discoveries for delete to authenticated
  using (auth.uid() = user_id);

create or replace function public.set_career_discoveries_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_career_discoveries_updated_at on public.career_discoveries;
create trigger trg_career_discoveries_updated_at
  before update on public.career_discoveries
  for each row
  execute function public.set_career_discoveries_updated_at();
