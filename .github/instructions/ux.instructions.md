---
description: "Use when designing or implementing frontend UX behavior, accessibility, transitions, loading/empty/error states, navigation interactions, and responsive patterns for app pages, components, stories, layouts, user flows, navigation, and any UI that students or admins interact with."

applyTo: 'app/**/*.tsx,app/**/*.jsx,components/**/*.tsx,components/**/*.jsx,stories/**'
---

# UX Instructions

| Library | Context7 ID |
|---|---|
| Next.js | `/vercel/next.js` |
| Tailwind CSS | `/tailwindlabs/tailwindcss` |
| Framer Motion | `/framer/motion` |
| shadcn/ui | `/shadcn-ui/ui` |
| React | `/facebook/react` |

## Context7 requirement
- Context7 is mandatory before generating UX-related code that depends on the
  libraries listed above.
- If a Context7 request fails, retry automatically with this policy:
  1. Up to 3 attempts total.
  2. Exponential backoff delays of 1s, 2s, and 4s.
  3. Retry transient failures only (timeouts, network errors, 5xx, and rate
     limits).
  4. For 401/403 auth failures, retry at most once, then report the auth
     failure and continue with repository-local evidence.
- Report whether Context7 was attempted, how many retries were used, and why
  fallback behavior was used when docs remain unavailable.

## Scope
- Governs UX behavior, state handling, interaction patterns, and accessibility outcomes.
- Keep framework and component architecture rules in `frontend.instructions.md`.

## Rule priority
- `MUST`: non-negotiable requirement.
- `SHOULD`: strong default; allow exceptions only with a documented reason.
- `MAY`: optional enhancement.
- If rules conflict, prioritize accessibility and user safety, then performance, then visual polish.

## General principles
- Prefer plain, action-oriented copy.
- Every interactive element needs a visible focus state (`focus-visible:`).
- Prevent layout shift with skeletons or reserved space.

## Navigation and information architecture
- The app has two dashboards: **Student Dashboard** and **Admin Dashboard**. Never mix concerns between them.
- Student top-level nav: Home, Browse Spots, My Bookings, Pricing.
- Admin top-level nav: Post Spot, My Posted Spots, Spot Policies, Spot Analytics.
- Always refer to `UX/information-architecture.md` before adding, moving, or renaming any navigation item or route.
- Route structure must reflect the IA — do not invent routes that aren't represented there.

## User roles
- Two roles exist: **Student** and **Admin**. Always refer to `UX/personas.md` before designing role-specific UI.
- Never surface admin controls to students or student-specific UI to admins.
- Premium vs Free student states are distinct — always make plan status visible and actionable where relevant.

## Tone and copy
- Always refer to `ux/brand-strategy.md` before writing any UI copy, empty states, error messages, or onboarding text.
- Copy must reflect the brand voice — plain, direct, and student-friendly.
- Avoid institutional or bureaucratic language. This is a utility, not a form.

## Pain points
- Always refer to `UX/painpoints.md` before choosing a UX pattern for booking, filtering, or navigation flows.
- Do not introduce patterns that add steps, obscure spot availability, or create confusion around booking status.

## Premium and pricing flows
- Always refer to `UX/pricing-model.md` before generating any UI for plan upgrades, ticket purchase, or booking extensions.
- Premium upgrade prompts must appear contextually — only when a student attempts to book a premium spot.
- Ticket cost must be shown before deduction — never deduct silently.
- Free vs Premium plan state and ticket balance must be clearly visible in Profile subscription details.

## Booking flows
- Solo booking: select spot → set date/time → confirm.
- Group booking: select spot → set date/time → captain adds members → pending until one member approves.
- Group minimum is 2 members (captain + one approver). Never allow a group booking with only the captain.
- Booking status must always be visible and unambiguous: Available, Pending Approval, Reserved, In Use.

## Spot states
Show these four states clearly and consistently across all spot list and detail views:
- **Available** — can be booked now or scheduled.
- **Pending Approval** — group booking awaiting required member confirmation.
- **Reserved** — confirmed future booking.
- **In Use** — currently active session.

## Dark / light mode
- Default to `prefers-color-scheme` on first visit.
- Manual override only through `theme-toggle.jsx`.
- Persist preference as `localStorage['theme-preference']`.
- Apply theme using `<html data-theme="...">` and `globals.css` CSS variables.
- Do not duplicate theme state in feature components.

