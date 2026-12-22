-- A private, revisioned ledger per authenticated user. The application preserves
-- all normalized ledger tables in a versioned JSONB document, including reversals.
begin;
create table if not exists public.moneymania_workspaces (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0),
  ledger jsonb not null check (coalesce(jsonb_typeof(ledger) = 'object' and ledger->>'version' = '1' and jsonb_typeof(ledger->'tables') = 'object' and jsonb_typeof(ledger->'tables'->'entries') = 'array' and jsonb_typeof(ledger->'tables'->'reversals') = 'array', false)),
  updated_at timestamptz not null default now()
);
alter table public.moneymania_workspaces enable row level security;
alter table public.moneymania_workspaces force row level security;
revoke all on public.moneymania_workspaces from public, anon, authenticated;
grant select, insert, update on public.moneymania_workspaces to authenticated;
drop policy if exists "moneymania_select_own" on public.moneymania_workspaces;
create policy "moneymania_select_own" on public.moneymania_workspaces for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "moneymania_insert_own" on public.moneymania_workspaces;
create policy "moneymania_insert_own" on public.moneymania_workspaces for insert to authenticated with check ((select auth.uid()) = owner_id and revision = 0);
drop policy if exists "moneymania_update_own" on public.moneymania_workspaces;
create policy "moneymania_update_own" on public.moneymania_workspaces for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create or replace function public.moneymania_guard_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.owner_id <> old.owner_id or new.revision <> old.revision + 1 then
    raise exception 'Workspace revision conflict';
  end if;
  if not (coalesce(new.ledger->'tables'->'entries','[]'::jsonb) @> coalesce(old.ledger->'tables'->'entries','[]'::jsonb))
     or not (coalesce(new.ledger->'tables'->'reversals','[]'::jsonb) @> coalesce(old.ledger->'tables'->'reversals','[]'::jsonb)) then
    raise exception 'Ledger entries and reversals are immutable';
  end if;
  new.updated_at = now();
  return new;
end; $$;
drop trigger if exists moneymania_guard_update on public.moneymania_workspaces;
create trigger moneymania_guard_update before update on public.moneymania_workspaces for each row execute function public.moneymania_guard_update();
commit;
