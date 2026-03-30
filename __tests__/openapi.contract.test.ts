import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openApiSpec, implementedApiPaths } from '@/lib/openapi/spec';
import { GET as getHealth } from '@/app/api/health/route';
import { GET as getExample, POST as postExample } from '@/app/api/example/route';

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

describe('OpenAPI contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockSelect.mockReturnValue({
      order: mockOrder,
    });

    mockOrder.mockResolvedValue({
      data: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          title: 'Quiet Library Pod',
          description: 'Silent zone near the window',
          created_at: '2026-03-26T12:00:00.000Z',
        },
      ],
      error: null,
    });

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

  it('documents all currently implemented route handler paths', () => {
    expect(Object.keys(openApiSpec.paths).sort()).toEqual([...implementedApiPaths].sort());
  });

  it('documents the health response shape used by the handler', async () => {
    const response = await getHealth();
    const body = await response.json();
    const documentedExample =
      openApiSpec.paths['/api/health'].get.responses['200'].content['application/json'].example;

    expect(response.status).toBe(200);
    expect(Object.keys(body).sort()).toEqual(Object.keys(documentedExample).sort());
    expect(body.status).toBe(documentedExample.status);
    expect(body.environment).toEqual(expect.any(String));
    expect(new Date(body.timestamp).toString()).not.toBe('Invalid Date');
  });

  it('documents the example collection success response shape', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });

    const response = await getExample();
    const body = await response.json();
    const documentedExample =
      openApiSpec.paths['/api/example'].get.responses['200'].content['application/json'].example;

    expect(response.status).toBe(200);
    expect(body.message).toBe(documentedExample.message);
    expect(body.data[0]).toEqual(documentedExample.data[0]);
  });

  it('documents the example validation error shape', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });

    const response = await postExample(
      new Request('http://localhost:3000/api/example', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: '', description: '' }),
      }) as never
    );
    const body = await response.json();
    const documentedExample =
      openApiSpec.paths['/api/example'].post.responses['400'].content['application/json'].examples
        .validationFailure.value;

    expect(response.status).toBe(400);
    expect(body).toEqual(documentedExample);
  });

  it('documents the example create success response shape', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'user-1' } }, error: null });

    const response = await postExample(
      new Request('http://localhost:3000/api/example', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          title: 'Engineering Building Nook',
          description: 'Power outlets and quiet after 2PM',
        }),
      }) as never
    );
    const body = await response.json();
    const documentedExample =
      openApiSpec.paths['/api/example'].post.responses['201'].content['application/json'].example;

    expect(response.status).toBe(201);
    expect(body).toEqual(documentedExample);
  });
});
