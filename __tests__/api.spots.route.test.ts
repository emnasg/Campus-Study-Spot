import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET, POST } from '@/app/api/spots/route';

const mockGetUser = vi.fn();

// Mocks for the GET chain: from().select() → eq() → order()
const mockOrderGet = vi.fn();
const mockEqGet = vi.fn();
const mockSelectGet = vi.fn();

// Mocks for the POST chain: from().insert() → select() → single()
const mockSinglePost = vi.fn();
const mockSelectPost = vi.fn();
const mockInsert = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: mockSelectGet,
      insert: mockInsert,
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

describe('app/api/spots route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // GET chain: select() → { eq, order }
    // The GET handler may call .eq() conditionally, then .order()
    // For the basic GET test (no query filters), the chain is select → order
    mockEqGet.mockReturnValue({ eq: mockEqGet, order: mockOrderGet });
    mockOrderGet.mockResolvedValue({ data: [spotRow], error: null });
    mockSelectGet.mockReturnValue({ eq: mockEqGet, order: mockOrderGet });

    // POST chain: insert() → { select() → { single() } }
    mockSinglePost.mockResolvedValue({ data: spotRow, error: null });
    mockSelectPost.mockReturnValue({ single: mockSinglePost });
    mockInsert.mockReturnValue({ select: mockSelectPost });
  });

  // ─── GET tests ───────────────────────────────────────────────────────────

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost:3000/api/spots') as never;
    const response = await GET(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 200 with spot array for authenticated GET', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', app_metadata: {} } },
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
  });

  // ─── POST tests ──────────────────────────────────────────────────────────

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
      data: { user: { id: 'user-1', app_metadata: {} } },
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

  it('returns 400 with field errors for invalid POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' } } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/spots', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: '',
        location: '',
        // missing required fields
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors.title?.[0]).toBe('Title is required');
    expect(body.fieldErrors.location?.[0]).toBe('Location is required');
  });

  it('returns 400 for invalid time values in POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' } } },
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
        extensionAllowed: false,
        extensionTicketCost: 0,
        openFrom: '24:00',
        openUntil: '99:99',
      }),
    }) as never;

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors.openFrom?.[0]).toBe('openFrom must be a valid 24-hour time');
    expect(body.fieldErrors.openUntil?.[0]).toBe('openUntil must be a valid 24-hour time');
  });

  it('returns 201 for valid POST from admin', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' } } },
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
  });

  it('returns 403 when insert is denied by RLS policy', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'admin-1', app_metadata: { role: 'admin' } } },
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
