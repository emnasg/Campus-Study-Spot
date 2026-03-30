# Issue Log: #46 - Enforce Baseline Student/Admin Policies

## Summary
Implemented baseline RLS and role policies for Sprint 3.3 so student and admin actions are restricted at the database layer, with route-level handling to surface policy denials as `403` responses.

## Scope Completed
- Enabled RLS for all core domain tables introduced in issue 44.
- Added student-owned and admin-only policies across spots, bookings, booking members, subscriptions, tickets, and transactions.
- Aligned legacy `example_items` admin-read policy to `public.is_admin()`.
- Added explicit API handling for RLS denial errors (`code = 42501`) to return `403` instead of `500`.
- Added policy smoke-test SQL for table state, policy inventory, and allow/deny validation steps.
- Added route tests for policy-denied writes on spots and bookings.

## Files Added
- `supabase/migrations/20260326170000_enforce_baseline_student_admin_policies.sql`
- `supabase/tests/issue-46-rls-baseline-policy-smoke-test.sql`
- `docs/issue-logs/issue-46-enforce-baseline-student-admin-policies.md`
- `lib/supabase/rls.ts`

## Files Updated
- `app/api/spots/route.ts`
- `app/api/spots/[id]/route.ts`
- `app/api/bookings/route.ts`
- `app/api/subscriptions/route.ts`
- `app/api/tickets/bundles/route.ts`
- `app/api/tickets/balances/route.ts`
- `__tests__/api.spots.route.test.ts`
- `__tests__/api.bookings.route.test.ts`

## Acceptance Criteria Mapping
- Student write actions are restricted to student-owned resources: Done (bookings + booking member ownership/captain checks).
- Admin-only operations require admin role: Done (write policies for spots/subscriptions/ticket tables + helper policy checks).
- Allow/deny policy tests pass: Done (issue-46 SQL smoke test + route-level forbidden-path tests).

## Notes
- Route-level role checks remain in place (defense in depth).
- RLS-denied operations now log structured details for debugging and return `403` responses to clients.
