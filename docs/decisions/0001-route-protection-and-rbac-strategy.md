# ADR 0001: Route Protection and RBAC Strategy

## Context
Issue #19 requires protection for `/dashboard`, `/profile`, and `/admin` routes using Supabase session checks.
The team also needs a clear admin role strategy and defense in depth beyond proxy-only checks.

## Decision
1. Use `proxy.ts` as the first protection layer for route gating.
2. Require an authenticated Supabase user for `/dashboard` and `/profile`.
3. Require authenticated user + admin role for `/admin` routes.
4. Determine admin role from `app_metadata.role` (or a DB-backed role source); do not use `user_metadata` as an authoritative RBAC source.
5. Keep server-side page checks in protected Server Components as a second layer (defense in depth).

## Consequences
- Unauthenticated users are redirected to `/login` before protected pages load.
- Non-admin users attempting admin routes are redirected to `/dashboard`.
- Security posture improves because access checks exist in proxy and server-side page logic.
- Role management remains simple for sprint 1, but should move to a stricter long-term model backed by DB policies and admin workflows, with `app_metadata` and/or DB roles as the source of truth.

## Follow-up
- Add equivalent role/session checks in protected API routes and server actions.
- Standardize role source on `app_metadata.role` and/or a DB-backed role check once admin tooling is implemented.
- Add tests for route protection behavior across auth states.
