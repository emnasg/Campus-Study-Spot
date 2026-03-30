# Issue Log: #45 — Align API Contracts and Shared Types

## Summary

Defined and implemented the full API contract surface for the Campus Study Spot domain. All route request/response shapes are now aligned with the domain types added in issue #44, validated by Zod, and documented in `docs/api-routes.md`.

---

## Problem

After issue #44 merged the core data model (7 tables, full domain types in `types/index.ts`), no API routes existed that consumed those types. Frontend integrations had no stable contract to code against, and the API surface was limited to the legacy `example` route.

---

## What Was Implemented

### New API Routes

| Route | Methods | Role |
|---|---|---|
| `app/api/spots/route.ts` | `GET`, `POST` | GET: any authenticated user; POST: admin only |
| `app/api/spots/[id]/route.ts` | `GET` | Any authenticated user |
| `app/api/bookings/route.ts` | `GET`, `POST` | Authenticated student |
| `app/api/subscriptions/route.ts` | `GET` | Authenticated student |
| `app/api/tickets/bundles/route.ts` | `GET` | Authenticated student |
| `app/api/tickets/balances/route.ts` | `GET` | Authenticated student |

### Tests

New contract test files (23 total tests, all passing):
- `__tests__/api.spots.route.test.ts` — 6 tests (401, 200 list, 401/403 POST, 400 validation, 201 admin create)
- `__tests__/api.bookings.route.test.ts` — 6 tests (401, 200 list, 401/400/201 solo, 201 group pending_approval)
- `__tests__/api.subscriptions.route.test.ts` — 3 tests (401, 200 premium, 200 null free plan)
- `__tests__/api.tickets.route.test.ts` — 5 tests (401/200 bundles, 401/200/200-zero-balance tickets)
- `__tests__/api.example.route.test.ts` — 3 tests (existing legacy route validation tests)

### Docs Updated

`docs/api-routes.md` extended with:
- Full domain route table (Spots, Bookings, Subscriptions, Tickets)
- Request body shapes for all write routes
- Booking type rule documentation (solo → reserved, group → pending_approval)
- Free plan null-data contract for subscriptions
- Zero-balance contract for ticket balances

---

## Key Decisions

### Camel/Snake Case Mapping
All DB rows use PostgreSQL snake_case convention. A `toX()` mapper function in each route file converts columns to the camelCase shapes defined in `types/index.ts`. This keeps the DB and frontend contracts cleanly separated.

### Solo vs Group Booking Status
Solo bookings are set to `reserved` on creation. Group bookings are set to `pending_approval` with `captain_id = student_id` (matching the constraint added in issue #44).

### Null Subscription = Free Plan
The subscriptions GET returns `{ data: null }` rather than 404 when no row exists. This is intentional: no subscription row is the normal state for free-plan students and should not be treated as an error.

### Zero-Balance Contract
The balances GET always returns a `StudentTicketBalance` shape with `ticketsRemaining: 0` even when no DB row exists. This simplifies frontend consumption (no null-check needed).

---

## Related

- builds on #44 (finalize core data model entities)
- RLS enforcement for these routes deferred to #46
