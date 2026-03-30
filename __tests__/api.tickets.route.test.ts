import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET as getBundles } from '@/app/api/tickets/bundles/route';
import { GET as getBalances } from '@/app/api/tickets/balances/route';

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockOrder = vi.fn();
const mockEqBundles = vi.fn();
const mockEqBalances = vi.fn();
const mockSelectBundles = vi.fn();
const mockSelectBalances = vi.fn();

// Single createClient mock shared by both route modules in this test
vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: vi.fn((table: string) => {
      if (table === 'ticket_bundles') {
        return { select: mockSelectBundles };
      }
      return { select: mockSelectBalances };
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

  it('returns 403 when bundle read is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockOrder.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied for table ticket_bundles' },
    });

    const response = await getBundles();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('policy');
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

  it('returns 403 when balance read is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'permission denied for table student_ticket_balances',
      },
    });

    const response = await getBalances();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('policy');
  });
});
