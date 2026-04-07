import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getBundles } from '@/app/api/tickets/bundles/route';
import { GET as getBalances } from '@/app/api/tickets/balances/route';
import { POST as purchaseTickets } from '@/app/api/tickets/purchases/route';
import { POST as extendBooking } from '@/app/api/bookings/[id]/extensions/route';

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockOrder = vi.fn();
const mockEqBundles = vi.fn();
const mockEqBalances = vi.fn();
const mockEqSpots = vi.fn();
const mockEqBookings = vi.fn();
const mockEqTicketTransactions = vi.fn();
const mockSelectBundles = vi.fn();
const mockSelectBalances = vi.fn();
const mockSelectSpots = vi.fn();
const mockSelectBookings = vi.fn();
const mockSelectTicketTransactions = vi.fn();
const mockUpsertBalance = vi.fn();
const mockInsertTransaction = vi.fn();
const mockUpsertTransaction = vi.fn();
const mockFrom = vi.fn();

// Single createClient mock shared by both route modules in this test
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: vi.fn((table: string) => {
      if (table === 'ticket_bundles') {
        return { select: mockSelectBundles };
      }
      if (table === 'student_ticket_balances') {
        return {
          select: mockSelectBalances,
          upsert: mockUpsertBalance,
        };
      }
      if (table === 'spots') {
        return { select: mockSelectSpots };
      }
      if (table === 'bookings') {
        return { select: mockSelectBookings };
      }
      if (table === 'ticket_transactions') {
        return { insert: mockInsertTransaction };
      }
      return {};
    }),
  })),
}));

const bundleRow = {
  id: '55555555-5555-5555-5555-555555555555',
  bundle_name: 'Starter Bundle',
  tickets_in_bundle: 10,
  platform_price_cents: 500,
  is_active: true,
  created_at: '2026-03-26T12:00:00.000Z',
  updated_at: '2026-03-26T12:00:00.000Z',
};

const balanceRow = {
  student_id: 'user-1',
  tickets_remaining: 8,
  created_at: '2026-03-26T12:00:00.000Z',
  updated_at: '2026-03-26T12:00:00.000Z',
};

describe('app/api/tickets/bundles route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Bundles chain: select() → eq() → order()
    mockOrder.mockResolvedValue({ data: [bundleRow], error: null });
    mockEqBundles.mockReturnValue({ order: mockOrder });
    mockSelectBundles.mockReturnValue({ eq: mockEqBundles });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await getBundles();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with active bundles sorted by price', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const response = await getBundles();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data[0].bundleName).toBe('Starter Bundle');
    expect(body.data[0].ticketsInBundle).toBe(10);
    expect(body.data[0].platformPriceCents).toBe(500);
  });
});

describe('app/api/tickets/balances route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Balances chain: select() → eq() → maybeSingle()
    mockMaybeSingle.mockResolvedValue({ data: balanceRow, error: null });
    mockEqBalances.mockReturnValue({ maybeSingle: mockMaybeSingle });
    mockSelectBalances.mockReturnValue({ eq: mockEqBalances });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await getBalances();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with ticket balance for student', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const response = await getBalances();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.ticketsRemaining).toBe(8);
    expect(body.data.studentId).toBe('user-1');
  });

  it('returns 200 with zero tickets when no balance row exists', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-new', app_metadata: {} } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const response = await getBalances();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.ticketsRemaining).toBe(0);
    expect(body.data.studentId).toBe('user-new');
  });
});

describe('app/api/tickets/purchases route', () => {
  const bundleRow = {
    id: '66666666-6666-6666-6666-666666666666',
    bundle_name: 'Starter Bundle',
    tickets_in_bundle: 10,
    platform_price_cents: 500,
    is_active: true,
    created_at: '2026-03-26T12:00:00.000Z',
    updated_at: '2026-03-26T12:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 for unauthenticated POST', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost/api/tickets/purchases', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await purchaseTickets(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 400 for invalid bundle ID format', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost/api/tickets/purchases', {
      method: 'POST',
      body: JSON.stringify({ bundleId: 'invalid-uuid' }),
    }) as unknown as NextRequest;

    const response = await purchaseTickets(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Validation Error');
  });

  it('returns 404 when bundle does not exist', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    // Setup bundle lookup to return null
    mockEqBundles.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
    });
    mockSelectBundles.mockReturnValue({ eq: mockEqBundles });

    const request = new Request('http://localhost/api/tickets/purchases', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await purchaseTickets(request);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Not Found');
  });

  it('returns 400 when bundle is inactive', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const inactiveBundle = { ...bundleRow, is_active: false };
    mockEqBundles.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: inactiveBundle, error: null }),
    });
    mockSelectBundles.mockReturnValue({ eq: mockEqBundles });

    const request = new Request('http://localhost/api/tickets/purchases', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await purchaseTickets(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Bad Request');
    expect(body.message).toContain('no longer available');
  });

  it('returns 200 and updates balance on successful purchase', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const existingBalance = {
      student_id: 'user-1',
      tickets_remaining: 5,
      created_at: '2026-03-26T12:00:00.000Z',
    };

    // Setup bundle lookup
    mockEqBundles.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: bundleRow, error: null }),
    });
    mockSelectBundles.mockReturnValue({ eq: mockEqBundles });

    // Setup balance lookup
    mockEqBalances.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: existingBalance, error: null }),
    });
    mockSelectBalances.mockReturnValue({ eq: mockEqBalances });

    // Setup upsert and insert
    mockUpsertBalance.mockResolvedValue({ error: null });
    mockInsertTransaction.mockResolvedValue({ error: null });

    const request = new Request('http://localhost/api/tickets/purchases', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await purchaseTickets(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.ticketsRemaining).toBe(15); // 5 + 10
    expect(body.data.studentId).toBe('user-1');
    expect(body.message).toContain('successful');
  });
});

