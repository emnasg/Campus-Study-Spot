import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, PATCH } from '@/app/api/spots/[id]/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();
const mockSpotUpdate = vi.fn();
const mockSpotUpdateEq = vi.fn();
const mockSpotUpdateSelect = vi.fn();
const mockSpotUpdateSingle = vi.fn();

const mockMediaOrder = vi.fn();
const mockMediaEq = vi.fn();
const mockMediaSelect = vi.fn();
const mockStorageFrom = vi.fn();
const mockCreateSignedUrl = vi.fn();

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

vi.mock('@/lib/media/cloudinary', () => ({
  isCloudinaryConfigured: vi.fn(() => false),
  buildImageVariantUrls: vi.fn(),
}));

const spotId = '11111111-1111-1111-1111-111111111111';

const spotRow = {
  id: spotId,
  admin_owner_id: 'admin-1',
  created_by: 'admin-1',
  updated_by: 'admin-1',
  title: 'Library Quiet Pod',
  location: 'Level 2, East Wing',
  capacity: 4,
  spot_type: 'standard',
  experience_features: [],
  restrictions: ['No food'],
  allowed_booking_mode: 'both',
  default_booking_hours: 1,
  max_booking_hours: 2,
  extension_allowed: true,
  extension_ticket_cost: 2,
  open_from: '08:00:00',
  open_until: '22:00:00',
  status: 'available',
  created_at: '2026-03-26T12:00:00.000Z',
  updated_at: '2026-03-26T12:00:00.000Z',
};

const mediaRows = [
  {
    id: 'media-1',
    spot_id: spotId,
    storage_path: `${spotId}/image-1.png`,
    media_type: 'image',
    display_order: 0,
    uploaded_by: 'admin-1',
    created_at: '2026-03-26T12:10:00.000Z',
    updated_at: '2026-03-26T12:10:00.000Z',
    updated_by: 'admin-1',
  },
];

describe('app/api/spots/[id] route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockSpotUpdateSingle.mockResolvedValue({
      data: { ...spotRow, title: 'Updated Title', updated_by: 'admin-1' },
      error: null,
    });
    mockSpotUpdateSelect.mockReturnValue({ single: mockSpotUpdateSingle });
    mockSpotUpdateEq.mockReturnValue({ select: mockSpotUpdateSelect });
    mockSpotUpdate.mockReturnValue({ eq: mockSpotUpdateEq });

    mockMediaEq.mockReturnValue({ order: mockMediaOrder });
    mockMediaSelect.mockReturnValue({ eq: mockMediaEq });
    mockStorageFrom.mockReturnValue({
      createSignedUrl: mockCreateSignedUrl,
    });
    mockCreateSignedUrl.mockResolvedValue({
      data: {
        signedUrl:
          'https://project-campus.supabase.co/storage/v1/object/sign/spot-media/image-1.png',
      },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotSelect, update: mockSpotUpdate };
      }
      if (table === 'spot_media') {
        return { select: mockMediaSelect };
      }
      return { select: vi.fn() };
    });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with mapped spot and media for authenticated GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({ data: spotRow, error: null });
    mockMediaOrder.mockResolvedValue({ data: mediaRows, error: null });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toBeDefined();
    expect(body.data.title).toBe('Library Quiet Pod');
    expect(body.data.spotType).toBe('standard');
    expect(body.data.extensionTicketCost).toBe(2);
    expect(body.data.allowedBookingMode).toBe('both');
    expect(body.data.defaultBookingHours).toBe(1);
    expect(body.data.maxBookingHours).toBe(2);
    expect(body.data.capacity).toBe(4);
    expect(body.data.media).toHaveLength(1);
    expect(body.data.media[0].mediaType).toBe('image');
    expect(body.data.media[0].signedUrl).toBe(
      'https://project-campus.supabase.co/storage/v1/object/sign/spot-media/image-1.png'
    );
  });

  it('returns 404 when spot not found', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: null,
      error: { code: 'PGRST116', message: 'No rows found' },
    });

    const request = new Request(
      'http://localhost:3000/api/spots/00000000-0000-0000-0000-000000000000'
    ) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: '00000000-0000-0000-0000-000000000000' }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Not Found');
    expect(body.message).toContain('not found');
  });

  it('returns 403 when RLS policy denies access', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'new row violates row-level security policy',
      },
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 500 for unexpected database errors', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockRejectedValue(new Error('Database connection failed'));

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe('Internal Server Error');
  });

  it('returns 403 for non-admin PATCH', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Updated Title' }),
    }) as never;

    const response = await PATCH(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 200 for admin PATCH and writes updated_by', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });
    mockMediaOrder.mockResolvedValue({ data: mediaRows, error: null });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Updated Title' }),
    }) as never;

    const response = await PATCH(request, {
      params: Promise.resolve({ id: spotId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.title).toBe('Updated Title');
    expect(body.data.updatedBy).toBe('admin-1');
    expect(mockSpotUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Updated Title', updated_by: 'admin-1' })
    );
  });
});
