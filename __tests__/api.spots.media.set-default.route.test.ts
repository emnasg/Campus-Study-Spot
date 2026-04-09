import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/spots/[id]/media/[mid]/set-default/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockRpc = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();

const mockMediaMaybeSingle = vi.fn();
const mockMediaEqById = vi.fn();
const mockMediaEqBySpot = vi.fn();
const mockMediaSelect = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
    rpc: mockRpc,
  })),
}));

describe('app/api/spots/[id]/media/[mid]/set-default route', () => {
  const spotId = '11111111-1111-1111-1111-111111111111';
  const mediaId = '22222222-2222-2222-2222-222222222222';

  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockMediaEqById.mockReturnValue({ maybeSingle: mockMediaMaybeSingle });
    mockMediaEqBySpot.mockReturnValue({ eq: mockMediaEqById });
    mockMediaSelect.mockReturnValue({ eq: mockMediaEqBySpot });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return { select: mockSpotSelect };
      }

      if (table === 'spot_media') {
        return { select: mockMediaSelect };
      }

      return { select: vi.fn() };
    });

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });

    mockMediaMaybeSingle.mockResolvedValue({
      data: {
        id: mediaId,
        spot_id: spotId,
      },
      error: null,
    });
  });

  it('sets default media atomically via rpc', async () => {
    const updatedAt = new Date().toISOString();
    const updatedRow = {
      id: mediaId,
      spot_id: spotId,
      storage_path: `${spotId}/cover.png`,
      media_type: 'image',
      is_default_media: true,
      display_order: 0,
      uploaded_by: 'admin-1',
      created_at: updatedAt,
      updated_at: updatedAt,
      updated_by: 'admin-1',
    };

    const mockRpcSingle = vi.fn().mockResolvedValue({ data: updatedRow, error: null });
    mockRpc.mockReturnValue({ single: mockRpcSingle });

    const request = new Request(
      `http://localhost:3000/api/spots/${spotId}/media/${mediaId}/set-default`,
      { method: 'POST' }
    ) as never;

    const response = await POST(request, {
      params: Promise.resolve({ id: spotId, mid: mediaId }),
    } as never);

    const body = await response.json();

    expect(response.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith('set_default_spot_media', {
      p_spot_id: spotId,
      p_media_id: mediaId,
      p_updated_by: 'admin-1',
    });
    expect(body.data?.id).toBe(mediaId);
    expect(body.data?.isDefaultMedia).toBe(true);
  });

  it('returns 404 when rpc does not return a row', async () => {
    const mockRpcSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: 'PGRST116', message: 'No rows found' },
    });
    mockRpc.mockReturnValue({ single: mockRpcSingle });

    const request = new Request(
      `http://localhost:3000/api/spots/${spotId}/media/${mediaId}/set-default`,
      { method: 'POST' }
    ) as never;

    const response = await POST(request, {
      params: Promise.resolve({ id: spotId, mid: mediaId }),
    } as never);

    const body = await response.json();

    expect(response.status).toBe(404);
    expect(body.error).toBe('Not Found');
  });
});
