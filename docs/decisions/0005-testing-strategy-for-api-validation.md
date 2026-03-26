# ADR 0005: Testing Strategy for API Validation Paths

## Context
The project lacked direct tests proving route-level validation behavior. Stretch-goal completion requires demonstrating successful and failing validation outcomes.

## Decision
1. Add route-level tests for API handlers that include:
   - unauthorized access path
   - invalid payload path
   - valid payload path
2. Mock Supabase client calls for deterministic route testing.
3. Assert structured validation errors (`fieldErrors`) for invalid input.

## Consequences
- Validation contracts are protected against regression.
- API behavior is verifiable in CI and local workflows.
- Future route changes can be made with confidence using the same test pattern.
