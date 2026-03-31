# Global Copilot Instructions

## MCP tools
- Always use **context7** to fetch current documentation before generating
  code for any library or framework in this project.
- Always use the **Supabase MCP** for all Supabase-related tasks schema changes, queries, auth config, RLS policies, and migrations.

## TypeScript
- This codebase is TypeScript only. Never generate plain JavaScript.

## UI components
- Use **shadcn/ui** for all UI components. Never introduce a separate component library.