# API Routes Guide

## How Next.js API Routes Work

Next.js App Router uses **Route Handlers** — files named `route.ts` inside the `app/api/` directory. Each file can export functions for different HTTP methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`.

```
app/
  api/
    health/
      route.ts    →  GET /api/health
    example/
      route.ts    →  GET /api/example, POST /api/example
    users/
      route.ts    →  GET /api/users, POST /api/users
      [id]/
        route.ts  →  GET /api/users/:id, PUT /api/users/:id, DELETE /api/users/:id
```

## HTTP Method Handlers

```typescript
// app/api/example/route.ts
import { NextRequest, NextResponse } from 'next/server';

// GET — Retrieve data
export async function GET() {
  return NextResponse.json({ message: 'Hello' }, { status: 200 });
}

// POST — Create data
export async function POST(request: NextRequest) {
  const body = await request.json();
  return NextResponse.json({ created: body }, { status: 201 });
}

// PUT — Replace data
export async function PUT(request: NextRequest) {
  const body = await request.json();
  return NextResponse.json({ updated: body }, { status: 200 });
}

// PATCH — Partially update data
export async function PATCH(request: NextRequest) {
  const body = await request.json();
  return NextResponse.json({ patched: body }, { status: 200 });
}

// DELETE — Remove data
export async function DELETE() {
  return NextResponse.json({ deleted: true }, { status: 200 });
}
```

## TypeScript Typing

Define types for your request and response data:

```typescript
interface CreateUserRequest {
  name: string;
  email: string;
}

interface UserResponse {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export async function POST(request: NextRequest) {
  const body: CreateUserRequest = await request.json();

  const user: UserResponse = {
    id: crypto.randomUUID(),
    name: body.name,
    email: body.email,
    createdAt: new Date().toISOString(),
  };

  return NextResponse.json(user, { status: 201 });
}
```

## Error Handling

Always wrap your route handlers in try/catch and return appropriate status codes:

```typescript
export async function GET() {
  try {
    const data = await fetchData();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Error fetching data:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to fetch data' },
      { status: 500 }
    );
  }
}
```

### Common HTTP Status Codes

| Code | Meaning               | When to Use                            |
| ---- | --------------------- | -------------------------------------- |
| 200  | OK                    | Successful GET, PUT, PATCH, DELETE     |
| 201  | Created               | Successful POST (new resource created) |
| 400  | Bad Request           | Invalid input / validation failure     |
| 401  | Unauthorized          | Not logged in                          |
| 403  | Forbidden             | Logged in but insufficient permissions |
| 404  | Not Found             | Resource doesn't exist                 |
| 500  | Internal Server Error | Something went wrong on the server     |

## Request Validation Standard (Zod)

For all `POST`, `PUT`, and `PATCH` handlers, validate request bodies with Zod.

```typescript
import { z } from 'zod';

const createSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
});

const parsed = createSchema.safeParse(body);

if (!parsed.success) {
  return NextResponse.json(
    {
      error: 'Bad Request',
      message: 'Validation failed',
      statusCode: 400,
      fieldErrors: parsed.error.flatten().fieldErrors,
    },
    { status: 400 }
  );
}
```

Use this shape for validation errors so frontend forms can map messages by field:

- `error`
- `message`
- `statusCode`
- `fieldErrors`

## OpenAPI Contract And Swagger UI

This project now maintains a hand-authored OpenAPI 3.1 contract for the currently implemented
route handlers in `lib/openapi/spec.ts`.

- Interactive docs are available at `/api/docs`
- The documented routes currently include `GET /api/health`, `GET /api/example`, and
  `POST /api/example`
- Request and response examples are written to match the live handler behavior, including auth
  failures and Zod validation error payloads

When a new route handler is added under `app/api`, update the OpenAPI spec in the same PR so the
contract stays aligned with the code.

## Adding a New Route

1. Create a new directory under `app/api/`: `app/api/your-route/`
2. Create `route.ts` inside it
3. Export the HTTP method handlers you need
4. Add TypeScript types for your request/response data
5. Add error handling with try/catch

## Server Actions (Alternative)

Next.js also supports **Server Actions** — functions that run on the server and can be called directly from Client Components without creating an API endpoint:

```typescript
// app/actions.ts
'use server';

export async function createUser(formData: FormData) {
  const name = formData.get('name') as string;
  // Insert into database...
  return { success: true };
}
```

```tsx
// In a Client Component
<form action={createUser}>
  <input name="name" />
  <button type="submit">Create</button>
