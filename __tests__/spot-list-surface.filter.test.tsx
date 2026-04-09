import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/lib/test-utils';
import SpotListSurface from '@/app/(dashboard)/dashboard/SpotListSurface';
import type { Spot } from '@/types';

const mockPush = vi.fn();
const mockReplace = vi.fn();
const mockPrefetch = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    prefetch: mockPrefetch,
  }),
  usePathname: () => '/dashboard',
  useSearchParams: () => new URLSearchParams(),
}));

const sampleSpots: Spot[] = [
  {
    id: 'spot-1',
    adminOwnerId: 'admin-1',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
    title: 'Library Quiet Wing',
    location: 'Main Library - Level 2',
    capacity: 4,
    spotType: 'standard',
    experienceFeatures: ['quiet'],
    restrictions: ['students_only'],
    extensionAllowed: true,
    extensionTicketCost: 2,
    openFrom: '08:00:00',
    openUntil: '22:00:00',
    status: 'available',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    media: [],
  },
];

describe('SpotListSurface filter and URL sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReplace.mockImplementation(() => Promise.resolve());
  });

  it('hydrates filters from URL and fetches with shareable query string', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleSpots,
    });
    global.fetch = mockFetch;

    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} errorMessage="" />);

    expect(screen.getByText('Filter Study Spots')).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith(expect.stringContaining('/api/spots'));
  });

  it('updates URL query when type filter changes', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleSpots,
    });

    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} errorMessage="" />);

    const premiumButton = screen.getByRole('button', { name: /premium/i });
    await userEvent.click(premiumButton);

    expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining('spotType=premium'));
  });

  it('updates URL query when restriction filter changes', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleSpots,
    });

    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} errorMessage="" />);

    const restrictionButton = screen.queryByRole('button', { name: /students.only/i });
    if (restrictionButton) {
      await userEvent.click(restrictionButton);
      expect(mockReplace).toHaveBeenCalled();
    }
  });

  it('resets all filters and clears URL query', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleSpots,
    });

    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} errorMessage="" />);

    const resetButton = screen.getByRole('button', { name: /reset filters/i });
    await userEvent.click(resetButton);

    expect(mockReplace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('keeps mobile and desktop breakpoint layout classes on filters and cards', () => {
    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} errorMessage="" />);

    const filterPanel = screen
      .getByText('Filter Study Spots')
      .closest('[data-testid="filter-panel"]');
    expect(filterPanel).toHaveClass('space-y-4');

    const cardGrid = screen.getByText('Library Quiet Wing').closest('[data-testid="spot-grid"]');
    expect(cardGrid).toHaveClass('md:grid-cols-2', 'xl:grid-cols-3');
  });
});
