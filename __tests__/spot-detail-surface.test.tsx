// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SpotDetailSurface from '@/app/(dashboard)/dashboard/spots/SpotDetailSurface';
import type { Spot, SpotMedia } from '@/types';

const mediaBase: Omit<
  SpotMedia,
  'id' | 'storagePath' | 'signedUrl' | 'mediaType' | 'displayOrder'
> = {
  spotId: '11111111-1111-1111-1111-111111111111',
  provider: 'cloudinary',
  cloudinaryPublicId: 'sample',
  optimizedVariants: {
    thumb: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_320/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_320/sample.jpg',
    },
    card: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_640/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_640/sample.jpg',
    },
    full: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_1280/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_1280/sample.jpg',
    },
  },
  uploadedBy: 'student-1',
  videoThumbnailUrl: null,
  isDefaultMedia: false,
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  updatedBy: null,
};

const sampleMedia: SpotMedia[] = [
  {
    ...mediaBase,
    id: 'media-1',
    storagePath: 'spots/spot-1/media-1.jpg',
    signedUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    mediaType: 'image',
    displayOrder: 1,
  },
  {
    ...mediaBase,
    id: 'media-2',
    storagePath: 'spots/spot-1/media-2.mp4',
    signedUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    optimizedVariants: null,
    mediaType: 'video',
    displayOrder: 2,
  },
];

const mockPush = vi.fn();
const mockShowToast = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock('@/components/ui/toast', () => ({
  useToast: () => ({
    showToast: mockShowToast,
    dismissToast: vi.fn(),
  }),
}));

const baseSpot: Spot = {
  id: '11111111-1111-1111-1111-111111111111',
  adminOwnerId: '22222222-2222-2222-2222-222222222222',
  createdBy: '22222222-2222-2222-2222-222222222222',
  updatedBy: '22222222-2222-2222-2222-222222222222',
  title: 'Library Quiet Pod',
  location: 'Level 2, East Wing',
  capacity: 4,
  spotType: 'premium',
  experienceFeatures: ['whiteboard', 'monitor'],
  restrictions: ['no_food'],
  allowedBookingMode: 'both',
  defaultBookingHours: 1,
  maxBookingHours: 2,
  extensionAllowed: true,
  extensionTicketCost: 2,
  openFrom: '00:00:00',
  openUntil: '23:59:59',
  status: 'in_use',
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  media: sampleMedia,
};

