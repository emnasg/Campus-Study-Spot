import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/spots/[id]/media/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockStorageFrom = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();

const mockMediaOrder = vi.fn();
const mockMediaEq = vi.fn();
const mockMediaSelect = vi.fn();
const mockMediaInsert = vi.fn();
const mockMediaInsertSelect = vi.fn();
const mockMediaInsertSingle = vi.fn();

const mockUpload = vi.fn();
const mockRemove = vi.fn();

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

const spotId = '11111111-1111-1111-1111-111111111111';

const mediaRow = {
  id: 'media-1',
  spot_id: spotId,
  storage_path: `${spotId}/media-file.png`,
  media_type: 'image',
  display_order: 0,
  uploaded_by: 'admin-1',
  created_at: '2026-03-26T12:10:00.000Z',
};

describe('app/api/spots/[id]/media route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockMediaEq.mockReturnValue({ order: mockMediaOrder });
    mockMediaSelect.mockReturnValue({ eq: mockMediaEq });

    mockMediaInsertSingle.mockResolvedValue({ data: mediaRow, error: null });
    mockMediaInsertSelect.mockReturnValue({ single: mockMediaInsertSingle });
    mockMediaInsert.mockReturnValue({ select: mockMediaInsertSelect });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotSelect };
      }

      if (table === 'spot_media') {
        return {
          select: mockMediaSelect,
          insert: mockMediaInsert,
        };
      }

      return {
        select: vi.fn(),
      };
    });

    mockStorageFrom.mockReturnValue({
      upload: mockUpload,
      remove: mockRemove,
    });

    mockUpload.mockResolvedValue({ data: { path: mediaRow.storage_path }, error: null });
    mockRemove.mockResolvedValue({ data: null, error: null });
    mockMediaOrder.mockResolvedValue({ data: [mediaRow], error: null });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`) as never;
    const response = await GET(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with mapped media for authenticated GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({ data: { id: spotId }, error: null });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`) as never;
    const response = await GET(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].mediaType).toBe('image');
  });

  it('returns 403 when GET spot lookup is denied by RLS', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'permission denied by row-level security policy' },
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`) as never;
    const response = await GET(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 500 when GET spot lookup has operational error', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: null,
      error: { code: '08006', message: 'connection failure' },
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`) as never;
    const response = await GET(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe('Internal Server Error');
  });

  it('returns 403 when non-admin user attempts POST', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });

    const formData = new FormData();
    formData.append('file', new File(['abc'], 'image.png', { type: 'image/png' }));

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`, {
      method: 'POST',
      body: formData,
    }) as never;

    const response = await POST(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 400 for unsupported file type', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', user_metadata: { role: 'admin' } } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });

    const formData = new FormData();
    formData.append('file', new File(['abc'], 'readme.txt', { type: 'text/plain' }));
    formData.append('displayOrder', '0');

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`, {
      method: 'POST',
      body: formData,
    }) as never;

    const response = await POST(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toContain('Invalid file type');
  });

  it('returns 201 for successful media upload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', user_metadata: { role: 'admin' } } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });

    const formData = new FormData();
    formData.append('file', new File(['abc'], 'image.png', { type: 'image/png' }));
    formData.append('displayOrder', '0');

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`, {
      method: 'POST',
      body: formData,
    }) as never;

    const response = await POST(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.mediaType).toBe('image');
    expect(mockUpload).toHaveBeenCalled();
    expect(mockMediaInsert).toHaveBeenCalled();
  });

  it('returns 500 when POST spot lookup has operational error', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', user_metadata: { role: 'admin' } } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: null,
      error: { code: '08006', message: 'connection failure' },
    });

    const formData = new FormData();
    formData.append('file', new File(['abc'], 'image.png', { type: 'image/png' }));
    formData.append('displayOrder', '0');

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media`, {
      method: 'POST',
      body: formData,
    }) as never;

    const response = await POST(request, { params: Promise.resolve({ id: spotId }) } as never);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe('Internal Server Error');
  });
});
