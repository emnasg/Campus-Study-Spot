// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen, waitFor } from '@/lib/test-utils';
import MyBookingsClient from '@/app/(dashboard)/dashboard/my-bookings/MyBookingsClient';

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

describe('MyBookingsClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders booking form fields when a spot is selected', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <MyBookingsClient selectedSpotId="11111111-1111-1111-1111-111111111111" scenario="live" />
    );

    expect(await screen.findByLabelText('Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Start time')).toBeInTheDocument();
    expect(screen.getByLabelText('End time')).toBeInTheDocument();
    expect(screen.getByLabelText('Booking type')).toBeInTheDocument();
  });

  it('submits a valid solo booking and shows it in active bookings', async () => {
    const createdBooking = {
      id: 'booking-1',
      spotId: '11111111-1111-1111-1111-111111111111',
      studentId: 'user-1',
      bookingType: 'solo',
      captainId: null,
      approvedMembersCount: 0,
      approvalDeadline: null,
      startTime: '2026-04-20T14:00:00.000Z',
      endTime: '2026-04-20T15:00:00.000Z',
      wasExtended: false,
      ticketsUsed: 0,
      status: 'reserved',
      createdAt: '2026-04-10T12:00:00.000Z',
      updatedAt: '2026-04-10T12:00:00.000Z',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: createdBooking }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [createdBooking] }) });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <MyBookingsClient selectedSpotId="11111111-1111-1111-1111-111111111111" scenario="live" />
    );

    await screen.findByText('Active Bookings');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Date'), '2026-04-20');
    await user.type(screen.getByLabelText('Start time'), '10:00');
    await user.type(screen.getByLabelText('End time'), '11:00');
    await user.selectOptions(screen.getByLabelText('Booking type'), 'solo');
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    const postCall = fetchMock.mock.calls[1];
    expect(postCall[0]).toBe('/api/bookings');
    expect(postCall[1]?.method).toBe('POST');

    const requestBody = JSON.parse(String(postCall[1]?.body));
    expect(requestBody.spotId).toBe('11111111-1111-1111-1111-111111111111');
    expect(requestBody.bookingType).toBe('solo');
    expect(requestBody.startTime).toMatch(/^2026-04-20T/);
    expect(requestBody.endTime).toMatch(/^2026-04-20T/);

    expect(
      await screen.findByText('Spot 11111111-1111-1111-1111-111111111111')
    ).toBeInTheDocument();
    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'success',
        title: 'Booking confirmed',
      })
    );
  });

  it('shows an approval-required toast for pending group bookings', async () => {
    const createdBooking = {
      id: 'booking-3',
      spotId: '11111111-1111-1111-1111-111111111111',
      studentId: 'user-1',
      bookingType: 'group',
      captainId: 'user-1',
      approvedMembersCount: 1,
      approvalDeadline: null,
      startTime: '2026-04-22T14:00:00.000Z',
      endTime: '2026-04-22T15:00:00.000Z',
      wasExtended: false,
      ticketsUsed: 0,
      status: 'pending_approval',
      createdAt: '2026-04-10T12:00:00.000Z',
      updatedAt: '2026-04-10T12:00:00.000Z',
    };

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: createdBooking }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: [createdBooking] }) });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(
      <MyBookingsClient selectedSpotId="11111111-1111-1111-1111-111111111111" scenario="live" />
    );

    await screen.findByText('Active Bookings');

    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Date'), '2026-04-22');
    await user.type(screen.getByLabelText('Start time'), '10:00');
    await user.type(screen.getByLabelText('End time'), '11:00');
    await user.selectOptions(screen.getByLabelText('Booking type'), 'group');
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    expect(showToast).toHaveBeenCalledWith(
      expect.objectContaining({
        variant: 'success',
        title: 'Approval required',
        description: 'Your group booking is pending approval and is not confirmed yet.',
      })
    );
  });

  it('shows pending approval bookings in active list', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            id: 'booking-2',
            spotId: 'spot-2',
            studentId: 'user-1',
            bookingType: 'group',
            captainId: 'user-1',
            approvedMembersCount: 0,
            approvalDeadline: null,
            startTime: '2026-04-21T14:00:00.000Z',
            endTime: '2026-04-21T15:00:00.000Z',
            wasExtended: false,
            ticketsUsed: 0,
            status: 'pending_approval',
            createdAt: '2026-04-10T12:00:00.000Z',
            updatedAt: '2026-04-10T12:00:00.000Z',
          },
        ],
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyBookingsClient scenario="live" />);

    expect(await screen.findByText('Pending Approval')).toBeInTheDocument();
  });
});
