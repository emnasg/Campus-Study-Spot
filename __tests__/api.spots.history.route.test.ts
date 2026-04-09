import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/spots/[id]/history/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();

const mockBookingsOrder = vi.fn();
const mockBookingsEq = vi.fn();
const mockBookingsSelect = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
  })),
}));

describe('app/api/spots/[id]/history route', () => {
  const spotId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockBookingsEq.mockReturnValue({ order: mockBookingsOrder });
    mockBookingsSelect.mockReturnValue({ eq: mockBookingsEq });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotSelect };
      }
      if (table === 'bookings') {
        return { select: mockBookingsSelect };
      }
      return { select: vi.fn() };
    });

    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });
  });

  it('returns 403 for non-admin user', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'student-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/history`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 200 with booking totals and active user counts for owner admin', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    mockBookingsOrder.mockResolvedValue({
      data: [
        {
          id: 'booking-1',
          booking_type: 'solo',
          approved_members_count: 0,
          start_time: '2026-04-08T10:00:00.000Z',
          end_time: '2026-04-08T11:00:00.000Z',
          status: 'in_use',
          tickets_used: 0,
          was_extended: false,
          created_at: '2026-04-08T09:50:00.000Z',
        },
        {
          id: 'booking-2',
          booking_type: 'group',
          approved_members_count: 2,
          start_time: '2026-04-08T08:00:00.000Z',
          end_time: '2026-04-08T09:00:00.000Z',
          status: 'in_use',
          tickets_used: 1,
          was_extended: true,
          created_at: '2026-04-08T07:45:00.000Z',
        },
        {
          id: 'booking-3',
          booking_type: 'group',
          approved_members_count: 1,
          start_time: '2026-04-07T15:00:00.000Z',
          end_time: '2026-04-07T16:00:00.000Z',
          status: 'completed',
          tickets_used: 0,
          was_extended: false,
          created_at: '2026-04-07T14:50:00.000Z',
        },
      ],
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/history`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.spotId).toBe(spotId);
    expect(body.data.totalBookings).toBe(3);
    expect(body.data.activeUsers).toBe(4);
    expect(body.data.history).toHaveLength(3);
  });
});
