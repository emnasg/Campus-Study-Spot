# Information Architecture

## Scope And Positioning

This product is a utility layer for the existing NSCC study-space system.
It does not replace campus operations. It improves discoverability, booking speed,
and booking fairness with simple, transparent rules.

## User Roles (Not Personas)

Two roles exist in the system:

- Student: browse spots, book solo or group sessions, review active and historical bookings from My Bookings, upgrade from Free to Premium to access premium spots and premium services, and use tickets to extend eligible bookings.
- Admin: post and manage spots, set standard or premium type, define premium experience features, set restrictions, and configure extension eligibility and extension ticket cost.

Admins are not a single person. Any approved admin can create spots and manage the spots they posted.

---

## Monetization Summary

- App usage is free by default.
- Students start on the Free plan.
- Students upgrade to the Premium plan to book premium spots.
- Premium plan also unlocks premium services attached to premium spots.
- Booking extensions cost tickets when the spot allows extensions.

---

## IA: Top-Level Navigation

```mermaid
graph TD
	A[App Entry] --> B[Authentication]
	B --> C{Role}

	C -->|Student| D[Student Dashboard]
	C -->|Admin| E[Admin Dashboard]

	D --> D0[Home]
	D --> D1[Browse Spots]
	D --> D2[My Bookings]
	D --> D3[Pricing]

	E --> E1[Home]
	E --> E2[Post Spot]
	E --> E3[My Posted Spots]
	E --> E4[Spot Policies]
	E --> E5[Spot Analytics]
	E --> E6[Account Menu]
	E6 --> E61[Profile Settings]
	E6 --> E62[View as Student]
	E6 --> E63[Log Out]
```

---

## Student IA

```mermaid
graph LR
	S[Student Dashboard] --> S1[Spot List]
	S --> S2[My Bookings]
	S --> S3[Pricing]
	S --> S4[Profile Settings: Subscription Details]

	S1 --> S11[Filters: time, type, restrictions]
	S1 --> S12[Spot Details]
	S12 --> S13[Set Date And Time]
	S13 --> S14{Solo or Group}

	S14 -->|Solo| S15[Confirm Solo Booking]
	S14 -->|Group| S16[Captain Adds Members]
	S16 --> S17[Pending Until One Member Approves]
	S17 --> S18[Group Booking Finalized]

	S2 --> S20[Tabs: Active and History]
	S20 --> S21[Active Booking]
	S21 --> S22[View Booking Status]
	S21 --> S23{Extension Allowed}
	S23 -->|Yes| S24[Show Ticket Cost]
	S24 --> S25[Use Tickets To Extend]
	S20 --> S26[History Tab: Completed and Past Bookings]

	S3 --> S31[Upgrade to Premium]
	S4 --> S41[View Plan Status and Ticket Balance]
```

### Student Core Actions

1. View all spots with clear status and rules.
2. Set date/time and choose solo or group booking.
3. Group flow uses captain approval logic.
4. Group booking becomes valid after at least one invited member approves.
5. Hard rule: group minimum is 2 total members (captain plus one approver).
6. Upgrade from Free to Premium when premium access is needed.
7. Extend eligible bookings using tickets.
8. View complete booking history any time from the My Bookings history tab.

---

## Admin IA

```mermaid
graph LR
	A[Admin Dashboard] --> A1[Home]
	A --> A2[Post Spot]
	A --> A3[My Posted Spots]
	A --> A4[Spot Policies]
	A --> A5[Spot Analytics]
	A --> A6[Account Menu]
	A6 --> A61[Profile Settings]
	A6 --> A62[View as Student]
	A6 --> A63[Log Out]

	A2 --> A21[Set Name Location Capacity]
	A2 --> A22[Set Spot Type: Standard or Premium]
	A2 --> A23[Set Restrictions]
	A2 --> A24[Set Open Window]
	A2 --> A25[Set Premium Experience Features]

	A4 --> A41[Set Spot Type Rules]
	A4 --> A42[Set Premium Experience Features]
	A4 --> A43[Set Availability Rules]
	A4 --> A44[Set Extension Ticket Cost]

	A62 --> A7[Student Navigation Mode]
	A7 --> A70[Home]
	A7 --> A71[Browse Spots]
	A7 --> A72[My Bookings]
	A7 --> A73[Pricing]
	A7 --> A74[Go to Admin Dashboard]
```

### Admin Core Actions

1. Post a spot and classify it as standard or premium.
2. Define premium experience features (for example snacks, coffee, neck pillow, speaker).
3. Define restrictions per spot.
4. Set spot type rules for standard and premium spots.
5. Set spot open window and availability rules.
6. Set extension eligibility and extension ticket cost.
7. Manage premium experience features for premium spots.
8. Manage posted spots.
9. Switch to student navigation mode for wayfinding and flow validation.
10. Return from student mode to Admin Dashboard from account controls.

