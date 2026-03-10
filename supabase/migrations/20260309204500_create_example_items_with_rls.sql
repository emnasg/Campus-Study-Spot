-- Issue #21: Replace in-memory API placeholder data with Supabase-backed table

create extension if not exists pgcrypto;

create table if not exists public.example_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  description text not null check (char_length(trim(description)) > 0),
  created_at timestamptz not null default now()
);

alter table public.example_items enable row level security;

-- Authenticated users can read only their own example rows.
drop policy if exists example_items_select_own on public.example_items;
create policy example_items_select_own
on public.example_items
for select
to authenticated
using (auth.uid() = user_id);

-- Authenticated users can create only their own rows.
drop policy if exists example_items_insert_own on public.example_items;
create policy example_items_insert_own
on public.example_items
for insert
to authenticated
with check (auth.uid() = user_id);

-- Admin users can read all rows. Role source is user metadata claim (auth.jwt() ->> 'role').
drop policy if exists example_items_admin_read_all on public.example_items;
create policy example_items_admin_read_all
on public.example_items
for select
to authenticated
using ((auth.jwt() ->> 'role') = 'admin');