describe('SpotDetailSurface', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockPush.mockReset();
    mockShowToast.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders success scenario details and extension eligibility', () => {
    render(<SpotDetailSurface spotId={baseSpot.id} scenario="success" spot={baseSpot} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Library Quiet Pod' })
    ).toBeInTheDocument();
    expect(screen.getByText('Level 2, East Wing')).toBeInTheDocument();
    expect(screen.getByText('In Use')).toBeInTheDocument();
    expect(screen.getByText('Premium')).toBeInTheDocument();
    expect(screen.getByText('Spot Media')).toBeInTheDocument();
    expect(screen.getByText('Extension Eligibility')).toBeInTheDocument();
    expect(screen.getByText('2 ticket(s)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unavailable Right Now' })).toBeDisabled();
  });

  it('shows media placeholder when spot has no gallery assets', () => {
    render(
      <SpotDetailSurface
        spotId="spot-no-media"
        scenario="success"
        spot={{ ...baseSpot, media: [] }}
      />
    );

    expect(screen.getByText('No media has been uploaded for this spot yet.')).toBeInTheDocument();
  });

  it('opens booking modal when spot is available', async () => {
    const availableSpot: Spot = { ...baseSpot, status: 'available' };
    const user = userEvent.setup();

    render(<SpotDetailSurface spotId={availableSpot.id} scenario="success" spot={availableSpot} />);

    await user.click(screen.getByRole('button', { name: 'Book This Spot' }));

    expect(await screen.findByRole('heading', { name: 'Book This Spot' })).toBeInTheDocument();
    expect(screen.getByLabelText('Date')).toBeInTheDocument();
    expect(screen.getByLabelText('Booking type')).toBeInTheDocument();
  });

  it('disables booking when spot is outside operating hours', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-04-20T02:00:00-04:00'));

    const outsideHoursSpot: Spot = {
      ...baseSpot,
      status: 'available',
      openFrom: '08:00:00',
      openUntil: '22:00:00',
    };

    render(
      <SpotDetailSurface spotId={outsideHoursSpot.id} scenario="success" spot={outsideHoursSpot} />
    );

    expect(screen.getByRole('button', { name: 'Opens 8:00 AM' })).toBeDisabled();
    expect(screen.getByText('Opens 8:00 AM.')).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('blocks premium booking for free plan and shows upgrade CTA', async () => {
    const premiumAvailableSpot: Spot = {
      ...baseSpot,
      status: 'available',
      spotType: 'premium',
    };
    const user = userEvent.setup();

    render(
      <SpotDetailSurface
        spotId={premiumAvailableSpot.id}
        scenario="success"
        spot={premiumAvailableSpot}
        viewerPlan="free"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Book This Spot' }));

    expect(await screen.findByText('Premium plan required')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upgrade to Premium' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm Booking' })).toBeDisabled();
  });

  it('submits solo booking from modal and redirects to My Bookings', async () => {
    const availableSpot: Spot = { ...baseSpot, status: 'available', spotType: 'standard' };
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          id: 'booking-1',
          spotId: availableSpot.id,
          studentId: 'student-1',
          bookingType: 'solo',
          captainId: null,
          approvedMembersCount: 0,
          approvalDeadline: null,
          startTime: '2026-04-20T10:00:00.000Z',
          endTime: '2026-04-20T11:00:00.000Z',
          wasExtended: false,
          ticketsUsed: 0,
          status: 'reserved',
          createdAt: '2026-04-10T12:00:00.000Z',
          updatedAt: '2026-04-10T12:00:00.000Z',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <SpotDetailSurface
        spotId={availableSpot.id}
        scenario="success"
        spot={availableSpot}
        viewerPlan="premium"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Book This Spot' }));
    await user.type(screen.getByLabelText('Date'), '2026-04-20');
    await user.type(screen.getByLabelText('Start time'), '10:00');
    await user.type(screen.getByLabelText('End time'), '11:00');
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/bookings',
        expect.objectContaining({ method: 'POST' })
      );
    });
    expect(mockPush).toHaveBeenCalledWith('/dashboard/my-bookings');
  });

  it('moves to group invite step and submits invites', async () => {
    const availableSpot: Spot = { ...baseSpot, status: 'available', spotType: 'standard' };
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: {
            id: 'booking-group-1',
            spotId: availableSpot.id,
            studentId: 'student-1',
            bookingType: 'group',
            captainId: 'student-1',
            approvedMembersCount: 0,
            approvalDeadline: null,
            startTime: '2026-04-20T10:00:00.000Z',
            endTime: '2026-04-20T11:00:00.000Z',
            wasExtended: false,
            ticketsUsed: 0,
            status: 'pending_approval',
            createdAt: '2026-04-10T12:00:00.000Z',
            updatedAt: '2026-04-10T12:00:00.000Z',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <SpotDetailSurface
        spotId={availableSpot.id}
        scenario="success"
        spot={availableSpot}
        viewerPlan="premium"
      />
    );

    await user.click(screen.getByRole('button', { name: 'Book This Spot' }));
    await user.type(screen.getByLabelText('Date'), '2026-04-20');
    await user.type(screen.getByLabelText('Start time'), '10:00');
    await user.type(screen.getByLabelText('End time'), '11:00');
    await user.selectOptions(screen.getByLabelText('Booking type'), 'group');
    await user.click(screen.getByRole('button', { name: 'Confirm Booking' }));

    expect(
      await screen.findByRole('heading', { name: 'Invite Group Members' })
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText('Member UUIDs (comma or space separated)'),
      '11111111-1111-1111-1111-111111111111'
    );
    await user.click(screen.getByRole('button', { name: 'Send Invites and Continue' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        '/api/bookings/booking-group-1/members',
        expect.objectContaining({ method: 'POST' })
      );
    });
    expect(mockPush).toHaveBeenCalledWith('/dashboard/my-bookings');
  });

  it('renders not found state with navigation fallback', () => {
    render(<SpotDetailSurface spotId="missing-spot" scenario="not-found" />);

    expect(screen.getByText('Spot not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Dashboard' })).toHaveAttribute(
      'href',
      '/dashboard'
    );
  });

  it('uses provided retry callback in static error scenario', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <SpotDetailSurface
        spotId={baseSpot.id}
        scenario="error"
        errorMessage="Request failed"
        onRetry={onRetry}
      />
    );

    expect(screen.getByText('Request failed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('fetches and renders spot details in live mode', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ data: baseSpot }),
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<SpotDetailSurface spotId={baseSpot.id} />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 1, name: 'Library Quiet Pod' })
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/spots/${baseSpot.id}`,
      expect.objectContaining({
        method: 'GET',
        cache: 'no-store',
      })
    );
  });
});
