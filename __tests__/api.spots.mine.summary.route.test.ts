import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/spots/mine/summary/route';

vi.mock('@/lib/media/cloudinary', () => ({
  buildImageVariantUrls: vi.fn(() => ({
    thumb: { webp: 'thumb-webp', avif: 'thumb-avif' },
    card: { webp: 'card-webp', avif: 'card-avif' },
    full: { webp: 'full-webp', avif: 'full-avif' },
  })),
}));

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockStorageFrom = vi.fn();
const mockCreateSignedUrl = vi.fn();

const mockSpotsSelect = vi.fn();
const mockSpotsEq = vi.fn();
const mockSpotsIn = vi.fn();
const mockSpotsOrder = vi.fn();

const mockMediaSelect = vi.fn();
const mockMediaIn = vi.fn();
const mockMediaOrder = vi.fn();

const mockBookingsSelect = vi.fn();
const mockBookingsIn = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
    storage: {
      from: mockStorageFrom,
    },
  })),
}));

const adminUser = { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} };

describe('GET /api/spots/mine/summary', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotsEq.mockReturnValue({
      in: mockSpotsIn,
      eq: mockSpotsEq,
      order: mockSpotsOrder,
    });
    mockSpotsIn.mockReturnValue({ order: mockSpotsOrder });
    mockSpotsSelect.mockReturnValue({ eq: mockSpotsEq });

    mockMediaIn.mockReturnValue({ order: mockMediaOrder });
    mockMediaSelect.mockReturnValue({ in: mockMediaIn });

    mockBookingsSelect.mockReturnValue({ in: mockBookingsIn });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return {
          select: mockSpotsSelect,
        };
      }

      if (table === 'spot_media') {
        return {
          select: mockMediaSelect,
        };
      }

      if (table === 'bookings') {
        return {
          select: mockBookingsSelect,
        };
      }

      return {
        select: vi.fn(),
      };
    });

    mockStorageFrom.mockReturnValue({
      createSignedUrl: mockCreateSignedUrl,
    });

    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://signed.example/media-1.png' },
      error: null,
    });
  });

  it('returns 401 for unauthenticated users', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost:3000/api/spots/mine/summary') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 403 for non-admin users', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'student-1', app_metadata: { role: 'user' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots/mine/summary') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns spot summaries with media and aggregate booking stats', async () => {
    mockGetUser.mockResolvedValue({ data: { user: adminUser }, error: null });

    mockSpotsOrder.mockResolvedValue({
      data: [
        {
          id: 'spot-1',
          admin_owner_id: 'admin-1',
          created_by: 'admin-1',
          updated_by: 'admin-1',
          title: 'Quiet Pod',
          location: 'Library',
          capacity: 4,
          spot_type: 'standard',
          experience_features: [],
          restrictions: [],
          extension_allowed: false,
          extension_ticket_cost: 0,
          open_from: '08:00:00',
          open_until: '22:00:00',
          status: 'available',
          created_at: '2026-04-01T09:00:00.000Z',
          updated_at: '2026-04-01T09:00:00.000Z',
        },
      ],
      error: null,
    });

    mockMediaOrder.mockResolvedValue({
      data: [
        {
          id: 'media-1',
          spot_id: 'spot-1',
          storage_path: 'spot-1/media-1.png',
          media_provider: 'supabase',
          cloudinary_public_id: null,
          optimized_variants: null,
          media_type: 'image',
          display_order: 0,
          uploaded_by: 'admin-1',
          created_at: '2026-04-01T09:00:00.000Z',
          updated_at: '2026-04-01T09:00:00.000Z',
          updated_by: 'admin-1',
        },
      ],
      error: null,
    });

    mockBookingsIn.mockResolvedValue({
      data: [
        {
          spot_id: 'spot-1',
          booking_type: 'solo',
          approved_members_count: 0,
          status: 'reserved',
        },
        {
          spot_id: 'spot-1',
          booking_type: 'group',
          approved_members_count: 2,
          status: 'in_use',
        },
      ],
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots/mine/summary') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].spot.id).toBe('spot-1');
    expect(body.data[0].spot.media[0].signedUrl).toBe('https://signed.example/media-1.png');
    expect(body.data[0].mediaCount).toBe(1);
    expect(body.data[0].totalBookings).toBe(2);
    expect(body.data[0].activeUsers).toBe(3);
  });
});
