---
description: "Use when implementing or reviewing backend code: Next.js Route Handlers, API contracts, Zod validation, authorization, Supabase auth/data access, RLS policies, and SQL migrations."
applyTo: "app/api/**,lib/supabase/**,lib/auth/**,supabase/migrations/**,lib/openapi/**,__tests__/openapi.contract.test.ts,docs/api-routes.md"
---

# Backend Instructions

## Rule priority
- `MUST`: non-negotiable requirement.
- `SHOULD`: strong default; allow exceptions only with a documented reason.
- `MAY`: optional enhancement.
- If rules conflict, prioritize security and data integrity, then contract consistency, then developer ergonomics.

## Context7 library references
When generating backend code, use these exact Context7 IDs:

- Context7 is mandatory before generating backend code that depends on these
  libraries.
- If a Context7 request fails, retry automatically with this policy:
  1. Up to 3 attempts total.
  2. Exponential backoff delays of 1s, 2s, and 4s.
  3. Retry transient failures only (timeouts, network errors, 5xx, and rate
     limits).
  4. For 401/403 auth failures, retry at most once, then report the auth
     failure and continue with repository-local evidence.
- Report whether Context7 was attempted, how many retries were used, and why
  fallback behavior was used when docs remain unavailable.

| Library | Context7 ID |
|---|---|
| Next.js Route Handlers | `/vercel/next.js` |
| Supabase JS | `/supabase/supabase` |
| Supabase SSR | `/supabase/ssr` |
| Zod | `/colinhacks/zod` |

## Supabase MCP usage
- Use Supabase MCP for schema introspection, documentation lookup, query validation, and debugging.
- This workspace MCP is currently configured as read-only; do not assume write operations are available.
- For schema changes, author versioned SQL migrations in `supabase/migrations/`.

## API layer
- All API endpoints MUST be Next.js Route Handlers under `app/api/`.
- Use `NextRequest` and `NextResponse` from `next/server` for typed handlers and responses.
- Keep request and response shapes explicit and aligned with shared domain types in `types/index.ts`.
- Update OpenAPI contract files in the same PR when route behavior changes (`lib/openapi/spec.ts` and related docs/tests).

## Response contracts
- Success responses SHOULD use the `ApiResponse<T>` envelope.
- Error responses SHOULD use the `ApiError` shape (`error`, `message`, `statusCode`, optional `fieldErrors`).
- Exception: `GET /api/health` MAY return its lightweight health payload shape for operational checks.
- Never introduce ad-hoc error payloads for domain endpoints.

## Validation
- Use Zod for all write endpoints (`POST`, `PUT`, `PATCH`).
- Parse and validate request bodies before business logic.
- On validation failure, return `400` with structured `fieldErrors` for form mapping.

## Supabase clients and env
- Use the server client from `lib/supabase/server.ts` in Route Handlers and Server Components.
- Use the browser client from `lib/supabase/client.ts` only in Client Components.
- Read Supabase public env config through `lib/supabase/config.ts`; avoid direct env access for shared Supabase config.

## Authorization and RLS
- Run auth checks early (`supabase.auth.getUser()`) before data operations.
- Apply role checks from `lib/auth/roles.ts` before privileged business logic.
- Use RLS helpers in `lib/supabase/rls.ts` for policy-denied handling and logging.
- Do not bypass RLS by default.
- If elevated service-role access is required, document justification, risk, and scope in the PR before implementation.

## Database and migrations
- All schema changes MUST use timestamped SQL migration files in `supabase/migrations/`.
- Never mutate production schema manually in the dashboard.
- Keep migration filenames timestamped and descriptive.
- Add or update SQL/tests/docs when migrations change behavior.

## Documentation and tests
- Keep `docs/api-routes.md` aligned with implemented endpoints and response contracts.
- Keep OpenAPI examples aligned to live handler behavior.
- Maintain contract tests for OpenAPI when changing response shapes or examples.
