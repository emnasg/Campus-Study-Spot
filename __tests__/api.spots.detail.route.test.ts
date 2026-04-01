import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET } from '@/app/api/spots/[id]/route';

const mockGetUser = vi.fn();
const mockSelectSingle = vi.fn();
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

const spotRow = {
  id: '11111111-1111-1111-1111-111111111111',
  admin_owner_id: 'admin-1',
  title: 'Library Quiet Pod',
  location: 'Level 2, East Wing',
  capacity: 4,
  spot_type: 'standard',
  experience_features: [],
  restrictions: ['No food'],
  extension_allowed: true,
  extension_ticket_cost: 2,
  open_from: '08:00:00',
  open_until: '22:00:00',
  status: 'available',
  created_at: '2026-03-26T12:00:00.000Z',
  updated_at: '2026-03-26T12:00:00.000Z',
};

describe('app/api/spots/[id] route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock the chain: select('*').eq('id', id).single()
    mockEq.mockReturnValue({ single: mockSelectSingle });
    mockSelect.mockReturnValue({ eq: mockEq });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockSelectSingle.mockResolvedValue({ data: null, error: null });

    const request = new Request(
      'http://localhost:3000/api/spots/11111111-1111-1111-1111-111111111111'
    ) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: '11111111-1111-1111-1111-111111111111' }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with spot data for authenticated GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSelectSingle.mockResolvedValue({ data: spotRow, error: null });

    const request = new Request(
      'http://localhost:3000/api/spots/11111111-1111-1111-1111-111111111111'
    ) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: '11111111-1111-1111-1111-111111111111' }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toBeDefined();
    expect(body.data.title).toBe('Library Quiet Pod');
    expect(body.data.spotType).toBe('standard');
    expect(body.data.extensionTicketCost).toBe(2);
    expect(body.data.capacity).toBe(4);
  });

  it('returns 404 when spot not found', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
      error: null,
    });
    mockSelectSingle.mockResolvedValue({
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
    mockSelectSingle.mockResolvedValue({
      data: null,
      error: {
        code: '42501',
        message: 'new row violates row-level security policy',
      },
    });

    const request = new Request(
      'http://localhost:3000/api/spots/11111111-1111-1111-1111-111111111111'
    ) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: '11111111-1111-1111-1111-111111111111' }),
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
    mockSelectSingle.mockRejectedValue(new Error('Database connection failed'));

    const request = new Request(
      'http://localhost:3000/api/spots/11111111-1111-1111-1111-111111111111'
    ) as never;
    const response = await GET(request, {
      params: Promise.resolve({ id: '11111111-1111-1111-1111-111111111111' }),
    } as never);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toBe('Internal Server Error');
  });
});
