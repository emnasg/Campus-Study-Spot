import { describe, expect, it, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as checkoutTickets } from '@/app/api/tickets/checkout/route';
import { POST as syncTicketPurchase } from '@/app/api/tickets/sync/route';

const mockSessionsCreate = vi.fn();
const mockSessionsRetrieve = vi.fn();
const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('stripe', () => ({
  default: vi.fn().mockImplementation(() => ({
    checkout: {
      sessions: {
        create: mockSessionsCreate,
        retrieve: mockSessionsRetrieve,
      },
    },
  })),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

vi.mock('@/lib/supabase/rls', () => ({
  isRlsPolicyDenied: vi.fn(() => false),
  logRlsPolicyDenied: vi.fn(),
}));

describe('app/api/tickets/checkout route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_TICKET_SMALL_PRICE_ID = 'price_small';
    process.env.STRIPE_TICKET_LARGE_PRICE_ID = 'price_large';
  });

  it('returns 401 when user is not authenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost/api/tickets/checkout', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await checkoutTickets(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns checkout url for valid small bundle request', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com', app_metadata: {} } },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'ticket_bundles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    id: 'bundle-1',
                    bundle_name: 'Starter Bundle',
                    tickets_in_bundle: 10,
                    platform_price_cents: 500,
                    is_active: true,
                  },
                  error: null,
                }),
            }),
          }),
        };
      }

      if (table === 'subscriptions') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
              }),
            }),
          }),
        };
      }

      return {};
    });

    mockSessionsCreate.mockResolvedValue({ url: 'https://checkout.stripe.com/test-ticket' });

    const request = new Request('http://localhost/api/tickets/checkout', {
      method: 'POST',
      body: JSON.stringify({ bundleId: '66666666-6666-6666-6666-666666666666' }),
    }) as unknown as NextRequest;

    const response = await checkoutTickets(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.url).toBe('https://checkout.stripe.com/test-ticket');
    expect(mockSessionsCreate).toHaveBeenCalledTimes(1);
  });
});

describe('app/api/tickets/sync route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs ticket purchase and returns updated balance', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com', app_metadata: {} } },
      error: null,
    });

    mockSessionsRetrieve.mockResolvedValue({
      mode: 'payment',
      payment_status: 'paid',
      metadata: {
        student_id: 'user-1',
        purchase_type: 'ticket_bundle',
        bundle_id: 'bundle-1',
      },
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'ticket_transactions') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({ maybeSingle: () => Promise.resolve({ data: null, error: null }) }),
              }),
            }),
          }),
          insert: () => Promise.resolve({ error: null }),
        };
      }

      if (table === 'ticket_bundles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: { id: 'bundle-1', bundle_name: 'Starter Bundle', tickets_in_bundle: 10 },
                  error: null,
                }),
            }),
          }),
        };
      }

      if (table === 'student_ticket_balances') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: () =>
                Promise.resolve({
                  data: {
                    student_id: 'user-1',
                    tickets_remaining: 5,
                    created_at: '2026-03-26T12:00:00.000Z',
                    updated_at: '2026-03-26T12:00:00.000Z',
                  },
                  error: null,
                }),
            }),
          }),
          upsert: () => Promise.resolve({ error: null }),
        };
      }

      return {};
    });

    const request = new Request('http://localhost/api/tickets/sync?ticket_session_id=cs_test_123', {
      method: 'POST',
    }) as unknown as NextRequest;

    const response = await syncTicketPurchase(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.alreadyProcessed).toBe(false);
    expect(body.data.ticketsAdded).toBe(10);
    expect(body.data.balance.ticketsRemaining).toBe(15);
  });
});
