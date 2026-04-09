import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET, POST } from '@/app/api/spots/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

const mockSelectGet = vi.fn();
const mockNeqGet = vi.fn();
const mockEqGet = vi.fn();
const mockInGet = vi.fn();
const mockLteGet = vi.fn();
const mockGteGet = vi.fn();
const mockOverlapsGet = vi.fn();
const mockOrderGet = vi.fn();

const mockInsert = vi.fn();
const mockSelectPost = vi.fn();
const mockSinglePost = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
  })),
}));

const spotRow = {
  id: '11111111-1111-1111-1111-111111111111',
  admin_owner_id: 'admin-1',
  created_by: 'admin-1',
  updated_by: 'admin-1',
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

describe('app/api/spots route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    const getQueryChain = {
      neq: mockNeqGet,
      eq: mockEqGet,
      in: mockInGet,
      lte: mockLteGet,
      gte: mockGteGet,
      overlaps: mockOverlapsGet,
      order: mockOrderGet,
    };

    mockNeqGet.mockReturnValue(getQueryChain);
    mockEqGet.mockReturnValue(getQueryChain);
    mockInGet.mockReturnValue(getQueryChain);
    mockLteGet.mockReturnValue(getQueryChain);
    mockGteGet.mockReturnValue(getQueryChain);
    mockOverlapsGet.mockReturnValue(getQueryChain);
    mockOrderGet.mockResolvedValue({ data: [spotRow], error: null });

    mockSelectGet.mockReturnValue(getQueryChain);

    mockSinglePost.mockResolvedValue({ data: spotRow, error: null });
    mockSelectPost.mockReturnValue({ single: mockSinglePost });
    mockInsert.mockReturnValue({ select: mockSelectPost });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'spots') {
        return {
          select: mockSelectGet,
          insert: mockInsert,
        };
      }

      if (table === 'spot_media') {
        return {
          select: mockSelectGet,
        };
      }

      return {
        select: mockSelectGet,
      };
    });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost:3000/api/spots') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with mapped spots for authenticated GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.data[0].title).toBe('Library Quiet Pod');
    expect(body.data[0].spotType).toBe('standard');
    expect(body.data[0].extensionTicketCost).toBe(2);
    expect(body.data[0].media).toEqual([]);
  });

  it('filters draft spots for non-admin GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'student-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots') as never;
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(mockNeqGet).toHaveBeenCalledWith('status', 'draft');
  });

  it('does not apply draft exclusion for admin GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots?mine=true') as never;
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(mockNeqGet).not.toHaveBeenCalled();
    expect(mockEqGet).toHaveBeenCalledWith('admin_owner_id', 'admin-1');
  });

  it('returns 401 for unauthenticated POST', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'Test' }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 403 when non-admin user attempts POST', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: 'New Spot' }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
  });

  it('returns 400 with fieldErrors for invalid POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', user_metadata: { role: 'admin' } } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: '',
        location: '',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors.title?.[0]).toBe('Title is required');
    expect(body.fieldErrors.location?.[0]).toBe('Location is required');
  });

  it('returns openUntil field error when openUntil format is invalid', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Library Quiet Pod',
        location: 'Level 2, East Wing',
        capacity: 4,
        spotType: 'standard',
        experienceFeatures: [],
        restrictions: [],
        extensionAllowed: true,
        extensionTicketCost: 2,
        openFrom: '08:00',
        openUntil: '25:99:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.fieldErrors.openUntil?.[0]).toBeDefined();
    expect(body.fieldErrors.openFrom).toBeUndefined();
  });

  it('returns openUntil field error when opening time is not earlier than closing time', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Library Quiet Pod',
        location: 'Level 2, East Wing',
        capacity: 4,
        spotType: 'standard',
        experienceFeatures: [],
        restrictions: [],
        extensionAllowed: true,
        extensionTicketCost: 2,
        openFrom: '21:00',
        openUntil: '20:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.fieldErrors.openUntil?.[0]).toBe('Opening time must be earlier than closing time.');
    expect(body.fieldErrors.openFrom).toBeUndefined();
  });

  it('returns 201 for valid POST from admin and sets status to draft', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' }, user_metadata: {} } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Library Quiet Pod',
        location: 'Level 2, East Wing',
        capacity: 4,
        spotType: 'standard',
        experienceFeatures: [],
        restrictions: ['No food'],
        extensionAllowed: true,
        extensionTicketCost: 2,
        openFrom: '08:00',
        openUntil: '22:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.title).toBe('Library Quiet Pod');
    expect(body.data.spotType).toBe('standard');
    expect(body.data.adminOwnerId).toBe('admin-1');
    expect(body.data.createdBy).toBe('admin-1');
    expect(body.data.updatedBy).toBe('admin-1');
    expect(body.data.status).toBe('available');

    expect(mockInsert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          status: 'draft',
          admin_owner_id: 'admin-1',
          created_by: 'admin-1',
          updated_by: 'admin-1',
        }),
      ])
    );
  });

  it('returns 403 when insert is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', user_metadata: { role: 'admin' } } },
      error: null,
    });

    mockSinglePost.mockResolvedValue({
      data: null,
      error: { code: '42501', message: 'new row violates row-level security policy' },
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Policy Denied Spot',
        location: 'Level 4, West Wing',
        capacity: 2,
        spotType: 'standard',
        experienceFeatures: [],
        restrictions: [],
        extensionAllowed: false,
        extensionTicketCost: 0,
        openFrom: '08:00',
        openUntil: '18:00',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');
    expect(body.message).toContain('policy');
  });
});
