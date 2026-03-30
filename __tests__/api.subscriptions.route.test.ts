import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET } from '@/app/api/subscriptions/route';

const mockGetUser = vi.fn();
const mockMaybeSingle = vi.fn();
const mockLimit = vi.fn();
const mockOrder = vi.fn();
const mockEq = vi.fn();
const mockSelect = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: mockSelect,
    })),
  })),
}));

const subscriptionRow = {
  id: '44444444-4444-4444-4444-444444444444',
  student_id: 'user-1',
  plan: 'premium',
  status: 'active',
  provider_customer_id: 'cus_test',
  provider_subscription_id: 'sub_test',
  current_period_start: '2026-03-01T00:00:00.000Z',
  current_period_end: '2026-04-01T00:00:00.000Z',
  canceled_at: null,
  created_at: '2026-03-01T00:00:00.000Z',
  updated_at: '2026-03-01T00:00:00.000Z',
};

describe('app/api/subscriptions route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Chain: select() → eq() → order() → limit() → maybeSingle()
    mockMaybeSingle.mockResolvedValue({ data: subscriptionRow, error: null });
    mockLimit.mockReturnValue({ maybeSingle: mockMaybeSingle });
    mockOrder.mockReturnValue({ limit: mockLimit });
    mockEq.mockReturnValue({ order: mockOrder });
    mockSelect.mockReturnValue({ eq: mockEq });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with subscription for premium student', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.plan).toBe('premium');
    expect(body.data.status).toBe('active');
    expect(body.data.studentId).toBe('user-1');
  });

  it('returns 200 with null data for student on free plan', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-2', app_metadata: {} } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toBeNull();
    expect(body.message).toMatch(/free plan/i);
  });

  it('returns 403 when subscription read is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied for table subscriptions' },
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('policy');
  });
});
