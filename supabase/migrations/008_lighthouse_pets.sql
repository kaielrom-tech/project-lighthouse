-- Optional virtual companions. No decay, sickness, or missed-day penalties.

create table if not exists public.lighthouse_pets (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  species text not null default 'owl',
  name text not null default 'Lumen',
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  accessory text not null default 'none',
  environment text not null default 'study',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.lighthouse_pet_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  activity_key text not null,
  xp_awarded integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists lighthouse_pet_events_profile_idx
  on public.lighthouse_pet_events (profile_id, created_at desc);

alter table public.lighthouse_pets enable row level security;
alter table public.lighthouse_pet_events enable row level security;
