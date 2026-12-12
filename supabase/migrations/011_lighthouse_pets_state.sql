-- Optional richer pet state. Safe to apply after 008_lighthouse_pets.sql.
alter table if exists public.lighthouse_pets
  add column if not exists state jsonb not null default '{}'::jsonb;
