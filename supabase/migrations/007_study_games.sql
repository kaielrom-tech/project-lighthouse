-- Saved educational games. Owner-only via server service role.

create table if not exists public.study_games (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  game_type text not null,
  difficulty text not null default 'medium',
  definition jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists study_games_profile_id_idx
  on public.study_games (profile_id, updated_at desc);

create table if not exists public.study_game_progress (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.study_games(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  max_score integer not null default 0,
  completed boolean not null default false,
  plays integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (game_id, profile_id)
);

alter table public.study_games enable row level security;
alter table public.study_game_progress enable row level security;
