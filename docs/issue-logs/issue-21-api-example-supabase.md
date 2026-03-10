# Issue Log: #21 - Replace API Placeholder Data with Supabase

## Summary
Replaced in-memory data in `app/api/example/route.ts` with Supabase-backed queries.

## Scope Completed
- `GET /api/example` now reads from `public.example_items`
- `POST /api/example` now writes to Supabase
- Added request validation and retained structured error handling/status codes
- Removed hardcoded in-memory sample array from production path
- Added migration for `public.example_items` with RLS + policies

## Files Updated
- `app/api/example/route.ts`
- `supabase/migrations/20260309204500_create_example_items_with_rls.sql`

## RLS Policy Approach
- Users can read only their own rows (`auth.uid() = user_id`)
- Users can insert only their own rows
- Admins can read all rows via `auth.jwt() ->> 'role' = 'admin'`

## Acceptance Criteria Mapping
- `app/api/example/route.ts` reads from Supabase table(s): Done
- POST writes to Supabase with validation: Done
- Proper status codes and error handling are retained: Done
- No hardcoded sample array remains in production path: Done

## Security Notes
- No service role key used in client-side code
- API requires authenticated user for GET/POST operations
