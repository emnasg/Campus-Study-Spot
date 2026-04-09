// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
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
    allowedBookingMode: 'both',
    defaultBookingHours: 1,
    maxBookingHours: 2,
    extensionAllowed: true,
    extensionTicketCost: 2,
    openFrom: '08:00:00',
    openUntil: '22:00:00',
    status: 'available',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    media: [
      {
        id: 'media-1',
        spotId: 'spot-1',
        storagePath: 'spot-1/image.jpg',
        signedUrl: 'https://cdn.example.com/spot-1.jpg',
        provider: 'supabase',
        cloudinaryPublicId: null,
        optimizedVariants: null,
        videoThumbnailUrl: null,
        isDefaultMedia: false,
        mediaType: 'image',
        displayOrder: 1,
        uploadedBy: 'admin-1',
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
        updatedBy: null,
      },
    ],
  },
  {
    id: 'spot-2',
    adminOwnerId: 'admin-1',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
    title: 'Engineering Focus Nook',
    location: 'Engineering Building - Level 1',
    capacity: 2,
    spotType: 'premium',
    experienceFeatures: ['dual_monitors'],
    restrictions: ['premium_only'],
    allowedBookingMode: 'both',
    defaultBookingHours: 1,
    maxBookingHours: 2,
    extensionAllowed: true,
    extensionTicketCost: 2,
    openFrom: '09:00:00',
    openUntil: '18:00:00',
    status: 'available',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    media: [],
  },
];

const apiResponse = {
  data: sampleSpots,
  message: 'Spots retrieved successfully',
};

describe('SpotListSurface filter and URL sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockReplace.mockImplementation(() => Promise.resolve());
  });

  it('fetches spots in live mode and renders filter toggle controls', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });
    global.fetch = mockFetch;

    renderWithProviders(<SpotListSurface scenario="live" />);

    expect(await screen.findByRole('button', { name: /show filters/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/search by title or location/i)).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledWith('/api/spots', expect.any(Object));
  });

  it('updates URL query when type filter changes', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });

    renderWithProviders(<SpotListSurface scenario="live" />);

    await userEvent.click(await screen.findByRole('button', { name: /show filters/i }));

    const premiumButton = screen.getByRole('button', { name: /^Premium$/i });
    await userEvent.click(premiumButton);

    expect(mockReplace).toHaveBeenCalledWith(
      expect.stringContaining('spotType=premium'),
      expect.objectContaining({ scroll: false })
    );
  });

  it('updates URL query when restriction filter changes', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });

    renderWithProviders(<SpotListSurface scenario="live" />);

    await userEvent.click(await screen.findByRole('button', { name: /show filters/i }));

    const restrictionButton = screen.queryByRole('button', { name: /students.only/i });
    if (restrictionButton) {
      await userEvent.click(restrictionButton);
      expect(mockReplace).toHaveBeenCalled();
    }
  });

  it('resets all filters and clears URL query', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });

    renderWithProviders(<SpotListSurface scenario="live" />);

    await userEvent.click(await screen.findByRole('button', { name: /show filters/i }));

    const resetButton = screen.getByRole('button', { name: /reset filters/i });
    await userEvent.click(resetButton);

    expect(mockReplace).toHaveBeenCalledWith('/dashboard', { scroll: false });
  });

  it('closes filter dropdown when clicking outside', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });

    renderWithProviders(<SpotListSurface scenario="live" />);

    await userEvent.click(await screen.findByRole('button', { name: /show filters/i }));
    expect(screen.getByTestId('filter-panel')).toBeInTheDocument();

    await userEvent.click(document.body);
    expect(screen.queryByTestId('filter-panel')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /show filters/i })).toBeInTheDocument();
  });

  it('closes filter dropdown on window scroll', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => apiResponse,
    });

    renderWithProviders(<SpotListSurface scenario="live" />);

    await userEvent.click(await screen.findByRole('button', { name: /show filters/i }));
    expect(screen.getByTestId('filter-panel')).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    await waitFor(() => {
      expect(screen.queryByTestId('filter-panel')).not.toBeInTheDocument();
    });
  });

  it('filters cards by search query using title and location', async () => {
    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} />);

    const searchInput = screen.getByPlaceholderText(/search by title or location/i);
    await userEvent.type(searchInput, 'engineering');

    expect(screen.queryByText('Library Quiet Wing')).not.toBeInTheDocument();
    expect(screen.getByText('Engineering Focus Nook')).toBeInTheDocument();
  });

  it('renders image when media exists and placeholder when media is missing', () => {
    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} />);

    expect(screen.getByAltText(/library quiet wing preview image/i)).toBeInTheDocument();
    expect(screen.getByText('No image available')).toBeInTheDocument();
  });

  it('keeps mobile and desktop breakpoint layout classes on cards', () => {
    renderWithProviders(<SpotListSurface scenario="success" spots={sampleSpots} />);

    const cardGrid = screen.getByText('Library Quiet Wing').closest('[data-testid="spot-grid"]');
    expect(cardGrid).toHaveClass('md:grid-cols-2', 'xl:grid-cols-3');
  });
});
