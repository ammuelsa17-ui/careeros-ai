-- Stage 3: Student Profiles table with Row Level Security (RLS)

create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  education text not null,
  academic_year text not null,
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  target_career text not null,
  weekly_learning_hours integer not null check (weekly_learning_hours >= 1 and weekly_learning_hours <= 80),
  target_timeline text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

grant select, insert, update, delete on public.student_profiles to authenticated;

drop policy if exists "Users can view their own profile" on public.student_profiles;
create policy "Users can view their own profile"
  on public.student_profiles
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own profile" on public.student_profiles;
create policy "Users can insert their own profile"
  on public.student_profiles
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own profile" on public.student_profiles;
create policy "Users can update their own profile"
  on public.student_profiles
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own profile" on public.student_profiles;
create policy "Users can delete their own profile"
  on public.student_profiles
  for delete
  to authenticated
  using (auth.uid() = user_id);

create or replace function public.set_student_profiles_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_student_profiles_updated_at on public.student_profiles;
create trigger trg_student_profiles_updated_at
  before update on public.student_profiles
  for each row
  execute function public.set_student_profiles_updated_at();