## Page transitions
- Default to View Transitions for route enter/exit.
- Use Framer Motion only for coordinated multi-element animation.
- Keep transitions non-blocking and under 300ms.
- If support/performance is an issue, use a simpler non-blocking fallback.

## Skeleton loading states
- Every async view needs a skeleton that matches final layout.
- Use skeletons for content regions; avoid raw spinners there.
- Trigger skeletons at route-segment Suspense boundaries, not leaf components.
- Use `--color-skeleton` so skeletons follow theme.

## Toast / snackbar notifications
- Route all transient notifications through the global toast queue.
- Support `success`, `error`, `warning`, `info`.
- Accessibility: `role="status"` for success/info, `role="alert"` for error/warning.
- Auto-dismiss success/info after 5s; errors require manual dismissal.
- Toasts must stack/queue without overlap.

## Modals and dialogs
- Use the shared modal component; no ad-hoc dialog implementations.
- Required: focus trap, `Escape` close, body scroll lock, restore focus to trigger.
- Use `<dialog>` or `role="dialog"` + `aria-modal="true"` + labeled title.
- Confirm destructive actions in a modal before execution.

## Drawer / side-panel
- Use the shared drawer for mobile nav and detail panels.
- Implement in React (no third-party animation libs by default).
- Required: focus trap, `Escape` close, body scroll lock.
- Mobile: replaces sidebar nav. Desktop: detail/context panel only.
- If third-party primitives are required for accessibility parity, prefer shadcn/ui and document why in the PR.

## Onboarding flow
- Show a dismissible step-by-step tour on first login.
- Persist completion as `localStorage['onboarding_complete']`.
- Allow replay from settings.
- Highlight targets with overlay + pointer without blocking the target.

## Empty states
- Every empty data/list view needs a purpose-built empty state.
- Include illustration, plain-language message, and one primary CTA.
- Avoid blank regions, raw "No results", or generic fallback text.
- Keep empty states distinct from loading and error states.

## Command palette
- Trigger with `⌘K` (Mac) and `Ctrl+K` (Windows/Linux).
- Use `cmdk` unless a custom implementation is explicitly requested.
- Include navigation, common tasks, and theme toggle commands.
- Must be fully keyboard navigable and close on `Escape` or outside click.
- Announce results via `aria-live="polite"`.

## Breadcrumb navigation
- Show breadcrumbs on inner pages (depth >= 2), not the root dashboard.
- Derive from route hierarchy via `usePathname`.
- Use `<nav aria-label="Breadcrumb">` + `<ol>` and `aria-current="page"` on the last item.
- On mobile, truncate long trails but keep at least root + current page.

## Interactive data table
- Support sortable columns, column visibility toggles, inline row actions, and keyboard navigation.
- Keyboard: `Tab` between interactive cells, `Enter`/`Space` for row actions.
- Expose sort state with `aria-sort` on headers.
- Persist column visibility per table instance in `localStorage` with a stable table ID.
- Default to cursor pagination; use infinite scroll only for feed contexts.

## Infinite scroll
- Use cursor-based infinite scroll (not offset) for feed views.
- Implement with `IntersectionObserver` on a bottom sentinel.
- Show a skeleton row while loading the next page.
- Add a Back to top affordance after roughly two pages of scroll.
- Show a clear end-of-feed message.

## Loading & error states
- Every data-fetching component must define loading, error, and success states.
- Error copy should explain what happened and what to do next.
- Do not render partial UI without defined state handling.

## Accessibility
- Use descriptive `alt` text for meaningful images; decorative images use `alt=""`.
- Ensure keyboard navigation for all interactive controls; add ARIA labels when visible labels are insufficient.
- Do not rely on color alone for meaning.
- Contrast minimums: 4.5:1 body text, 3:1 large text/UI components.

## Responsiveness
- Mobile-first: start with small screens, enhance with `md:` and `lg:`.
- Keep touch targets at least 44x44px.

## Forms
- Validate inline on blur, not only on submit.
- Disable submit while requests are in flight and show loading feedback.
- Do not clear form values after failed submission.

## Typography and layout style
- The visual style is **Swiss / International Typography** — structured, minimal,
  neutral. No decorative elements, no ornamental type treatments.
- All text defaults to **left-aligned**. Never use center alignment for body text,
  lists, or navigation. Center only short isolated labels where layout demands it.
- Headlines must always use **tight tracking** (`tracking-tight` or
  `tracking-tighter`). Loose or default tracking on headings is not permitted.
- Let whitespace and typographic hierarchy do the work — not size alone.
  Use weight and tracking to create contrast between heading levels.