import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/spots/[id]/media/route';

const {
  mockIsCloudinaryConfigured,
  mockUploadImageToCloudinary,
  mockUploadVideoToCloudinary,
  mockBuildImageVariantUrls,
  mockBuildCloudinaryVideoUrl,
  mockBuildCloudinaryVideoThumbnailUrl,
  mockDeleteCloudinaryImage,
  mockDeleteCloudinaryAsset,
} = vi.hoisted(() => ({
  mockIsCloudinaryConfigured: vi.fn(),
  mockUploadImageToCloudinary: vi.fn(),
  mockUploadVideoToCloudinary: vi.fn(),
  mockBuildImageVariantUrls: vi.fn(),
  mockBuildCloudinaryVideoUrl: vi.fn(),
  mockBuildCloudinaryVideoThumbnailUrl: vi.fn(),
  mockDeleteCloudinaryImage: vi.fn(),
  mockDeleteCloudinaryAsset: vi.fn(),
}));

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockStorageFrom = vi.fn();

const mockSpotSingle = vi.fn();
const mockSpotEq = vi.fn();
const mockSpotSelect = vi.fn();

const mockMediaOrder = vi.fn();
const mockMediaEq = vi.fn();
const mockMediaDefaultEq = vi.fn();
const mockMediaDefaultEqFlag = vi.fn();
const mockMediaDefaultMaybeSingle = vi.fn();
const mockMediaSelect = vi.fn();
const mockMediaInsert = vi.fn();
const mockMediaInsertSelect = vi.fn();
const mockMediaInsertSingle = vi.fn();

const mockUpload = vi.fn();
const mockRemove = vi.fn();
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
  isCloudinaryConfigured: mockIsCloudinaryConfigured,
  uploadImageToCloudinary: mockUploadImageToCloudinary,
  uploadVideoToCloudinary: mockUploadVideoToCloudinary,
  buildImageVariantUrls: mockBuildImageVariantUrls,
  buildCloudinaryVideoUrl: mockBuildCloudinaryVideoUrl,
  buildCloudinaryVideoThumbnailUrl: mockBuildCloudinaryVideoThumbnailUrl,
  deleteCloudinaryImage: mockDeleteCloudinaryImage,
  deleteCloudinaryAsset: mockDeleteCloudinaryAsset,
}));

const spotId = '11111111-1111-1111-1111-111111111111';

const mediaRow = {
  id: 'media-1',
  spot_id: spotId,
  storage_path: `${spotId}/media-file.png`,
  media_provider: 'supabase',
  cloudinary_public_id: null,
  optimized_variants: null,
  media_type: 'image',
  display_order: 0,
  uploaded_by: 'admin-1',
  created_at: '2026-03-26T12:10:00.000Z',
  updated_at: '2026-03-26T12:10:00.000Z',
  updated_by: 'admin-1',
};

