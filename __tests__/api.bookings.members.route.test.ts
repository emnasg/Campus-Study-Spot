import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as getMembers, POST as postMembers } from '@/app/api/bookings/[id]/members/route';
import { PATCH as patchMemberInvite } from '@/app/api/bookings/[id]/members/[memberId]/route';

const { mockCreateClient, mockCreateServiceClient } = vi.hoisted(() => ({
  mockCreateClient: vi.fn(),
  mockCreateServiceClient: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: mockCreateClient,
}));

vi.mock('@/lib/supabase/service', () => ({
  createServiceClient: mockCreateServiceClient,
}));

function eqChain<T>(result: { data: T; error: unknown }) {
  const chain = {
    eq: vi.fn(),
    maybeSingle: vi.fn(async () => result),
  };
  chain.eq.mockReturnValue(chain);
  return chain;
}

function orderChain<T>(result: { data: T; error: unknown }) {
  const chain = {
    eq: vi.fn(),
    order: vi.fn(async () => result),
  };
  chain.eq.mockReturnValue(chain);
  return chain;
}

describe('booking members workflow routes', () => {
  const bookingId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const captainId = '11111111-1111-4111-8111-111111111111';
  const memberId = '22222222-2222-4222-8222-222222222222';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns unauthorized for GET when not signed in', async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: null },
          error: null,
        })),
      },
      from: vi.fn(),
    });

    const response = await getMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    expect(response.status).toBe(401);
  });

  it('returns members for captain on GET', async () => {
    const ownerLookup = eqChain({
      data: { id: bookingId },
      error: null,
    });

    const memberLookup = eqChain({
      data: null,
      error: null,
    });

    const memberList = orderChain({
      data: [
        {
          booking_id: bookingId,
          member_id: memberId,
          invite_status: 'pending',
          approved_at: null,
          created_at: '2026-04-08T10:00:00.000Z',
        },
      ],
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: captainId, app_metadata: {} } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === 'bookings') {
          return {
            select: vi.fn(() => ownerLookup),
          };
        }

        if (table === 'booking_members') {
          return {
            select: vi.fn((columns: string) =>
              columns === 'booking_id' ? memberLookup : memberList
            ),
          };
        }

        return {};
      }),
    });

    const response = await getMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].bookingId).toBe(bookingId);
  });

  it('returns forbidden for GET when user is neither captain nor invited member', async () => {
    const ownerLookup = eqChain({
      data: null,
      error: null,
    });

    const memberLookup = eqChain({
      data: null,
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: '33333333-3333-4333-8333-333333333333', app_metadata: {} } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === 'bookings') {
          return {
            select: vi.fn(() => ownerLookup),
          };
        }

        if (table === 'booking_members') {
          return {
            select: vi.fn(() => memberLookup),
          };
        }

        return {};
      }),
    });

    const response = await getMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    expect(response.status).toBe(403);
  });

  it('invites members for a pending group booking as captain', async () => {
    const bookingLookup = eqChain({
      data: {
        id: bookingId,
        spot_id: '44444444-4444-4444-8444-444444444444',
        student_id: captainId,
        booking_type: 'group',
        start_time: '2026-04-08T10:00:00.000Z',
        end_time: '2026-04-08T11:00:00.000Z',
        status: 'pending_approval',
      },
      error: null,
    });

    const overlapLookup = {
      eq: vi.fn(() => ({
        in: vi.fn(() => ({
          lt: vi.fn(() => ({
            gt: vi.fn(async () => ({
              data: [{ id: bookingId, booking_type: 'group' }],
              error: null,
            })),
          })),
        })),
      })),
    };

    const spotLookup = {
      eq: vi.fn(() => ({
        single: vi.fn(async () => ({
          data: {
            id: '44444444-4444-4444-8444-444444444444',
            capacity: 4,
            allowed_booking_mode: 'both',
          },
          error: null,
        })),
      })),
    };

    const memberCountLookup = {
      in: vi.fn(() => ({
        in: vi.fn(async () => ({
          data: [{ booking_id: bookingId, count: 0 }],
          error: null,
        })),
      })),
    };

    const mockFrom = vi.fn((table: string) => {
      if (table === 'bookings') {
        return {
          select: vi.fn((columns: string) =>
            columns === 'id,booking_type' ? overlapLookup : bookingLookup
          ),
        };
      }

      if (table === 'spots') {
        return {
          select: vi.fn(() => spotLookup),
        };
      }

      if (table === 'booking_members') {
        return {
          select: vi.fn(() => memberCountLookup),
          insert: vi.fn(() => ({
            select: vi.fn(async () => ({
              data: [
                {
                  booking_id: bookingId,
                  member_id: memberId,
                  invite_status: 'pending',
                  approved_at: null,
                  created_at: '2026-04-08T10:00:00.000Z',
                },
              ],
              error: null,
            })),
          })),
        };
      }

      return {};
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: captainId, app_metadata: {} } },
          error: null,
        })),
      },
      from: mockFrom,
    });

    const response = await postMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ memberIds: [memberId] }),
      }) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].memberId).toBe(memberId);
    expect(body.data[0].inviteStatus).toBe('pending');
  });

  it('resolves invite emails using service-role RPC after booking checks', async () => {
    const bookingLookup = eqChain({
      data: {
        id: bookingId,
        spot_id: '44444444-4444-4444-8444-444444444444',
        student_id: captainId,
        booking_type: 'group',
        start_time: '2026-04-08T10:00:00.000Z',
        end_time: '2026-04-08T11:00:00.000Z',
        status: 'pending_approval',
      },
      error: null,
    });

    const overlapLookup = {
      eq: vi.fn(() => ({
        in: vi.fn(() => ({
          lt: vi.fn(() => ({
            gt: vi.fn(async () => ({
              data: [{ id: bookingId, booking_type: 'group' }],
              error: null,
            })),
          })),
        })),
      })),
    };

    const spotLookup = {
      eq: vi.fn(() => ({
        single: vi.fn(async () => ({
          data: {
            id: '44444444-4444-4444-8444-444444444444',
            capacity: 4,
            allowed_booking_mode: 'both',
          },
          error: null,
        })),
      })),
    };

    const memberCountLookup = {
      in: vi.fn(() => ({
        in: vi.fn(async () => ({
          data: [{ booking_id: bookingId, count: 0 }],
          error: null,
        })),
      })),
    };

    const mockFrom = vi.fn((table: string) => {
      if (table === 'bookings') {
        return {
          select: vi.fn((columns: string) =>
            columns === 'id,booking_type' ? overlapLookup : bookingLookup
          ),
        };
      }

      if (table === 'spots') {
        return {
          select: vi.fn(() => spotLookup),
        };
      }

      if (table === 'booking_members') {
        return {
          select: vi.fn(() => memberCountLookup),
          insert: vi.fn(() => ({
            select: vi.fn(async () => ({
              data: [
                {
                  booking_id: bookingId,
                  member_id: memberId,
                  invite_status: 'pending',
                  approved_at: null,
                  created_at: '2026-04-08T10:00:00.000Z',
                },
              ],
              error: null,
            })),
          })),
        };
      }

      return {};
    });

    const mockServiceRpc = vi.fn(async () => ({
      data: [{ id: memberId, email: 'member@example.com' }],
      error: null,
    }));

    mockCreateServiceClient.mockReturnValue({
      rpc: mockServiceRpc,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: captainId, app_metadata: {} } },
          error: null,
        })),
      },
      from: mockFrom,
    });

    const response = await postMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ inviteEmails: ['member@example.com'] }),
      }) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    const body = await response.json();

    expect(response.status).toBe(201);
    expect(mockCreateServiceClient).toHaveBeenCalledTimes(1);
    expect(mockServiceRpc).toHaveBeenCalledWith('resolve_profile_ids_by_emails', {
      emails: ['member@example.com'],
    });
    expect(body.data[0].memberId).toBe(memberId);
  });

  it('returns 409 when invites would exceed capacity', async () => {
    const bookingLookup = eqChain({
      data: {
        id: bookingId,
        spot_id: '44444444-4444-4444-8444-444444444444',
        student_id: captainId,
        booking_type: 'group',
        start_time: '2026-04-08T10:00:00.000Z',
        end_time: '2026-04-08T11:00:00.000Z',
        status: 'pending_approval',
      },
      error: null,
    });

    const overlapLookup = {
      eq: vi.fn(() => ({
        in: vi.fn(() => ({
          lt: vi.fn(() => ({
            gt: vi.fn(async () => ({
              data: [{ id: bookingId, booking_type: 'group' }],
              error: null,
            })),
          })),
        })),
      })),
    };

    const spotLookup = {
      eq: vi.fn(() => ({
        single: vi.fn(async () => ({
          data: {
            id: '44444444-4444-4444-8444-444444444444',
            capacity: 2,
            allowed_booking_mode: 'both',
          },
          error: null,
        })),
      })),
    };

    const memberCountLookup = {
      in: vi.fn(() => ({
        in: vi.fn(async () => ({
          data: [{ booking_id: bookingId, count: 1 }],
          error: null,
        })),
      })),
    };

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: captainId, app_metadata: {} } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === 'bookings') {
          return {
            select: vi.fn((columns: string) =>
              columns === 'id,booking_type' ? overlapLookup : bookingLookup
            ),
          };
        }

        if (table === 'spots') {
          return {
            select: vi.fn(() => spotLookup),
          };
        }

        if (table === 'booking_members') {
          return {
            select: vi.fn(() => memberCountLookup),
            insert: vi.fn(),
          };
        }

        return {};
      }),
    });

    const response = await postMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ memberIds: [memberId] }),
      }) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    const body = await response.json();
    expect(response.status).toBe(409);
    expect(body.message).toContain('No seats remain');
  });

  it('rejects inviting the captain as a member', async () => {
    const bookingLookup = eqChain({
      data: {
        id: bookingId,
        spot_id: '44444444-4444-4444-8444-444444444444',
        student_id: captainId,
        booking_type: 'group',
        start_time: '2026-04-08T10:00:00.000Z',
        end_time: '2026-04-08T11:00:00.000Z',
        status: 'pending_approval',
      },
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: captainId, app_metadata: {} } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table === 'bookings') {
          return { select: vi.fn(() => bookingLookup) };
        }
        return {};
      }),
    });

    const response = await postMembers(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ memberIds: [captainId] }),
      }) as never,
      { params: Promise.resolve({ id: bookingId }) }
    );

    const body = await response.json();
    expect(response.status).toBe(400);
    expect(body.message).toContain('Captain cannot be invited');
  });

  it('allows an invited member to approve their invite', async () => {
    const initialInviteLookup = eqChain({
      data: {
        booking_id: bookingId,
        member_id: memberId,
        invite_status: 'pending',
        approved_at: null,
        created_at: '2026-04-08T10:00:00.000Z',
      },
      error: null,
    });

    const updatedInviteLookup = eqChain({
      data: {
        booking_id: bookingId,
        member_id: memberId,
        invite_status: 'approved',
        approved_at: '2026-04-08T10:01:00.000Z',
        created_at: '2026-04-08T10:00:00.000Z',
      },
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: vi.fn(async () => ({
          data: { user: { id: memberId, app_metadata: {} } },
          error: null,
        })),
      },
      from: vi.fn((table: string) => {
        if (table !== 'booking_members') {
          return {};
        }

        return {
          select: vi.fn(() => initialInviteLookup),
          update: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                eq: vi.fn(() => ({
                  select: vi.fn(() => updatedInviteLookup),
                })),
              })),
            })),
          })),
        };
      }),
    });

    const response = await patchMemberInvite(
      new Request(`http://localhost:3000/api/bookings/${bookingId}/members/${memberId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ inviteStatus: 'approved' }),
      }) as never,
      {
        params: Promise.resolve({
          id: bookingId,
          memberId,
        }),
      }
    );

    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.data.inviteStatus).toBe('approved');
  });
});
