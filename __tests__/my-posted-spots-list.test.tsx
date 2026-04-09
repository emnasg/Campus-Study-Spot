// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders, screen, waitFor } from '@/lib/test-utils';
import MyPostedSpotsList from '@/app/(admin)/admin/dashboard/my-posted-spots/MyPostedSpotsList';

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

describe('MyPostedSpotsList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads posted spots from summary endpoint in a single request path', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            spot: {
              id: 'spot-1',
              adminOwnerId: 'admin-1',
              createdBy: 'admin-1',
              updatedBy: 'admin-1',
              title: 'Quiet Pod',
              location: 'Library',
              capacity: 4,
              spotType: 'standard',
              experienceFeatures: [],
              restrictions: [],
              extensionAllowed: false,
              extensionTicketCost: 0,
              openFrom: '08:00:00',
              openUntil: '22:00:00',
              status: 'available',
              media: [],
              createdAt: '2026-04-01T09:00:00.000Z',
              updatedAt: '2026-04-01T09:00:00.000Z',
            },
            mediaCount: 0,
            totalBookings: 5,
            activeUsers: 2,
          },
        ],
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyPostedSpotsList />);

    await waitFor(() => {
      expect(screen.getByText('Quiet Pod')).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith('/api/spots/mine/summary');
    const calledUrls = fetchMock.mock.calls.map((call) => String(call[0]));
    expect(calledUrls.some((url) => url.includes('/media'))).toBe(false);
    expect(calledUrls.some((url) => url.includes('/history'))).toBe(false);
    expect(showToast).not.toHaveBeenCalled();
  });

  it('shows outside-hours spot as opens-time status badge', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          {
            spot: {
              id: 'spot-2',
              adminOwnerId: 'admin-1',
              createdBy: 'admin-1',
              updatedBy: 'admin-1',
              title: 'Night Window Room',
              location: 'Library East',
              capacity: 4,
              spotType: 'standard',
              experienceFeatures: [],
              restrictions: [],
              extensionAllowed: false,
              extensionTicketCost: 0,
              openFrom: '23:59:00',
              openUntil: '23:59:59',
              status: 'available',
              media: [],
              createdAt: '2026-04-01T09:00:00.000Z',
              updatedAt: '2026-04-01T09:00:00.000Z',
            },
            mediaCount: 0,
            totalBookings: 1,
            activeUsers: 0,
          },
        ],
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    renderWithProviders(<MyPostedSpotsList />);

    await waitFor(() => {
      expect(screen.getByText('Night Window Room')).toBeInTheDocument();
    });

    expect(screen.getByText('Opens 11:59 PM')).toBeInTheDocument();
  });
});