describe('app/api/bookings/[id]/extensions route', () => {
  const bookingRow = {
    id: '77777777-7777-7777-7777-777777777777',
    spot_id: '88888888-8888-8888-8888-888888888888',
    student_id: 'user-1',
    booking_type: 'solo',
    captain_id: null,
    approved_members_count: 0,
    approval_deadline: null,
    start_time: '2026-04-07T09:00:00Z',
    end_time: '2026-04-07T11:00:00Z',
    was_extended: false,
    tickets_used: 0,
    status: 'in_use',
    created_at: '2026-03-26T12:00:00.000Z',
    updated_at: '2026-03-26T12:00:00.000Z',
  };

  const spotRow = {
    id: '88888888-8888-8888-8888-888888888888',
    admin_owner_id: 'admin-1',
    title: 'Study Room A',
    location: 'Building 1',
    capacity: 4,
    spot_type: 'standard',
    experience_features: [],
    restrictions: [],
    extension_allowed: true,
    extension_ticket_cost: 2,
    open_from: '08:00',
    open_until: '22:00',
    status: 'available',
    created_at: '2026-03-26T12:00:00.000Z',
    updated_at: '2026-03-26T12:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 for unauthenticated POST', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T13:00:00Z' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 400 for invalid newEndTime format', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: 'invalid-date' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Validation Error');
  });

  it('returns 404 when booking does not exist', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    // Setup booking lookup to return null
    mockEqBookings.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: null, error: null }),
    });
    mockSelectBookings.mockReturnValue({ eq: mockEqBookings });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T13:00:00Z' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Not Found');
  });

  it('returns 403 when user does not own the booking', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'different-user', app_metadata: {} } },
      error: null,
    });

    // Setup booking lookup
    mockEqBookings.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: bookingRow, error: null }),
    });
    mockSelectBookings.mockReturnValue({ eq: mockEqBookings });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T13:00:00Z' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('own');
  });

  it('returns 400 when spot does not allow extensions', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const spotNoExtensions = { ...spotRow, extension_allowed: false };

    // Setup booking lookup
    mockEqBookings.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: bookingRow, error: null }),
    });
    mockSelectBookings.mockReturnValue({ eq: mockEqBookings });

    // Setup spot lookup
    mockEqSpots.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: spotNoExtensions, error: null }),
    });
    mockSelectSpots.mockReturnValue({ eq: mockEqSpots });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T13:00:00Z' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toContain('not allow extensions');
  });

  it('returns 400 when new end time is not after current end time', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    // Setup booking lookup
    mockEqBookings.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: bookingRow, error: null }),
    });
    mockSelectBookings.mockReturnValue({ eq: mockEqBookings });

    // Setup spot lookup
    mockEqSpots.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: spotRow, error: null }),
    });
    mockSelectSpots.mockReturnValue({ eq: mockEqSpots });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T10:00:00Z' }), // Before current end time
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toContain('after');
  });

  it('returns 400 when student has insufficient balance', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    // Setup booking lookup
    mockEqBookings.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: bookingRow, error: null }),
    });
    mockSelectBookings.mockReturnValue({ eq: mockEqBookings });

    // Setup spot lookup
    mockEqSpots.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: spotRow, error: null }),
    });
    mockSelectSpots.mockReturnValue({ eq: mockEqSpots });

    // Setup balance lookup with insufficient balance (need 2, have 1)
    const lowBalance = {
      student_id: 'user-1',
      tickets_remaining: 1,
      created_at: '2026-03-26T12:00:00.000Z',
    };
    mockEqBalances.mockReturnValue({
      maybeSingle: () => Promise.resolve({ data: lowBalance, error: null }),
    });
    mockSelectBalances.mockReturnValue({ eq: mockEqBalances });

    const request = new Request(
      'http://localhost/api/bookings/77777777-7777-7777-7777-777777777777/extensions',
      {
        method: 'POST',
        body: JSON.stringify({ newEndTime: '2026-04-07T13:00:00Z' }),
      }
    ) as unknown as NextRequest;

    const response = await extendBooking(request, {
      params: Promise.resolve({ id: '77777777-7777-7777-7777-777777777777' }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toContain('Insufficient');
  });
});
