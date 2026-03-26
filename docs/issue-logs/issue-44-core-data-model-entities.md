# Issue Log: #44 - Finalize Core Data Model Entities

## Summary
Implemented the core schema entities needed by the Campus Study Spot Finder UX model for spots, bookings, subscriptions, and ticketing.

## Scope Completed
- Added domain enums for spot, booking, subscription, and ticket states.
- Added core tables:
  - `public.spots`
  - `public.bookings`
  - `public.booking_members`
  - `public.subscriptions`
  - `public.ticket_bundles`
  - `public.student_ticket_balances`
  - `public.ticket_transactions`
- Added indexes for common lookup/query paths.
- Deferred RLS enablement to the baseline policy issue so access behavior changes land in one focused policy migration.
- Tightened booking invariants so group bookings require `captain_id = student_id`.
- Enforced unique `bundle_name` to keep ticket bundle seed identifiers stable.
- Seeded baseline ticket bundles.
- Added optional seed inserts for one standard spot and one premium spot when an admin profile exists.
- Added SQL smoke checks for schema validation.

## Files Added
- `supabase/migrations/20260326131500_finalize_core_data_model_entities.sql`
- `supabase/tests/issue-44-core-data-model-smoke-test.sql`
- `docs/issue-logs/issue-44-core-data-model-entities.md`

## UX Alignment Notes
The schema aligns to the finalized IA and pricing model documents:
- Spot model supports standard and premium classification, restrictions, premium experience features, and extension ticket cost.
- Booking model supports solo/group booking, captain flow, pending approval state, and extension ticket tracking.
- Subscription model supports Free/Premium plan state tracking.
- Ticket model supports bundle pricing, user balances, and transaction history.

## Requirement Alignment Notes
- Requirement 2 (BaaS + Database): expanded persistent schema to support product core operations.
- Requirement 3 (Freemium + Payment readiness): added subscription and ticket data structures required for free/premium gating and extension logic.
- Requirement 7 (Project idea implementation): added core booking-domain entities for study spot discovery and booking flows.

## Follow-Up
- Implement RLS policies for student/admin action boundaries in the policy-focused issue.
- Align API contracts and shared TypeScript contracts in the API-contract issue.
