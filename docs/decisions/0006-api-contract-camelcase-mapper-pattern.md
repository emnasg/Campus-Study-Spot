# ADR 0006: API Contract Pattern — camelCase Domain Types with Snake Case DB Mappers

## Status

Accepted

## Date

2026-03-26

## Context

Issue #44 introduced domain types in `types/index.ts` using camelCase property names (e.g. `adminOwnerId`, `spotType`, `extensionTicketCost`). PostgreSQL tables use snake_case column names (`admin_owner_id`, `spot_type`, `extension_ticket_cost`) as required by Supabase convention.

When writing API route handlers, the raw Supabase query result arrives as snake_case row objects. Returning those rows directly to clients would expose a mixed-convention contract and would not match `types/index.ts`.

## Decision

Each API route file that reads from a DB table defines:

1. A **local row interface** (e.g. `SpotRow`) typed to the exact snake_case columns returned by the Supabase query.
2. A **mapper function** (e.g. `toSpot(row: SpotRow): Spot`) that converts the row to the camelCase domain type from `types/index.ts`.

All responses return the mapped domain type, not the raw row.

```typescript
// Row type — matches DB columns
interface SpotRow {
  admin_owner_id: string;
  spot_type: string;
  // ...
}

// Mapper — converts to shared domain type
function toSpot(row: SpotRow): Spot {
  return {
    adminOwnerId: row.admin_owner_id,
    spotType: row.spot_type as Spot['spotType'],
    // ...
  };
}
```

## Consequences

**Positive:**
- Frontend receives camelCase JSON matching TypeScript domain types — no client-side remapping needed.
- DB schema can evolve column names without changing the public API contract (only the mapper changes).
- Row types are local to their route file, keeping each route self-contained.

**Negative:**
- Mapper functions are boilerplate. This is acceptable for the current route count; a shared utility library should be considered if the number of mapped tables exceeds ~10.

## Alternatives Considered

- **Return raw snake_case rows**: Rejected — would produce inconsistent contracts that don't match `types/index.ts`.
- **Use an ORM with automatic camelCase mapping (Prisma/Drizzle)**: Not adopted — the project uses Supabase's auto-generated client and switching ORMs is outside scope.
- **Shared `toCamel()` utility**: Skipped for now — generic key transformation loses TypeScript safety. Explicit mappers are type-checked at compile time.
