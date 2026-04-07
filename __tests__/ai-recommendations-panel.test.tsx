import { beforeEach, describe, expect, it, vi } from 'vitest';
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
});
