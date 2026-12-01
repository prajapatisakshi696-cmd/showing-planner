create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  phone text not null unique check (phone ~ '^\+1[2-9][0-9]{2}[2-9][0-9]{6}$'),
  email text,
  source text not null check (source in ('website', 'instagram', 'facebook', 'phone', 'referral')),
  budget numeric(12, 2) check (budget is null or budget >= 0),
  looking_for text check (looking_for is null or char_length(looking_for) <= 500),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'closed_won', 'closed_lost')),
  notes jsonb not null default '[]'::jsonb check (jsonb_typeof(notes) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_created_at_id_idx on public.leads (created_at desc, id desc);
create index if not exists leads_status_created_at_idx on public.leads (status, created_at desc);
create index if not exists leads_source_created_at_idx on public.leads (source, created_at desc);

create or replace function public.patch_lead(target_id uuid, next_status text default null, note_text text default null)
returns setof public.leads
language plpgsql
security invoker
set search_path = public
as $$
declare
  current_lead public.leads%rowtype;
begin
  select * into current_lead from public.leads where id = target_id for update;
  if not found then return; end if;

  if next_status is not null then
    if next_status not in ('new', 'contacted', 'qualified', 'closed_won', 'closed_lost') then
      raise exception using errcode = 'P0001', message = 'Unknown lead status.';
    end if;
    if next_status <> current_lead.status and not (
      (current_lead.status = 'new' and next_status in ('contacted', 'closed_lost')) or
      (current_lead.status = 'contacted' and next_status in ('qualified', 'closed_lost')) or
      (current_lead.status = 'qualified' and next_status in ('closed_won', 'closed_lost'))
    ) then
      raise exception using errcode = 'P0001', message = 'That status change is not allowed.';
    end if;
    current_lead.status := next_status;
  end if;

  if note_text is not null then
    current_lead.notes := current_lead.notes || jsonb_build_array(jsonb_build_object('text', note_text, 'created_at', now()));
  end if;
  current_lead.updated_at := now();

  update public.leads set status = current_lead.status, notes = current_lead.notes, updated_at = current_lead.updated_at
  where id = target_id returning * into current_lead;
  return next current_lead;
end;
$$;

-- API requests use the server-only Supabase service role key; never expose it to browsers.
alter table public.leads enable row level security;
revoke all on public.leads from anon, authenticated;
grant select, insert, update on public.leads to service_role;
revoke all on function public.patch_lead(uuid, text, text) from public, anon, authenticated;
grant execute on function public.patch_lead(uuid, text, text) to service_role;
