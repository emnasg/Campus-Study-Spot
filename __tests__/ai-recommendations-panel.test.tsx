import { beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, screen } from '@/lib/test-utils';
import AiRecommendationsPanel from '@/components/recommendations/AiRecommendationsPanel';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

describe('AiRecommendationsPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('hides assistant in live mode for free students', () => {
    renderWithProviders(<AiRecommendationsPanel scenario="live" />);

    expect(screen.queryByRole('button', { name: /open assistant/i })).not.toBeInTheDocument();
  });

  it('shows assistant launcher in live mode for premium students', () => {
    renderWithProviders(<AiRecommendationsPanel scenario="live" isPremiumUser />);

    expect(screen.getByRole('button', { name: /open assistant/i })).toBeInTheDocument();
  });

  it('opens results dialog in success scenario with top-pick emphasis', () => {
    renderWithProviders(<AiRecommendationsPanel scenario="success" />);

    expect(screen.getByText('Top 3 AI Study Spot Suggestions')).toBeInTheDocument();
    expect(screen.getByText('Top Pick')).toBeInTheDocument();
    expect(screen.getByText(/fit score 88/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /review spot and book/i })).toBeInTheDocument();
  });

  it('shows premium upsell state when API returns 403 for a premium launcher session', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({
        error: 'Forbidden',
        message: 'Premium plan is required for AI recommendations',
      }),
    }) as unknown as typeof fetch;

    renderWithProviders(<AiRecommendationsPanel scenario="live" isPremiumUser />);

    await user.click(screen.getByRole('button', { name: /open assistant/i }));
    await user.click(screen.getByRole('button', { name: /generate top 3 suggestions/i }));

    expect(await screen.findByText('Upgrade to unlock AI recommendations')).toBeInTheDocument();
  });

  it('uses demo fallback recommendations when API route is unavailable', async () => {
    const user = userEvent.setup();
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({
        error: 'Not Found',
      }),
    }) as unknown as typeof fetch;

    renderWithProviders(<AiRecommendationsPanel scenario="live" isPremiumUser />);

    await user.click(screen.getByRole('button', { name: /open assistant/i }));
    await user.click(screen.getByRole('button', { name: /generate top 3 suggestions/i }));

    expect(await screen.findByText(/using demo recommendations/i)).toBeInTheDocument();
    expect(await screen.findByText('Top 3 AI Study Spot Suggestions')).toBeInTheDocument();
  });
});
