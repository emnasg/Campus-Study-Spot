# ADR 0003: Zod Validation Standard for Write Routes

## Context
API write routes previously used ad hoc manual request validation. This caused inconsistent error semantics and made frontend error handling less predictable.

## Decision
1. Adopt Zod schemas for request validation on POST/PUT/PATCH handlers.
2. Use a consistent 400 response shape for validation failures:
   - `error`
   - `message`
   - `statusCode`
   - `fieldErrors`
3. Add/update tests to cover both success and validation-failure paths.

## Consequences
- Validation behavior is explicit, typed, and reusable.
- Frontend can rely on structured field-level error feedback.
- New write routes can follow a predictable validation convention.
