// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SpotDetailSurface from '@/app/(dashboard)/dashboard/spots/SpotDetailSurface';
import type { Spot } from '@/types';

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
  extensionAllowed: true,
  extensionTicketCost: 2,
  openFrom: '08:00:00',
  openUntil: '22:00:00',
  status: 'in_use',
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  media: [],
};

describe('SpotDetailSurface', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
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
    expect(screen.getByText('Extension Eligibility')).toBeInTheDocument();
    expect(screen.getByText('2 ticket(s)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unavailable Right Now' })).toBeDisabled();
  });

  it('shows booking link when spot is available', () => {
    const availableSpot: Spot = { ...baseSpot, status: 'available' };

    render(<SpotDetailSurface spotId={availableSpot.id} scenario="success" spot={availableSpot} />);

    expect(screen.getByRole('link', { name: 'Book This Spot' })).toHaveAttribute(
      'href',
      `/dashboard/my-bookings?spotId=${availableSpot.id}`
    );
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
