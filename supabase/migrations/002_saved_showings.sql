create table if not exists public.showings (
  id uuid primary key default gen_random_uuid(),
  property_address text not null check (char_length(property_address) between 1 and 250),
  city text not null check (city in ('brampton', 'mississauga', 'toronto', 'vaughan', 'oakville', 'milton')),
  showing_date date not null,
  time_slot text not null check (time_slot in ('10-12', '12-14', '14-16', '16-18')),
  agent_name text not null check (char_length(agent_name) between 1 and 100),
  forecast_score_at_booking integer check (forecast_score_at_booking is null or forecast_score_at_booking between 0 and 100),
  forecast_summary_at_booking text check (forecast_summary_at_booking is null or char_length(forecast_summary_at_booking) <= 180),
  created_at timestamptz not null default now()
);

create index if not exists showings_upcoming_idx on public.showings (showing_date asc, created_at asc);

-- The app's server-side API key is required for showings endpoints. Never expose the
-- Supabase service role key to the browser or grant the anon/authenticated roles access.
alter table public.showings enable row level security;
revoke all on public.showings from anon, authenticated;
grant select, insert, delete on public.showings to service_role;
