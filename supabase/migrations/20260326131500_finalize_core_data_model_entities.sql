-- Issue #44: Finalize core data model entities for study spots, bookings, plans, and tickets

create extension if not exists pgcrypto;

-- Enum types for domain-level consistency.
do $$ begin
  create type public.spot_type as enum ('standard', 'premium');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.spot_status as enum ('available', 'pending_approval', 'reserved', 'in_use', 'maintenance');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.booking_type as enum ('solo', 'group');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.booking_status as enum ('pending_approval', 'reserved', 'in_use', 'completed', 'canceled', 'expired');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.invite_status as enum ('pending', 'approved', 'declined');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.subscription_plan as enum ('free', 'premium');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.subscription_status as enum ('active', 'trialing', 'past_due', 'canceled', 'incomplete');
exception
  when duplicate_object then null;
end $$;

do $$ begin
  create type public.ticket_transaction_type as enum ('purchase', 'booking_extension', 'admin_adjustment', 'refund');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.spots (
  id uuid primary key default gen_random_uuid(),
  admin_owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  location text not null check (char_length(trim(location)) > 0),
  capacity integer not null check (capacity > 0),
  spot_type public.spot_type not null default 'standard',
  experience_features text[] not null default '{}',
  restrictions text[] not null default '{}',
  extension_allowed boolean not null default false,
  extension_ticket_cost integer not null default 0 check (extension_ticket_cost >= 0),
  open_from time not null default '07:00',
  open_until time not null default '23:00',
  status public.spot_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (open_from < open_until),
  check (
    (extension_allowed = true and extension_ticket_cost > 0)
    or (extension_allowed = false and extension_ticket_cost = 0)
  )
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  spot_id uuid not null references public.spots (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  booking_type public.booking_type not null,
  captain_id uuid references public.profiles (id) on delete set null,
  approved_members_count integer not null default 0 check (approved_members_count >= 0),
  approval_deadline timestamptz,
  start_time timestamptz not null,
  end_time timestamptz not null,
  was_extended boolean not null default false,
  tickets_used integer not null default 0 check (tickets_used >= 0),
  status public.booking_status not null default 'reserved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  check (
    (booking_type = 'group' and captain_id = student_id)
    or (booking_type = 'solo' and captain_id is null)
  )
);

create table if not exists public.booking_members (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  invite_status public.invite_status not null default 'pending',
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (booking_id, member_id)
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  plan public.subscription_plan not null default 'free',
  status public.subscription_status not null default 'active',
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_bundles (
  id uuid primary key default gen_random_uuid(),
  bundle_name text not null unique check (char_length(trim(bundle_name)) > 0),
  tickets_in_bundle integer not null check (tickets_in_bundle > 0),
  platform_price_cents integer not null check (platform_price_cents >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_ticket_balances (
  student_id uuid primary key references public.profiles (id) on delete cascade,
  tickets_remaining integer not null default 0 check (tickets_remaining >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ticket_transactions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  ticket_bundle_id uuid references public.ticket_bundles (id) on delete set null,
  booking_id uuid references public.bookings (id) on delete set null,
  transaction_type public.ticket_transaction_type not null,
  tickets_delta integer not null check (tickets_delta <> 0),
  balance_after integer not null check (balance_after >= 0),
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_spots_admin_owner_id on public.spots (admin_owner_id);
create index if not exists idx_spots_type_status on public.spots (spot_type, status);

create index if not exists idx_bookings_student_status on public.bookings (student_id, status);
create index if not exists idx_bookings_spot_start_time on public.bookings (spot_id, start_time);
create index if not exists idx_booking_members_member_status on public.booking_members (member_id, invite_status);

create index if not exists idx_subscriptions_student_status on public.subscriptions (student_id, status);
create unique index if not exists uq_subscriptions_single_current
on public.subscriptions (student_id)
where status in ('active', 'trialing', 'past_due');

create index if not exists idx_ticket_transactions_student_created_at
on public.ticket_transactions (student_id, created_at desc);

-- RLS is intentionally deferred to the policy-focused issue so access behavior
-- does not change until student/admin policies are implemented end-to-end.

-- Reuse shared updated_at trigger function defined in initial profile migration.
drop trigger if exists spots_set_updated_at on public.spots;
create trigger spots_set_updated_at
before update on public.spots
for each row
execute function public.set_updated_at();

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
before update on public.bookings
for each row
execute function public.set_updated_at();

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row
execute function public.set_updated_at();

drop trigger if exists ticket_bundles_set_updated_at on public.ticket_bundles;
create trigger ticket_bundles_set_updated_at
before update on public.ticket_bundles
for each row
execute function public.set_updated_at();

drop trigger if exists student_ticket_balances_set_updated_at on public.student_ticket_balances;
create trigger student_ticket_balances_set_updated_at
before update on public.student_ticket_balances
for each row
execute function public.set_updated_at();

-- Seed baseline bundles for extension tickets.
insert into public.ticket_bundles (bundle_name, tickets_in_bundle, platform_price_cents)
select 'Starter Bundle', 10, 500
where not exists (
  select 1 from public.ticket_bundles where bundle_name = 'Starter Bundle'
);

insert into public.ticket_bundles (bundle_name, tickets_in_bundle, platform_price_cents)
select 'Pro Bundle', 25, 1100
where not exists (
  select 1 from public.ticket_bundles where bundle_name = 'Pro Bundle'
);

-- Optional seed spots if an admin profile already exists.
with admin_profile as (
  select id
  from public.profiles
  where role = 'admin'
  order by created_at asc
  limit 1
)
insert into public.spots (
  admin_owner_id,
  title,
  location,
  capacity,
  spot_type,
  restrictions,
  extension_allowed,
  extension_ticket_cost,
  open_from,
  open_until,
  status
)
select
  admin_profile.id,
  'North Library Quiet Zone',
  'North Campus Library - Level 2',
  4,
  'standard',
  array['silent-zone'],
  true,
  2,
  '08:00',
  '21:00',
  'available'
from admin_profile
where not exists (
  select 1 from public.spots where title = 'North Library Quiet Zone'
);

with admin_profile as (
  select id
  from public.profiles
  where role = 'admin'
  order by created_at asc
  limit 1
)
insert into public.spots (
  admin_owner_id,
  title,
  location,
  capacity,
  spot_type,
  experience_features,
  restrictions,
  extension_allowed,
  extension_ticket_cost,
  open_from,
  open_until,
  status
)
select
  admin_profile.id,
  'Innovation Lounge Premium Pod',
  'Innovation Building - Floor 3',
  6,
  'premium',
  array['coffee', 'snacks', 'power-outlets'],
  array['premium-membership-required'],
  true,
  4,
  '09:00',
  '20:00',
  'available'
from admin_profile
where not exists (
  select 1 from public.spots where title = 'Innovation Lounge Premium Pod'
);