</form>
```

Server Actions are great for form submissions and mutations. Use API routes when you need a traditional REST API.

## Example Routes in This Project

- `GET /api/health` — Health check endpoint
- `GET /api/example` — Returns a list of example items
- `POST /api/example` — Creates a new example item with validation
- `GET /api/docs` — Interactive Swagger UI for the current OpenAPI contract

## Domain API Routes (Sprint 3+)

All domain routes require authentication. Unauthenticated requests receive a `401` response.

### Response Envelope

All success responses use the `ApiResponse<T>` wrapper:

```typescript
interface ApiResponse<T> {
  data: T;
  message?: string;
}
```

All error responses use the `ApiError` shape (including Zod validation errors):

```typescript
interface ApiError {
  error: string;
  message: string;
  statusCode: number;
  fieldErrors?: Record<string, string[] | undefined>; // 400 only
}
```

### Spots

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/spots` | Student or Admin | List all spots. Optional `?spotType=standard\|premium`, `?status=`, `?time=HH:MM[:SS]`, and repeatable `?restriction=` filters. |
| `GET` | `/api/spots/[id]` | Student or Admin | Get a single spot by UUID. Returns `404` if not found. |
| `GET` | `/api/spots/mine/summary` | **Admin only** | List the authenticated admin's posted spots with media previews and aggregate booking counters in one response. |
| `POST` | `/api/spots` | **Admin only** | Create a new spot. Returns `403` for non-admin users. |
| `PATCH` | `/api/spots/[id]` | **Admin only (owner)** | Update a posted spot. Returns `403` for non-admin/non-owner users. |
| `DELETE` | `/api/spots/[id]` | **Admin only (owner)** | Delete a posted spot. Returns `403` for non-admin/non-owner users. |

**POST `/api/spots` request body:**

```typescript
{
  title: string;              // required
  location: string;           // required
  capacity: number;           // integer ≥ 1
  spotType: "standard" | "premium";
  experienceFeatures?: string[];  // default []
  restrictions?: string[];        // default []
  allowedBookingMode: "solo" | "group" | "both";
  defaultBookingHours: number;    // integer >= 1
  maxBookingHours: number;        // integer >= 1 and >= defaultBookingHours
  extensionAllowed: boolean;
  extensionTicketCost?: number;   // integer ≥ 0, default 0
  openFrom: string;           // HH:MM or HH:MM:SS
  openUntil: string;          // HH:MM or HH:MM:SS
}
```

Spot responses now include audit actor metadata for admin inventory management:

```typescript
{
  createdBy: string; // UUID of user that created the spot
  updatedBy: string; // UUID of user that last updated the spot
}
```

### Spot Media

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/spots/[id]/media` | Student or Admin | List media for a spot. |
| `POST` | `/api/spots/[id]/media` | **Admin only (owner)** | Upload media for a spot. |
| `DELETE` | `/api/spots/[id]/media/[mid]` | **Admin only (owner)** | Delete one media item from a spot. |

Media list responses include `signedUrl` for preview rendering in authenticated admin views.

### Spot History

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/spots/[id]/history` | **Admin only (owner)** | Returns booking history for one spot plus aggregate `totalBookings` and `activeUsers` counts. |

### Bookings

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/bookings` | Student | List the authenticated student's bookings (newest first). |
| `POST` | `/api/bookings` | Student | Create a new booking. |
| `GET` | `/api/bookings/[id]/members` | Captain, invited member, or Admin | List invited members and invite statuses for a group booking. |
| `POST` | `/api/bookings/[id]/members` | Captain or Admin | Invite one or more members to a pending group booking. |
| `PATCH` | `/api/bookings/[id]/members/[memberId]` | Invited member or Admin | Approve or decline a booking invite. |

**POST `/api/bookings` request body:**

```typescript
{
  spotId: string;                     // UUID
  bookingType: "solo" | "group";
  startTime: string;                  // ISO 8601 datetime
  endTime: string;                    // ISO 8601 datetime
}
```

**Booking type rules:**
- **Solo**: `status` is set to `reserved` immediately.
- **Group**: `status` is set to `pending_approval`; `captainId` is set to the creating student's ID. Captains must invite at least one additional member for a valid group workflow.
- **Spot policy mode enforcement**:
  - `solo`: only solo bookings are allowed.
  - `group`: only group bookings are allowed, and only one overlapping active booking can exist for the same time range.
  - `both`: both solo and group bookings are allowed.
- **Initial duration**: initial booking length cannot exceed the spot's `maxBookingHours`.

**POST `/api/bookings/[id]/members` request body:**

```typescript
{
  memberIds: string[]; // UUIDs, required, no duplicates
}
```

**PATCH `/api/bookings/[id]/members/[memberId]` request body:**

```typescript
{
  inviteStatus: "approved" | "declined";
}
```

**Group booking state model:**
- **Invited**: `booking_members.invite_status = pending`
- **Approved**: `booking_members.invite_status = approved`
- **Pending**: `bookings.status = pending_approval`
- **Finalized**: `bookings.status = reserved` (triggered automatically after first approval)

**Availability rules:**
- The spot must exist and be in `available` status.
- The requested booking window must stay within the spot operating hours (`openFrom` to `openUntil`) in campus time (`America/Halifax`).
- Capacity is enforced across overlapping `pending_approval`, `reserved`, and `in_use` bookings.
  - Solo bookings consume 1 seat.
  - Group bookings consume captain + invited seats (`pending` + `approved` invites count immediately).
  - Requests that exceed spot capacity for the selected time range are rejected with `409`.

**Common booking route error statuses:**
- `401` unauthenticated
- `403` blocked by row-level policy
- `404` spot not found
- `409` spot unavailable or overlapping booking window

### Subscriptions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/subscriptions` | Student | Get the authenticated student's current subscription. Returns `null` data when on the free plan. |

