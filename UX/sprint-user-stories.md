# Sprint User Stories (Task Creation Ready)

This document captures sprint user stories aligned to the finalized product model.

## Sprint 1 - Setup + Workflow Lock-In (Completed)

Status: Completed.

## Sprint 2 - BaaS Foundation (Completed)

Status: Completed.

## Sprint 3 - Core Data Model Alignment

### Story 3.1
As a developer, I want finalized database entities for spots, bookings, subscriptions, ticket bundles, and ticket balances so backend and frontend work from one contract.

Acceptance criteria:
- Required migrations for final entities are applied.
- Seed data includes both standard and premium spots.
- Shared type definitions compile against the current schema.

### Story 3.2
As a frontend developer, I want API contracts aligned to the final model so UI integrations are stable.

Acceptance criteria:
- Shared types include booking type, pending approval fields, subscription fields, and ticket fields.
- API client request and response shapes match backend contracts.
- Contract smoke tests pass.

### Story 3.3
As a platform owner, I want baseline role policies so students and admins can perform only allowed actions.

Acceptance criteria:
- Student write actions are restricted to student-owned resources.
- Admin write actions require admin role.
- Policy tests cover forbidden paths.

## Sprint 4 - Browse MVP (Final Model)

### Story 4.1
As a student, I want to browse spots with clear standard and premium labels so I can decide quickly.

Acceptance criteria:
- Spot cards display spot type, status, restrictions, and experience features.
- Empty, loading, and error states are implemented.
- List and detail labels are consistent.

### Story 4.2
As a student, I want detailed spot information so I understand rules before booking.

Acceptance criteria:
- Spot detail page includes open window, restrictions, and premium experience features.
- Invalid spot IDs show a clear error state.
- Status representation matches list view.

### Story 4.3
As a student, I want filter controls so I can narrow options by my needs.

Acceptance criteria:
- Time/type/restriction filters are functional.
- Filter state can be reset.
- URL query sync works.

## Sprint 5 - Auth + Role Foundations

### Story 5.1
As a student, I want signup/login/logout so I can access personalized booking features.

Acceptance criteria:
- Auth flows succeed and persist across refresh.
- Auth failures render clear messages.
- Protected pages are blocked for guests.

### Story 5.2
As the system, I want profile rows created on first login so booking and billing features have required user data.

Acceptance criteria:
- Profile row auto-creation occurs at first auth.
- Duplicate profiles are prevented.
- Failure path is logged and handled.

### Story 5.3
As a product owner, I want role-aware route protection so student and admin experiences remain separated.

Acceptance criteria:
- Non-admin users cannot access admin routes.
- Guests cannot access protected student routes.
- Redirect tests pass.

## Sprint 6 - Booking Engine (Solo + Group Captain Flow)

### Story 6.1
As a student, I want to book by selecting date/time and booking type (solo or group) so booking is simple.

Acceptance criteria:
- Booking form asks for date/time and solo/group only.
- Solo booking confirms directly when valid.
- Booking appears in My Bookings.

### Story 6.2
As a captain, I want to invite members to a group booking so group booking is verified and fair.

Acceptance criteria:
- Captain can add invited members.
- Group booking enters pending approval state.
- Booking finalizes after one invited member approves.

### Story 6.3
As the system, I want to enforce group minimum rules so solo users cannot monopolize group flow.

Acceptance criteria:
- Group minimum is 2 total members (captain + one approver).
- Group booking remains pending without required approval.
- Pending booking expires at configured deadline and releases availability.

## Sprint 7 - Free To Premium Upgrade

### Story 7.1
As a student, I want a clear upgrade path from Free to Premium so I can unlock premium spots when I need them.

Acceptance criteria:
- Free and Premium plan options are clearly presented.
- Upgrade to Premium succeeds and persists.
- Upgrade failures are handled with clear messaging.

### Story 7.2
As a Premium student, I want to see my current plan status so I know whether I can access premium spots.

