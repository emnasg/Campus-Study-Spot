import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET, POST } from '@/app/api/bookings/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

const mockSpotsSelect = vi.fn();
const mockSpotsEq = vi.fn();
const mockSpotsSingle = vi.fn();

const mockBookingsSelect = vi.fn();
const mockGetEq = vi.fn();
const mockOrder = vi.fn();

const mockOverlapEq = vi.fn();
const mockOverlapIn = vi.fn();
const mockOverlapLt = vi.fn();
const mockOverlapGt = vi.fn();
const mockOverlapLimit = vi.fn();

const mockSingle = vi.fn();
const mockSelectInsert = vi.fn();
const mockInsert = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
  })),
}));

const bookingRow = {
  id: '22222222-2222-2222-2222-222222222222',
  spot_id: '11111111-1111-1111-1111-111111111111',
  student_id: 'user-1',
  booking_type: 'solo',
  captain_id: null,
  approved_members_count: 0,
  approval_deadline: null,
  start_time: '2026-04-01T09:00:00.000Z',
  end_time: '2026-04-01T11:00:00.000Z',
  was_extended: false,
  tickets_used: 0,
  status: 'reserved',
  created_at: '2026-03-26T12:00:00.000Z',
  updated_at: '2026-03-26T12:00:00.000Z',
};

const groupBookingRow = {
  ...bookingRow,
  id: '33333333-3333-3333-3333-333333333333',
  booking_type: 'group',
  captain_id: 'user-1',
  status: 'pending_approval',
};

const spotRow = {
  id: '11111111-1111-1111-1111-111111111111',
  status: 'available',
};

describe('app/api/bookings route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotsSelect };
      }

      if (table === 'bookings') {
        return { select: mockBookingsSelect, insert: mockInsert };
      }

      return { select: vi.fn(), insert: vi.fn() };
    });

    // Spot lookup chain: select() -> eq() -> single()
    mockSpotsSingle.mockResolvedValue({ data: spotRow, error: null });
    mockSpotsEq.mockReturnValue({ single: mockSpotsSingle });
    mockSpotsSelect.mockReturnValue({ eq: mockSpotsEq });

    // Booking GET chain: select('*') -> eq() -> order()
    mockOrder.mockResolvedValue({ data: [bookingRow], error: null });
    mockGetEq.mockReturnValue({ order: mockOrder });

    // Booking overlap chain: select('id') -> eq() -> in() -> lt() -> gt() -> limit()
    mockOverlapLimit.mockResolvedValue({ data: [], error: null });
    mockOverlapGt.mockReturnValue({ limit: mockOverlapLimit });
    mockOverlapLt.mockReturnValue({ gt: mockOverlapGt });
    mockOverlapIn.mockReturnValue({ lt: mockOverlapLt });
    mockOverlapEq.mockReturnValue({ in: mockOverlapIn });

    mockBookingsSelect.mockImplementation((columns: string) => {
      if (columns === 'id') {
        return { eq: mockOverlapEq };
      }

      return { eq: mockGetEq, order: mockOrder };
    });

    // POST chain: insert() → select() → single()
    mockSingle.mockResolvedValue({ data: bookingRow, error: null });
    mockSelectInsert.mockReturnValue({ single: mockSingle });
    mockInsert.mockReturnValue({ select: mockSelectInsert });
  });

  // ─── GET tests ───────────────────────────────────────────────────────────

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with booking array for authenticated student', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data[0].bookingType).toBe('solo');
    expect(body.data[0].status).toBe('reserved');
    expect(body.data[0].captainId).toBeNull();
  });

  // ─── POST tests ──────────────────────────────────────────────────────────

  it('returns 401 for unauthenticated POST', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 400 with field errors for invalid POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ spotId: '', bookingType: 'invalid' }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors).toBeDefined();
  });

  it('returns 201 with reserved status for solo booking', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.status).toBe('reserved');
    expect(body.data.captainId).toBeNull();
    expect(body.data.bookingType).toBe('solo');
  });

  it('returns 201 with pending_approval status for group booking', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockSingle.mockResolvedValue({ data: groupBookingRow, error: null });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'group',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.status).toBe('pending_approval');
    expect(body.data.captainId).toBe('user-1');
    expect(body.data.bookingType).toBe('group');
  });

  it('returns 404 when spot lookup returns PGRST116', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockSpotsSingle.mockResolvedValue({
      data: null,
      error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' },
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Not Found');
    expect(body.message).toContain('not found');
  });

  it('returns 409 when selected spot status is not available', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockSpotsSingle.mockResolvedValue({
      data: { id: spotRow.id, status: 'reserved' },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe('Conflict');
    expect(body.message).toContain('not currently available');
  });

  it('returns 409 when selected spot is already booked for the time range', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockOverlapLimit.mockResolvedValue({
      data: [{ id: 'existing-booking-id' }],
      error: null,
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe('Conflict');
    expect(body.message).toContain('already booked');
  });

  it('returns 403 when insert is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockSingle.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'new row violates row-level security policy' },
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('policy');
  });

  it('returns 409 when insert hits booking overlap constraint', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    mockSingle.mockResolvedValue({
      data: null,
      error: {
        code: '23P01',
        constraint: 'bookings_spot_active_time_no_overlap',
        message: 'conflicting key value violates exclusion constraint',
      },
    });

    const request = new Request('http://localhost:3000/api/bookings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        spotId: '550e8400-e29b-41d4-a716-446655440000',
        bookingType: 'solo',
        startTime: '2026-04-01T09:00:00+00:00',
        endTime: '2026-04-01T11:00:00+00:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(409);
    expect(body.error).toBe('Conflict');
    expect(body.message).toContain('already booked');
  });
});