Students start on the Free plan by default. No subscription row means free-plan access only (standard spots).

### AI

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/ai/recommendations` | **Premium Student** | Returns ranked study spot recommendations where AI selects final results from a server-generated candidate pool. Includes deterministic fallback ranking, per-user rate limits, and reliability telemetry events. |

**POST `/api/ai/recommendations` request body:**

```typescript
{
  taskType: string;                                // required
  bookingType: "solo" | "group";                // required
  durationMinutes: number;                         // integer 30-360
  noisePreference: "quiet" | "moderate" | "collaborative";
  preferredStartTime?: string;                     // ISO 8601 datetime
  requiredAmenities?: string[];                    // default []
  avoidRestrictions?: string[];                    // default []
  maxResults?: number;                             // integer 1-5, default 3
}
```

**Amenity matching:** The endpoint normalizes amenity and restriction tokens by converting hyphens, underscores, and multiple spaces to single spaces and lowercasing. For example, `"power-outlets"`, `"power_outlets"`, and `"power outlets"` are all treated equivalently.

**Abuse and safety guardrails:**
- Input validation enforces tight bounds on task type, duration, result count, and array lengths.
- `requiredAmenities[]` and `avoidRestrictions[]` are capped at 15 items; each item is capped at 40 chars.
- Prompt inputs are sanitized before model enhancement (disallowed characters stripped, whitespace collapsed, length-capped tokens only).

**Rate limit policy:**
- Per-user request throttling is enforced server-side.
- Defaults: `10` requests per `60` seconds.
- Configurable with `AI_RECOMMENDATIONS_RATE_LIMIT_MAX_REQUESTS` and `AI_RECOMMENDATIONS_RATE_LIMIT_WINDOW_SECONDS`.
- On exceed, endpoint returns `429 Too Many Requests` with `Retry-After` and `X-RateLimit-*` headers.

**Reliability logs and metrics:**
- Structured telemetry events are emitted for: `premium_denied`, `provider_error`, `fallback_used`, `recommendation_success`, and `rate_limited`.
- In-memory counters track usage volume, fallback rate, and response health buckets (2xx/4xx/5xx).
- Source: `lib/ai/telemetry.ts`.

**Response highlights:**
- `aiProvider`: `openrouter` when model selection succeeds, otherwise `mock`
- `assumptions.forecastModel`: `deterministic-mock-v1`
- Each recommendation includes:
  - `predictedBusyScore` (0-100)
  - `likelyToBeBookedProbability` (0-1)
  - `bestWindows[]` time-window suggestions
  - `matchedAmenities[]` and `missingAmenities[]`
  - `reason` and `fitSummary`

**Selection flow:**
- The server builds a deterministic candidate pool using busyness and amenity-fit scoring.
- AI selects and orders final recommendations from that candidate set only.
- If AI is unavailable or returns unusable output, the endpoint falls back to deterministic ranking.

**Common AI route error statuses:**
- `401` unauthenticated
- `403` authenticated but not premium
- `429` rate-limited (includes `Retry-After`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, and `X-RateLimit-Reset` headers)

**Deterministic mock forecast constants (QA reference):**
- Source of truth: `lib/ai/mock-forecast.ts`
- Default anchor datetime when `preferredStartTime` is omitted: `2026-01-06T12:00:00.000Z`
- Base busy scores by hour bucket:
  - 10:00-13:59 => 84
  - 08:00-09:59 => 72
  - 14:00-16:59 => 66
  - 17:00-19:59 => 56
  - all other hours => 40
- Day weights:
  - Sunday => -20
  - Monday => +4
  - Friday => +8
  - Saturday => -20
  - Tuesday/Wednesday/Thursday => 0
- Spot adjustments:
  - Premium spot => +6 busy score
  - Capacity adjustment => `-min(18, floor(capacity * 1.5))`
  - Group booking penalty/bonus => `<4 capacity => +12`, `>=4 capacity => -4`

### Tickets

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/tickets/bundles` | Student | List all active ticket bundles available for purchase (sorted cheapest first). |
| `GET` | `/api/tickets/balances` | Student | Get the authenticated student's ticket balance. Returns `0` when no balance row exists. |

