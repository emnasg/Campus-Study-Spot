# Global Copilot Instructions

## MCP tools
- Always use **context7** to fetch current documentation before generating
  code for any library or framework in this project.
- If Context7 fails on the first attempt, retry automatically before using
  fallback sources.
- Retry policy for Context7 calls:
  1. Up to 3 attempts total.
  2. Exponential backoff delays of 1s, 2s, and 4s.
  3. Retry transient failures only (timeouts, network errors, 5xx, and rate
     limits).
  4. For 401/403 auth failures, retry at most once, then clearly report the
     auth failure and proceed with repository-local evidence.
- Always report Context7 attempt status, retry count, and fallback reason when
  docs could not be fetched.
- Always use the **Supabase MCP** for all Supabase-related tasks schema changes, queries, auth config, RLS policies, and migrations.

## TypeScript
- This codebase is TypeScript only. Never generate plain JavaScript.

## UI components
- Use **shadcn/ui** for all UI components. Never introduce a separate component library.
- Every new React component must be created with a companion `.stories.ts` file in the same directory. This is non-negotiable and applies to all components regardless of location.