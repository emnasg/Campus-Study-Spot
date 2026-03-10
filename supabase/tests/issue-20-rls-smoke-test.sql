-- Issue #20 RLS smoke tests (run in Supabase SQL editor as different roles)

-- 1) Confirm table + RLS state
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public' and tablename = 'profiles';

-- 2) Confirm policies exist
select policyname, permissive, roles, cmd
from pg_policies
where schemaname = 'public' and tablename = 'profiles'
order by policyname;

-- 3) Verify profile auto-created for users after signup
-- Replace with a known auth user id from your project
-- select * from public.profiles where id = '00000000-0000-0000-0000-000000000000';

-- 4) Authenticated user expectations
-- - can select/update own profile row
-- - cannot select/update another user's row

-- 5) Admin expectations
-- Set a test admin (run with elevated SQL access only):
-- update public.profiles set role = 'admin' where id = 'ADMIN_USER_UUID';
-- Admin should then be able to read/update all profile rows.

-- Security reminder: service role key must stay server-side only.
