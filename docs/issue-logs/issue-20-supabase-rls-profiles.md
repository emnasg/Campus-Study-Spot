# Issue Log: #20 - Initial Tables and RLS Policies

## Summary
Implemented the initial `public.profiles` table (linked to `auth.users`) and Row Level Security policy baseline for Supabase.

## Scope Completed
- Created `public.profiles` table linked 1:1 to `auth.users`
- Enabled RLS on app data table (`public.profiles`)
- Added user-owned access policies for `select`, `insert`, `update`
- Added admin policy approach using `profiles.role = 'admin'`
- Added a smoke-test SQL checklist for policy verification

## Files Added
- `supabase/migrations/20260309193000_init_profiles_and_rls.sql`
- `supabase/tests/issue-20-rls-smoke-test.sql`

## Policy Approach
- User-owned policy uses `auth.uid() = profiles.id`
- Admin policy uses a `security definer` helper function `public.is_admin()`
- Authorization source is app table role (`profiles.role`), not user-editable metadata

## Acceptance Criteria Mapping
- `profiles` table exists and links to `auth.users`: Done
- RLS enabled on all app tables in this migration scope: Done (`public.profiles`)
- Policies implemented for user-owned data access: Done
- Admin access policy approach documented/tested: Done (migration + smoke test SQL)

## Security Notes
- Do not use service role key in client-side code
- Keep service role usage to trusted server-side contexts only