Note: admin has no billing page in this model.
Note: in student navigation mode, admin can browse student routes while keeping admin authorization.

---

## Booking And Approval Logic

```mermaid
flowchart TD
	B1[Select Spot] --> B2[Set Date And Time]
	B2 --> B3{Solo or Group}

	B3 -->|Solo| B4[Confirm Booking]

	B3 -->|Group| B5[Captain Adds Members]
	B5 --> B6[Booking Status: Pending Approval]
	B6 --> B7{One Invited Member Approves}
	B7 -->|Yes| B8[Group Booking Finalized]
	B7 -->|No| B9[Remain Pending Until Deadline]

	B4 --> B10[Saved To Booking History]
	B8 --> B10
```

### Approval Rules

- Group minimum is 2 members.
- Captain counts as first member.
- One invited member approval is required to finalize.
- Without one approval, booking stays pending.

---

## Premium Access Logic

```mermaid
flowchart TD
	E1[Student Selects Spot] --> E2{Spot Type}
	E2 -->|Standard| E3[Allow Booking]
	E2 -->|Premium| E4{Premium Plan Active}
	E4 -->|No| E5[Prompt Upgrade To Premium]
	E4 -->|Yes| E6[Allow Premium Booking]
```

---

## Extension Ticket Logic

```mermaid
flowchart TD
	X1[Student Has Active Booking] --> X2{Extension Allowed}
	X2 -->|No| X3[Show Not Extendable]
	X2 -->|Yes| X4[Read Spot Ticket Cost]
	X4 --> X5{Enough Tickets}
	X5 -->|No| X6[Prompt Ticket Purchase]
	X5 -->|Yes| X7[Deduct Tickets]
	X7 --> X8[Extend Booking]
```

---

## Spot States And Visibility

```mermaid
stateDiagram-v2
	[*] --> Available
	Available --> PendingApproval: group booking created
	PendingApproval --> Reserved: one member approves
	PendingApproval --> Available: approval deadline expires
	Available --> Reserved: solo booking created
	Reserved --> InUse: start time reached
	InUse --> Available: booking ends
	Reserved --> Available: canceled
```

### What Students See

- Available: can be booked now or scheduled.
- Pending approval: awaiting required member confirmation.
- Reserved: confirmed future booking.
- In use: currently active session.

---

## Spot Data Model (IA-Level)

```mermaid
classDiagram
	class Spot {
	  id
	  admin_owner_id
	  title
	  location
	  capacity
	  is_premium
	  experience_features[]
	  restrictions[]
	  extension_allowed
	  extension_ticket_cost
	  open_from
	  open_until
	  status
	}

	class Booking {
	  id
	  student_id
	  spot_id
	  booking_type
	  captain_id
	  invited_members[]
	  approved_members_count
	  approval_deadline
	  start_time
	  end_time
	  was_extended
	  tickets_used
	  status
	}

	class Subscription {
	  id
	  student_id
	  plan
	  status
	}

	class TicketBundle {
	  id
	  tickets_in_bundle
	  platform_price
	}

	class StudentTicketBalance {
	  student_id
	  tickets_remaining
	}
```

---

## End-To-End User Flows

### Student

```mermaid
graph TD
	S0[Login] --> S1[Browse Spot List]
	S1 --> S2[Set Date And Time]
	S2 --> S3{Solo or Group}
	S3 -->|Solo| S4[Confirm Solo Booking]
	S3 -->|Group| S5[Captain Adds Members]
	S5 --> S6[Pending Approval]
	S6 --> S7[One Member Approves]
	S7 --> S8[Group Booking Confirmed]
	S4 --> S9[Upgrade To Premium If Needed]
	S8 --> S9
	S9 --> S10{Need Extension}
	S10 -->|Yes| S11[Use Tickets To Extend]
	S10 -->|No| S12[My Bookings History Tab Updated]
	S11 --> S12
```

### Admin

```mermaid
graph TD
	A0[Login] --> A1[Admin Home]
	A1 --> A2[Post Spot]
	A2 --> A3[Set Standard or Premium]
	A3 --> A4[Set Features And Restrictions]
	A4 --> A5[Set Availability Rules]
	A5 --> A6[Set Premium Experience Features]
	A6 --> A7[Set Extension Ticket Cost]
	A7 --> A8[Set Open Window]
	A8 --> A9[Publish And Manage]
	A9 --> A10{Need Student Perspective}
	A10 -->|Yes| A11[Use Account Menu: View as Student]
	A11 --> A12[Browse Student Pages]
	A12 --> A13[Use Account Action: Go to Admin Dashboard]
	A10 -->|No| A14[Continue Admin Operations]
	A13 --> A14
```

---

## Open Decisions For Next UX Iteration

1. Pending approval expiration window for group bookings.
2. Premium upgrade messaging and purchase entry points.
3. Ticket bundle pricing and balance rules.
4. Cancellation policy and no-show handling.
5. Admin ownership permissions: own spots only or cross-admin edit rights.
