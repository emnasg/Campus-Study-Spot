-- Issue #44 smoke checks: core data model entities

-- 1) Verify new tables exist.
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'spots',
    'bookings',
    'booking_members',
    'subscriptions',
    'ticket_bundles',
    'student_ticket_balances',
    'ticket_transactions'
  )
order by tablename;

-- Note: RLS enablement/policies are intentionally deferred to the baseline
-- policy issue so access behavior can be introduced in one focused change.

-- 2) Verify enum types exist.
select t.typname as enum_name, e.enumlabel as enum_value
from pg_type t
join pg_enum e on t.oid = e.enumtypid
join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public'
  and t.typname in (
    'spot_type',
    'spot_status',
    'booking_type',
    'booking_status',
    'invite_status',
    'subscription_plan',
    'subscription_status',
    'ticket_transaction_type'
  )
order by t.typname, e.enumsortorder;

-- 3) Verify ticket bundles were seeded.
select bundle_name, tickets_in_bundle, platform_price_cents, is_active
from public.ticket_bundles
order by tickets_in_bundle;

-- 4) Verify at least one standard and one premium spot seed when an admin exists.
-- If you have no admin profile yet, this may return zero rows and is expected.
select spot_type, count(*) as total
from public.spots
group by spot_type
order by spot_type;

-- 5) Verify key indexes for core query paths.
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('spots', 'bookings', 'booking_members', 'subscriptions', 'ticket_transactions')
order by tablename, indexname;
