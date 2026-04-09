# Pricing Model

## Pricing Principles

- Core app usage is free.
- Payment is limited to upgrading from Free to Premium and buying or using tickets for booking extensions.
- Rules are transparent and easy to explain.

## Free-By-Default Scope

The following are always free:
- Browse spot listings.
- View spot details, restrictions, and status.
- Book standard spots.
- View and manage booking history from the My Bookings history tab.

## Premium Access

Premium spots require an active subscription.

Available plans:
- Free plan
- Premium plan

Operational note:
- Premium subscription grants access to premium spots and premium services, but users must still reserve date/time because spots are shared resources.

Upgrade path:
- All users start on the Free plan.
- Users upgrade to Premium when they want access to premium spots.

## Extension Tickets

Booking extensions still cost tickets.

Extension rule:
- Students use tickets when extending an active booking.
- Extension ticket cost is tied to the spot's rules.

Pricing control split:
- Platform sets ticket bundle pricing.
- Admin sets the ticket cost required to extend a specific spot.

## Admin Configurable Pricing Inputs

Admins can configure:
- Spot type: standard or premium.
- Premium experience features attached to a premium spot.
- Extension allowed: yes or no.
- Extension ticket cost per spot.

Admins cannot configure:
- Free plan access rules.
- Premium subscription price.
- Ticket bundle pricing.

## User Billing Experience

Student billing/profile should show:
- Current plan status: Free or Premium.
- Upgrade option from Free to Premium.
- Premium access status for premium spot booking.
- Ticket balance.
- Ticket purchase history.

Navigation note:
- Pricing is the student top-level entry point for upgrades.
- Plan and ticket details are surfaced in Profile subscription details.

Admin billing page is not required.

## Rules Matrix

| Scenario | Free | Paid | Notes |
|---|---|---|---|
| Book standard spot | Yes | No | Subject to normal booking rules |
| Book premium spot | No | Yes | Requires active Premium subscription |
| Access premium services | No | Yes | Included with Premium plan |
| Extend booking when allowed | No | Yes (tickets) | Requires enough tickets for that spot |
| View booking history (My Bookings history tab) | Yes | No | Always available to students |

## Group Booking Rule Impact On Pricing

Group booking rule:
- Group must have at least 2 members (captain + one approver).

Pricing impact:
- Group validation is an anti-abuse rule and does not itself add pricing.
- If a booking is extended, ticket deduction still applies based on the spot's extension ticket cost.

## Open Pricing Decisions (If Needed)

- Premium plan price point.
- Ticket bundle pricing structure.
