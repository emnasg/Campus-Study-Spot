// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/lib/test-utils';
import MyBookingsPanel from '@/app/(dashboard)/dashboard/my-bookings/MyBookingsPanel';

const showToast = vi.fn();

vi.mock('@/components/ui/toast', async () => {
  const actual =
    await vi.importActual<typeof import('@/components/ui/toast')>('@/components/ui/toast');
  return {
    ...actual,
    useToast: () => ({
      showToast,
      dismissToast: vi.fn(),
    }),
  };
});

vi.mock('@/components/layout/AuthProvider', () => ({
  useAuth: () => ({
    user: {
      id: 'user-1',
      email: 'student@example.com',
      user_metadata: {},
      app_metadata: { role: 'user' },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    },
  }),
}));

const baseBookings = [
  {
    id: 'booking-reserved',
    spotId: 'spot-1',
    studentId: 'user-1',
    bookingType: 'solo',
    captainId: null,
    approvedMembersCount: 0,
    approvalDeadline: null,
    startTime: '2026-04-10T13:00:00.000Z',
    endTime: '2026-04-10T14:00:00.000Z',
    wasExtended: false,
    ticketsUsed: 0,
    status: 'reserved',
    createdAt: '2026-04-10T12:00:00.000Z',
    updatedAt: '2026-04-10T12:00:00.000Z',
  },
  {
    id: 'booking-in-use',
    spotId: 'spot-2',
    studentId: 'user-1',
    bookingType: 'solo',
    captainId: null,
    approvedMembersCount: 0,
    approvalDeadline: null,
    startTime: '2026-04-10T14:00:00.000Z',
    endTime: '2026-04-10T16:00:00.000Z',
    wasExtended: false,
    ticketsUsed: 0,
    status: 'in_use',
    createdAt: '2026-04-10T12:00:00.000Z',
    updatedAt: '2026-04-10T12:00:00.000Z',
  },
  {
    id: 'booking-completed',
    spotId: 'spot-3',
    studentId: 'user-1',
    bookingType: 'solo',
    captainId: null,
    approvedMembersCount: 0,
    approvalDeadline: null,
    startTime: '2026-04-09T10:00:00.000Z',
    endTime: '2026-04-09T11:00:00.000Z',
    wasExtended: false,
    ticketsUsed: 0,
    status: 'completed',
    createdAt: '2026-04-09T09:00:00.000Z',
    updatedAt: '2026-04-09T09:00:00.000Z',
  },
];

const baseSpots = [
  {
    id: 'spot-1',
    title: 'Library Room A',
    location: 'Main Library',
    spotType: 'standard',
    extensionAllowed: false,
    extensionTicketCost: 1,
  },
  {
    id: 'spot-2',
    title: 'Premium Pod',
    location: 'Innovation Lab',
    spotType: 'premium',
    extensionAllowed: true,
    extensionTicketCost: 2,
  },
  {
    id: 'spot-3',
    title: 'Archive Booth',
    location: 'Library Basement',
    spotType: 'standard',
    extensionAllowed: false,
    extensionTicketCost: 1,
  },
];

describe('MyBookingsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows only active or scheduled booking statuses', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/bookings') {
        return {
          ok: true,
          json: async () => ({ data: baseBookings }),
        } as Response;
      }

      if (url === '/api/spots') {
        return {
          ok: true,
          json: async () => ({ data: baseSpots }),
        } as Response;
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyBookingsPanel scenario="live" />);

    expect((await screen.findAllByText('Library Room A - Main Library')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Premium Pod - Innovation Lab')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Archive Booth - Library Basement')).not.toBeInTheDocument();
  });

  it('shows countdown only for in-use bookings', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-04-10T14:00:00.000Z').getTime());

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/bookings') {
        return {
          ok: true,
          json: async () => ({ data: baseBookings }),
        } as Response;
      }

      if (url === '/api/spots') {
        return {
          ok: true,
          json: async () => ({ data: baseSpots }),
        } as Response;
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyBookingsPanel scenario="live" />);

    const countdowns = await screen.findAllByText('2:00 hrs left');
    expect(countdowns.length).toBeGreaterThan(0);
  });

  it('opens extension modal and submits new end time for extension', async () => {
    const extensionPostSpy: Array<{ newEndTime: string }> = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/bookings' && method === 'GET') {
        return {
          ok: true,
          json: async () => ({ data: baseBookings }),
        } as Response;
      }

      if (url === '/api/spots' && method === 'GET') {
        return {
          ok: true,
          json: async () => ({ data: baseSpots }),
        } as Response;
      }

      if (url === '/api/bookings/booking-in-use/extensions' && method === 'POST') {
        extensionPostSpy.push(JSON.parse(String(init?.body)) as { newEndTime: string });
        return {
          ok: true,
          json: async () => ({
            data: {
              ...baseBookings[1],
              endTime: extensionPostSpy[0].newEndTime,
              wasExtended: true,
            },
          }),
        } as Response;
      }

      throw new Error(`Unexpected request: ${method} ${url}`);
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyBookingsPanel scenario="live" />);

    const user = userEvent.setup();
    const extendButtons = await screen.findAllByRole('button', { name: 'Extend Booking' });
    await user.click(extendButtons[0]);

    expect(await screen.findByRole('heading', { name: 'Extend Booking' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Use 2 tickets to extend/i })).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Extension duration'), '2');
    await user.click(screen.getByRole('button', { name: /Use 2 tickets to extend/i }));

    await waitFor(() => {
      expect(extensionPostSpy).toHaveLength(1);
    });

    expect(extensionPostSpy[0].newEndTime).toBe('2026-04-10T18:00:00.000Z');
  });
});
