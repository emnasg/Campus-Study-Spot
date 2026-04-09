import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DELETE } from '@/app/api/spots/[id]/media/[mid]/route';

const { mockDeleteCloudinaryAsset } = vi.hoisted(() => ({
  mockDeleteCloudinaryAsset: vi.fn(),
}));

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockStorageFrom = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();

const mockMediaSingle = vi.fn();
const mockMediaEqBySpot = vi.fn();
const mockMediaEqById = vi.fn();
const mockMediaSelect = vi.fn();

const mockDeleteEqBySpot = vi.fn();
const mockDeleteEqById = vi.fn();
const mockMediaDelete = vi.fn();

const mockStorageRemove = vi.fn();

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
  deleteCloudinaryAsset: mockDeleteCloudinaryAsset,
}));

describe('app/api/spots/[id]/media/[mid] route', () => {
  const spotId = '11111111-1111-1111-1111-111111111111';
  const mediaId = '22222222-2222-2222-2222-222222222222';

  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockMediaEqBySpot.mockReturnValue({ single: mockMediaSingle });
    mockMediaEqById.mockReturnValue({ eq: mockMediaEqBySpot });
    mockMediaSelect.mockReturnValue({ eq: mockMediaEqById });

    mockDeleteEqBySpot.mockResolvedValue({ error: null });
    mockDeleteEqById.mockReturnValue({ eq: mockDeleteEqBySpot });
    mockMediaDelete.mockReturnValue({ eq: mockDeleteEqById });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotSelect };
      }

      if (table === 'spot_media') {
        return {
          select: mockMediaSelect,
          delete: mockMediaDelete,
        };
      }

      return { select: vi.fn() };
    });

    mockStorageFrom.mockReturnValue({
      remove: mockStorageRemove,
    });

    mockStorageRemove.mockResolvedValue({ data: null, error: null });
    mockSpotSingle.mockResolvedValue({ data: { admin_owner_id: 'admin-1' }, error: null });
    mockMediaSingle.mockResolvedValue({
      data: {
        id: mediaId,
        storage_path: `${spotId}/asset.png`,
        media_provider: 'supabase',
        cloudinary_public_id: null,
      },
      error: null,
    });
    mockDeleteCloudinaryAsset.mockResolvedValue(undefined);
  });

  it('returns 403 for non-admin delete', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media/${mediaId}`, {
      method: 'DELETE',
    }) as never;

    const response = await DELETE(request, {
      params: Promise.resolve({ id: spotId, mid: mediaId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 200 for admin owner delete', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media/${mediaId}`, {
      method: 'DELETE',
    }) as never;

    const response = await DELETE(request, {
      params: Promise.resolve({ id: spotId, mid: mediaId }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.message).toContain('deleted');
    expect(mockStorageRemove).toHaveBeenCalledWith([`${spotId}/asset.png`]);
    expect(mockMediaDelete).toHaveBeenCalled();
  });

  it('deletes cloudinary assets for cloudinary-backed media', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    mockMediaSingle.mockResolvedValue({
      data: {
        id: mediaId,
        storage_path: 'cloudinary/spot-media/example-id',
        media_provider: 'cloudinary',
        cloudinary_public_id: 'spot-media/example-id',
      },
      error: null,
    });

    const request = new Request(`http://localhost:3000/api/spots/${spotId}/media/${mediaId}`, {
      method: 'DELETE',
    }) as never;

    const response = await DELETE(request, {
      params: Promise.resolve({ id: spotId, mid: mediaId }),
    } as never);

    expect(response.status).toBe(200);
    expect(mockDeleteCloudinaryAsset).toHaveBeenCalledWith('spot-media/example-id', 'image');
    expect(mockStorageRemove).not.toHaveBeenCalled();
  });
});
