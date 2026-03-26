import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GET, POST } from '@/app/api/example/route';

const mockGetUser = vi.fn();
const mockSelect = vi.fn();
const mockOrder = vi.fn();
const mockInsert = vi.fn();
const mockSingle = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: vi.fn(() => ({
      select: mockSelect,
      order: mockOrder,
      insert: mockInsert,
    })),
  })),
}));

describe('app/api/example route', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSelect.mockReturnValue({
      order: mockOrder,
    });

    mockOrder.mockResolvedValue({ data: [], error: null });

    mockInsert.mockReturnValue({
      select: () => ({
        single: mockSingle,
      }),
    });

    mockSingle.mockResolvedValue({
      data: {
        id: '11111111-1111-1111-1111-111111111111',
        title: 'Quiet Library Pod',
        description: 'Silent zone near the window',
        created_at: '2026-03-26T12:00:00.000Z',
      },
      error: null,
    });
  });

  it('returns 401 for unauthenticated GET', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 400 with field errors for invalid POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/example', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: '', description: '' }),
    });

    const response = await POST(request as never);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.message).toBe('Validation failed');
    expect(body.fieldErrors.title?.[0]).toBe('Title is required');
    expect(body.fieldErrors.description?.[0]).toBe('Description is required');
  });

  it('returns 201 for valid POST payload', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });

    const request = new Request('http://localhost:3000/api/example', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        title: 'Engineering Building Nook',
        description: 'Power outlets and quiet after 2PM',
      }),
    });

    const response = await POST(request as never);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data.title).toBe('Quiet Library Pod');
  });
});
