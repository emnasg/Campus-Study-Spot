# Sprint Task Issue Drafts (Sprints 3-5)

This document follows the Sprint Task template in `.github/ISSUE_TEMPLATE/sprint_task.md`.
Use each section below as a copy-paste issue body.

---

## [TASK] Finalize Core Data Model Entities

## Task Description

Create and validate finalized schema entities for spots, bookings, subscriptions, ticket bundles, and student ticket balances so backend and frontend share one stable model.

## Sprint

Sprint #: 3

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [ ] L (large - several days)
- [x] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Migrations create required entities and fields for the finalized model.
- [ ] Seed data includes valid standard and premium spot records.
- [ ] Schema migration runs cleanly in CI and local dev.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Include tables/fields for booking captain flow and pending approval status.
- Include subscription and ticket-balance core fields used by Sprint 7-8.
- Coordinate migration naming and rollback scripts.

---

## [TASK] Align API Contracts And Shared Types

## Task Description

Update backend API payloads and frontend shared models so both layers are aligned to the finalized data model.

## Sprint

Sprint #: 3

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Shared types include booking type, pending approval metadata, subscription fields, and ticket fields.
- [ ] API request/response payloads are consistent across backend and frontend.
- [ ] Contract tests pass for spots, bookings, subscriptions, and tickets endpoints.

## Related Feature / Epic

Related to: #___

## Additional Notes

- This task depends on the core migration task in Sprint 3.
- Add guardrails for missing or legacy fields.

---

## [TASK] Enforce Baseline Student/Admin Policies

## Task Description

Implement and validate baseline role policies so student and admin actions are correctly restricted.

## Sprint

Sprint #: 3

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Student write actions are restricted to student-owned resources.
- [ ] Admin-only operations require admin role.
- [ ] Allow/deny policy tests pass.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Validate RLS and route-level checks together.
- Capture policy failure logs for debugging.

---

## [TASK] Build Spot List Surface (Browse MVP)

## Task Description

Implement spot list API and UI rendering for standard/premium spot discovery with stable state handling.

## Sprint

Sprint #: 4

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] List API and UI show spot type, status, restrictions, and feature tags.
- [ ] Empty/loading/error states are implemented.
- [ ] Labels are consistent with detail page terminology.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Keep naming aligned with UX docs: standard, premium, pending approval.

---

## [TASK] Build Spot Detail Surface (Browse MVP)

## Task Description

Implement spot detail API + UI to display complete booking-relevant information for each spot.

## Sprint

Sprint #: 4

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Detail page shows open windows, restrictions, and premium experience features.
- [ ] Invalid spot IDs show a clear, test-covered error state.
- [ ] Status labels match list behavior.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Include deep-link handling for direct URL access.

---

## [TASK] Implement Browse Filters + URL Sync

## Task Description

Add time/type/restriction filtering and URL query-state sync for the browse experience.

## Sprint

Sprint #: 4

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Filters apply correctly to list results.
- [ ] Filter reset works.
- [ ] URL query sync supports refresh/share and is test-covered.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Validate behavior across mobile and desktop breakpoints.

---

## [TASK] Implement Signup/Login/Logout Flows

## Task Description

Implement authentication flows and session persistence for students.

## Sprint

Sprint #: 5

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Signup/login/logout flows succeed.
- [ ] Session persists after refresh.
- [ ] Auth errors render with clear user feedback.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Ensure auth state is reflected in navigation and protected views.

---

## [TASK] Auto-Provision User Profile Row

## Task Description

Create user profile rows on first authentication to support booking and billing features.

## Sprint

Sprint #: 5

## Size Estimate

- [ ] S (small - a few hours)
- [x] M (medium - a day or two)
- [ ] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Profile row is created on first successful auth.
- [ ] Duplicate profile creation is prevented.
- [ ] Failure path is handled and logged.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Keep profile provisioning idempotent.

---

## [TASK] Enforce Route Protection By Role

## Task Description

Apply route-level guards so student and admin surfaces are accessible only to correct roles.

## Sprint

Sprint #: 5

## Size Estimate

- [ ] S (small - a few hours)
- [ ] M (medium - a day or two)
- [x] L (large - several days)
- [ ] XL (extra large - needs to be broken down further)

## Acceptance Criteria

- [ ] Guests are blocked from protected student routes.
- [ ] Non-admin users are blocked from admin routes.
- [ ] Redirect behavior is tested and stable.

## Related Feature / Epic

Related to: #___

## Additional Notes

- Test both middleware/server-side protection and client-side UX feedback.