Ticket pricing is platform-controlled (not admin-configurable). Extension ticket cost per spot is admin-configured on the spot itself (`extensionTicketCost`).

## Domain API Routes (Sprint 3+)

All domain routes require authentication. Unauthenticated requests receive a `401` response.

### Response Envelope

All success responses use the `ApiResponse<T>` wrapper:

```typescript
interface ApiResponse<T> {
  data: T;
  message?: string;
}
```

All error responses use the `ApiError` shape (including Zod validation errors):

```typescript
interface ApiError {
  error: string;
  message: string;
  statusCode: number;
  fieldErrors?: Record<string, string[] | undefined>; // 400 only
}
```

### Spots

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/spots` | Student or Admin | List all spots. Optional `?spotType=standard\|premium` and `?status=` filters. |
| `GET` | `/api/spots/[id]` | Student or Admin | Get a single spot by UUID. Returns `404` if not found. |
| `POST` | `/api/spots` | **Admin only** | Create a new spot. Returns `403` for non-admin users. |

**POST `/api/spots` request body:**

```typescript
{
  title: string;              // required
  location: string;           // required
  capacity: number;           // integer ≥ 1
  spotType: "standard" | "premium";
  experienceFeatures?: string[];  // default []
  restrictions?: string[];        // default []
  allowedBookingMode: "solo" | "group" | "both";
  defaultBookingHours: number;    // integer >= 1
  maxBookingHours: number;        // integer >= 1 and >= defaultBookingHours
  extensionAllowed: boolean;
  extensionTicketCost?: number;   // integer ≥ 0, default 0
  openFrom: string;           // HH:MM or HH:MM:SS
  openUntil: string;          // HH:MM or HH:MM:SS
}
```

### Bookings

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/bookings` | Student | List the authenticated student's bookings (newest first). |
| `POST` | `/api/bookings` | Student | Create a new booking. |

**POST `/api/bookings` request body:**

```typescript
{
  spotId: string;                     // UUID
  bookingType: "solo" | "group";
  startTime: string;                  // ISO 8601 datetime
  endTime: string;                    // ISO 8601 datetime
}
```

**Booking type rules:**
- **Solo**: `status` is set to `reserved` immediately.
- **Group**: `status` is set to `pending_approval`; `captainId` is set to the creating student's ID. The booking finalises once at least one invited member approves.
- Spot-level policy mode (`allowedBookingMode`) controls whether solo, group, or both booking types are permitted.
- Initial booking duration cannot exceed `maxBookingHours` configured on the spot.

### Subscriptions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/subscriptions` | Student | Get the authenticated student's current subscription. Returns `null` data when on the free plan. |

Students start on the Free plan by default. No subscription row means free-plan access only (standard spots).

### Tickets

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/tickets/bundles` | Student | List all active ticket bundles available for purchase (sorted cheapest first). |
| `GET` | `/api/tickets/balances` | Student | Get the authenticated student's ticket balance. Returns `0` when no balance row exists. |

Ticket pricing is platform-controlled (not admin-configurable). Extension ticket cost per spot is admin-configured on the spot itself (`extensionTicketCost`).

### Booking Extensions

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/bookings/[id]/extensions` | Student | Extend an existing booking using ticket balance. Student must own the booking and spot must allow extensions. |

**POST `/api/bookings/[id]/extensions` request body:**

```typescript
{
  ticketsCost: number; // number of tickets required for extension
}
```

**Response:**
```typescript
{
  data: {
    id: string;                    // booking UUID
    endTime: string;               // updated ISO 8601 datetime
    ticketsUsed: number;           // total tickets used for this booking
    wasExtended: boolean;          // true if extension was successful
  };
}
```

### Ticket Purchases

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/tickets/purchases` | Student | Purchase a ticket bundle to add tickets to student's balance. |

**POST `/api/tickets/purchases` request body:**

```typescript
{
  bundleId: string; // UUID of the ticket bundle to purchase
}
```

**Response:**
```typescript
{
  data: {
    balance: number; // student's updated total ticket balance
  };
}
```

## Useful Resources

- [Next.js Route Handlers](https://nextjs.org/docs/app/building-your-application/routing/route-handlers)
- [Next.js Server Actions](https://nextjs.org/docs/app/building-your-application/data-fetching/server-actions-and-mutations)
- [OpenAPI 3.1 Specification](https://spec.openapis.org/oas/v3.1.0)