describe('app/api/spots/[id]/media route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSpotEq.mockReturnValue({ single: mockSpotSingle });
    mockSpotSelect.mockReturnValue({ eq: mockSpotEq });

    mockMediaEq.mockReturnValue({ order: mockMediaOrder });
    mockMediaDefaultEq.mockReturnValue({ eq: mockMediaDefaultEqFlag });
    mockMediaDefaultEqFlag.mockReturnValue({ maybeSingle: mockMediaDefaultMaybeSingle });
    mockMediaSelect.mockImplementation((columns?: string) => {
      if (columns === 'id') {
        return { eq: mockMediaDefaultEq };
      }
      return { eq: mockMediaEq };
    });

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
      createSignedUrl: mockCreateSignedUrl,
    });

    mockUpload.mockResolvedValue({ data: { path: mediaRow.storage_path }, error: null });
    mockRemove.mockResolvedValue({ data: null, error: null });
    mockIsCloudinaryConfigured.mockReturnValue(false);
    mockUploadImageToCloudinary.mockResolvedValue({
      publicId: `spot-media/${spotId}/cloudinary-image`,
      secureUrl: 'https://res.cloudinary.com/demo/image/upload/spot-media/cloudinary-image.jpg',
      variants: {
        thumb: {
          webp: 'https://res.cloudinary.com/demo/image/upload/w_320/spot-media/cloudinary-image.webp',
          avif: 'https://res.cloudinary.com/demo/image/upload/w_320/spot-media/cloudinary-image.avif',
        },
        card: {
          webp: 'https://res.cloudinary.com/demo/image/upload/w_640/spot-media/cloudinary-image.webp',
          avif: 'https://res.cloudinary.com/demo/image/upload/w_640/spot-media/cloudinary-image.avif',
        },
        full: {
          webp: 'https://res.cloudinary.com/demo/image/upload/w_1280/spot-media/cloudinary-image.webp',
          avif: 'https://res.cloudinary.com/demo/image/upload/w_1280/spot-media/cloudinary-image.avif',
        },
      },
    });
    mockBuildImageVariantUrls.mockReturnValue({
      thumb: { webp: 'thumb-webp', avif: 'thumb-avif' },
      card: { webp: 'card-webp', avif: 'card-avif' },
      full: { webp: 'full-webp', avif: 'full-avif' },
    });
    mockDeleteCloudinaryImage.mockResolvedValue(undefined);
    mockDeleteCloudinaryAsset.mockResolvedValue(undefined);
    mockUploadVideoToCloudinary.mockResolvedValue({
      publicId: `spot-media/${spotId}/cloudinary-video`,
      secureUrl: 'https://res.cloudinary.com/demo/video/upload/spot-media/cloudinary-video.mp4',
      thumbnailUrl:
        'https://res.cloudinary.com/demo/video/upload/so_1,w_640/spot-media/cloudinary-video.jpg',
    });
    mockBuildCloudinaryVideoUrl.mockReturnValue(
      'https://res.cloudinary.com/demo/video/upload/spot-media/cloudinary-video.mp4'
    );
    mockBuildCloudinaryVideoThumbnailUrl.mockReturnValue(
      'https://res.cloudinary.com/demo/video/upload/so_1,w_640/spot-media/cloudinary-video.jpg'
    );
    mockMediaDefaultMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockCreateSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://signed.example/media-file.png' },
      error: null,
    });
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
    expect(body.data[0].signedUrl).toBe('https://signed.example/media-file.png');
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
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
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
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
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
    expect(body.data.updatedBy).toBe('admin-1');
    expect(mockUpload).toHaveBeenCalled();
    expect(mockMediaInsert).toHaveBeenCalled();
  });

  it('uploads images to Cloudinary when configured', async () => {
    mockIsCloudinaryConfigured.mockReturnValue(true);
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });

    mockMediaInsertSingle.mockResolvedValue({
      data: {
        ...mediaRow,
        media_provider: 'cloudinary',
        cloudinary_public_id: 'spot-media/some-image-id',
        optimized_variants: {
          thumb: { webp: 'thumb-webp', avif: 'thumb-avif' },
          card: { webp: 'card-webp', avif: 'card-avif' },
          full: { webp: 'full-webp', avif: 'full-avif' },
        },
      },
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
    expect(body.data.provider).toBe('cloudinary');
    expect(mockUploadImageToCloudinary).toHaveBeenCalled();
    expect(mockUpload).not.toHaveBeenCalled();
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

  it('deletes uploaded cloudinary image when metadata insert fails', async () => {
    mockIsCloudinaryConfigured.mockReturnValue(true);
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });
    mockSpotSingle.mockResolvedValue({
      data: { id: spotId, admin_owner_id: 'admin-1' },
      error: null,
    });
    mockMediaInsertSingle.mockResolvedValue({
      data: null,
      error: { code: '23505', message: 'duplicate key value violates unique constraint' },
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
    expect(body.message).toBe('Failed to save cloud image metadata');
    expect(mockDeleteCloudinaryImage).toHaveBeenCalledWith(`spot-media/${spotId}/cloudinary-image`);
    expect(mockRemove).not.toHaveBeenCalled();
  });
});
