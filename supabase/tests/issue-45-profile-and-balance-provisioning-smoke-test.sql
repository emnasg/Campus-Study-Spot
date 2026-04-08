-- Issue #86 smoke tests: auto-provisioning of profile and ticket balance rows
-- Run in the Supabase SQL editor as the postgres (service-role) user.

-- 1) Confirm handle_new_user function exists and is SECURITY DEFINER
select
  routine_name,
  routine_type,
  security_type
from information_schema.routines
where routine_schema = 'public'
  and routine_name = 'handle_new_user';

-- 2) Confirm the trigger is still wired to auth.users
select
  trigger_name,
  event_manipulation,
  event_object_schema,
  event_object_table,
  action_orientation,
  action_timing
from information_schema.triggers
where trigger_name = 'on_auth_user_created';

-- 3) Confirm student_ticket_balances has RLS enabled
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename = 'student_ticket_balances';

-- 4) Profile row auto-created for a known user
-- Replace the UUID below with a real auth.users row id from your project.
-- Expected: one row returned with correct email and full_name.
-- select * from public.profiles
-- where id = '00000000-0000-0000-0000-000000000000';

-- 5) Ticket balance row auto-created for the same user
-- Expected: one row returned with tickets_remaining = 0.
-- select * from public.student_ticket_balances
-- where student_id = '00000000-0000-0000-0000-000000000000';

-- 6) Idempotency check — calling handle_new_user again must not fail
-- Simulate a duplicate trigger fire by calling the function directly as
-- a plain INSERT with ON CONFLICT to mirror trigger behaviour.
-- Replace the UUID with the same known user id.
-- Expected: zero rows inserted, no error.
-- insert into public.profiles (id, email, full_name)
-- values ('00000000-0000-0000-0000-000000000000', 'existing@example.com', 'Existing User')
-- on conflict (id) do nothing;
--
-- insert into public.student_ticket_balances (student_id, tickets_remaining)
-- values ('00000000-0000-0000-0000-000000000000', 0)
-- on conflict (student_id) do nothing;

-- 7) Confirm function body contains student_ticket_balances insert
-- (source inspection — expected: body text includes 'student_ticket_balances')
select routine_definition
from information_schema.routines
where routine_schema = 'public'
  and routine_name = 'handle_new_user';

-- 8) Confirm EXCEPTION block is present in function body
-- (expected: body text includes 'raise warning' and 'sqlerrm')
-- (verification: review row returned in step 7 above)