Acceptance criteria:
- Current plan status is visible in dashboard/profile.
- Premium booking eligibility is clearly indicated.
- Plan status stays accurate across refresh and re-login.

### Story 7.3
As the system, I want premium booking entitlement checks so premium access rules are enforced consistently.

Acceptance criteria:
- Unsubscribed users cannot finalize premium bookings.
- Premium users can finalize premium bookings.
- Entitlement tests cover allow/deny paths.

## Sprint 8 - Premium Access + Extension Tickets

### Story 8.1
As a student, I want premium spots to clearly explain what extra services are included so I understand the value of upgrading.

Acceptance criteria:
- Premium spots display their included premium services.
- Standard and premium spot differences are easy to compare.
- Premium labels are consistent across list and detail views.

### Story 8.2
As a student on the Free plan, I want clear prompts to upgrade when I try to book a premium spot so the restriction is easy to understand.

Acceptance criteria:
- Free users are blocked from premium booking confirmation.
- Upgrade prompt appears at the right point in the booking flow.
- Messaging explains that Premium is required for premium spots.

### Story 8.3
As a student with an active booking, I want to extend my session using tickets so I can continue working without restarting the booking process.

Acceptance criteria:
- Extension cost is shown before confirmation.
- Ticket balance is validated before extension succeeds.
- Successful extension deducts the required tickets and updates the booking.

### Story 8.4
As an admin, I want to mark spots as standard or premium, define premium features, and set extension ticket cost so students understand what Premium unlocks and what extensions require.

Acceptance criteria:
- Admin can assign valid spot type values.
- Premium feature fields are editable and saved correctly.
- Extension ticket cost is editable for eligible spots.
- Updated spot type, features, and extension rules appear in student-facing views.

## Sprint 9 - Admin Product Ops

### Story 9.1
As an admin, I want to create and edit spots so I can manage spot inventory.

Acceptance criteria:
- Admin CRUD works for owned spots.
- Audit fields track creator/updater.
- Non-admin access is blocked.

### Story 9.2
As an admin, I want to define premium experience features and restrictions so students understand expectations.

Acceptance criteria:
- Feature and restriction tags are editable.
- Spot detail renders configured tags.
- Invalid or empty input is handled.

### Story 9.3
As an admin, I want to set open windows for spots so access remains controlled.

Acceptance criteria:
- Open window validation is enforced.
- Booking attempts outside open windows are blocked.

## Sprint 10 - AI + Hardening

### Story 10.1
As a student, I want AI spot recommendations so I can choose suitable spots faster.

Acceptance criteria:
- Recommendation endpoint returns structured outputs.
- Recommendation panel displays results clearly.
- Fallback state appears when AI is unavailable.

### Story 10.2
As a platform owner, I want guardrails and rate limiting for AI so usage remains safe and stable.

Acceptance criteria:
- Request throttling is enforced.
- Input/context sanitization is applied.
- Abuse/error events are logged.

### Story 10.3
As QA, I want regression coverage for core flows so release risk is reduced.

Acceptance criteria:
- Integration tests cover auth, browse, booking, upgrade, extension tickets, and admin flows.
- Accessibility checks pass on critical pages.
- Permission/security checks pass.

## Sprint 11 - Final QA + Release

### Story 11.1
As a release team, I want a bug-bash triage process so critical defects are fixed before demo.

Acceptance criteria:
- Bugs are triaged by severity.
- Critical/high issues are resolved or mitigated.
- Retest status is documented.

### Story 11.2
As a project team, I want complete documentation and demo assets so the final presentation is smooth.

Acceptance criteria:
- Docs are current and match implemented behavior.
- Demo script includes primary and fallback paths.
- Screenshots and visual artifacts are ready.

### Story 11.3
As maintainers, I want a release candidate checklist so launch readiness is controlled.

Acceptance criteria:
- Final regression checklist is complete.
- Contingency and rollback notes are documented.
- Release candidate is approved for presentation.
