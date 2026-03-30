-- Issue #46 RLS smoke tests (run in Supabase SQL editor)

-- 1) Confirm RLS is enabled for all core sprint-3 tables.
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

-- 2) Confirm policies exist for each table.
select tablename, policyname, cmd
from pg_policies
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
order by tablename, policyname;

-- 3) Manual allow/deny checks (replace UUID values).
--    Run these in separate SQL editor tabs as needed.

-- -----------------------------------------------------------------------------
-- STUDENT CONTEXT EXAMPLE
-- -----------------------------------------------------------------------------
-- begin;
-- set local role authenticated;
-- select set_config('request.jwt.claim.sub', 'STUDENT_UUID', true);
--
-- -- Expected: can read own bookings, cannot read another student's bookings.
-- select id, student_id from public.bookings where student_id = auth.uid();
-- select id, student_id from public.bookings where student_id <> auth.uid();
--
-- -- Expected: cannot create spot (admin-only write).
-- insert into public.spots (
--   admin_owner_id, title, location, capacity, spot_type,
--   extension_allowed, extension_ticket_cost, open_from, open_until
-- ) values (
--   auth.uid(), 'Denied Spot Write', 'Student Attempt', 2, 'standard',
--   false, 0, '08:00', '18:00'
-- );
-- rollback;

-- -----------------------------------------------------------------------------
-- ADMIN CONTEXT EXAMPLE
-- -----------------------------------------------------------------------------
-- begin;
-- set local role authenticated;
-- select set_config('request.jwt.claim.sub', 'ADMIN_UUID', true);
--
-- -- Precondition: profile role for ADMIN_UUID is admin.
-- -- select id, role from public.profiles where id = 'ADMIN_UUID';
--
-- -- Expected: admin can insert/update ticket bundles.
-- insert into public.ticket_bundles (bundle_name, tickets_in_bundle, platform_price_cents)
-- values ('Admin Test Bundle', 15, 750);
--
-- update public.ticket_bundles
-- set platform_price_cents = 800
-- where bundle_name = 'Admin Test Bundle';
-- rollback;

-- -----------------------------------------------------------------------------
-- BOOKING MEMBER REASSIGNMENT DENY CHECK (NON-ADMIN)
-- -----------------------------------------------------------------------------
-- begin;
-- set local role authenticated;
-- select set_config('request.jwt.claim.sub', 'MEMBER_UUID', true);
--
-- -- Expected: member can update own invite_status only, but cannot reassign
-- -- booking_id/member_id identity fields to another booking/member pair.
-- update public.booking_members
-- set invite_status = 'approved'
-- where booking_id = 'OWN_BOOKING_UUID' and member_id = auth.uid();
--
-- -- Expected: denied with 42501.
-- update public.booking_members
-- set booking_id = 'SOME_OTHER_BOOKING_UUID'
-- where booking_id = 'OWN_BOOKING_UUID' and member_id = auth.uid();
-- rollback;

-- 4) Debugging helper queries for policy failures.
-- select * from pg_policies where schemaname = 'public' order by tablename, policyname;
-- select auth.uid(), public.is_admin();
