-- Project Lighthouse: per-user preferences (Phase 1 / 2)
-- Additive. Does not alter existing profile rows.

create table if not exists public.user_preferences (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  response_length text not null default 'balanced'
    check (response_length in ('quick', 'balanced', 'detailed')),
  tutoring_style text not null default 'explanation'
    check (tutoring_style in ('conversation', 'explanation')),
  theme text not null default 'system'
    check (theme in ('light', 'dark', 'system')),
  accent text not null default 'blue'
    check (accent in ('blue', 'teal', 'violet', 'amber', 'rose')),
  hidden_features jsonb not null default '[]'::jsonb,
  dashboard_widgets jsonb not null default '["greeting","continue","assignments","tasks","recent","recommendations","pet"]'::jsonb,
  pets_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_preferences is
  'Authenticated user preferences. Private to the owning profile.';

alter table public.user_preferences enable row level security;
