import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as postRecommendations } from '@/app/api/ai/recommendations/route';
import { resetAiRecommendationRateLimitStore } from '@/lib/ai/rate-limit';
import { getAiRecommendationMetrics, resetAiRecommendationMetrics } from '@/lib/ai/telemetry';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();
const mockGenerateObject = vi.fn();
const mockOpenRouterModel = vi.fn(() => 'mock-model-handle');

vi.mock('ai', () => ({
  generateObject: (...args: unknown[]) => mockGenerateObject(...args),
}));

vi.mock('@ai-sdk/openai', () => ({
  createOpenAI: vi.fn(() => mockOpenRouterModel),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

describe('app/api/ai/recommendations route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetAiRecommendationRateLimitStore();
    resetAiRecommendationMetrics();
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.AI_RECOMMENDATIONS_RATE_LIMIT_MAX_REQUESTS;
    delete process.env.AI_RECOMMENDATIONS_RATE_LIMIT_WINDOW_SECONDS;
  });

  function buildPremiumSpotsMocks(): void {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'subscriptions') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: () =>
                    Promise.resolve({ data: { plan: 'premium', status: 'active' }, error: null }),
                }),
              }),
            }),
          }),
        };
      }

      if (table === 'spots') {
        return {
          select: () => ({
            neq: () =>
              Promise.resolve({
                data: [
                  {
                    id: '11111111-1111-1111-1111-111111111111',
                    title: 'Library Quiet Pod',
                    location: 'Library Level 2',
                    capacity: 2,
                    spot_type: 'standard',
                    experience_features: ['quiet', 'power outlets', 'desk lamp'],
                    restrictions: ['no food'],
                    extension_allowed: true,
                    extension_ticket_cost: 2,
                    open_from: '08:00:00',
                    open_until: '22:00:00',
                    status: 'available',
                  },
                  {
                    id: '22222222-2222-2222-2222-222222222222',
                    title: 'Innovation Group Room',
                    location: 'Engineering Wing',
                    capacity: 8,
                    spot_type: 'premium',
                    experience_features: ['whiteboard', 'monitor', 'group table'],
                    restrictions: [],
                    extension_allowed: true,
                    extension_ticket_cost: 3,
                    open_from: '08:00:00',
                    open_until: '21:00:00',
                    status: 'available',
                  },
                ],
                error: null,
              }),
          }),
        };
      }

      return {};
    });
  }

  it('returns 401 when user is unauthenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'exam prep',
        bookingType: 'solo',
        durationMinutes: 90,
        noisePreference: 'quiet',
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 403 when user is not premium', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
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

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'group project',
        bookingType: 'group',
        durationMinutes: 120,
        noisePreference: 'moderate',
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body.error).toBe('Forbidden');

    const metrics = getAiRecommendationMetrics();
    expect(metrics.usageVolume).toBe(1);
    expect(metrics.premiumDeniedCount).toBe(1);
    expect(metrics.response4xxCount).toBeGreaterThanOrEqual(1);
  });

  it('rejects overlong amenity entries with 400 validation error', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'exam prep',
        bookingType: 'solo',
        durationMinutes: 90,
        noisePreference: 'quiet',
        requiredAmenities: ['x'.repeat(41)],
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toBe('Bad Request');
    expect(body.fieldErrors.requiredAmenities).toBeDefined();
  });

  it('returns deterministic recommendations for premium user', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    buildPremiumSpotsMocks();

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'exam prep',
        bookingType: 'solo',
        durationMinutes: 90,
        noisePreference: 'quiet',
        requiredAmenities: ['quiet', 'power outlets'],
        avoidRestrictions: ['loud zone'],
        maxResults: 2,
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.aiProvider).toBe('mock');
    expect(body.data.assumptions.forecastModel).toBe('deterministic-mock-v1');
    expect(body.data.recommendations).toHaveLength(2);
    expect(body.data.recommendations[0].bestWindows.length).toBeGreaterThan(0);
    expect(body.data.recommendations[0]).toHaveProperty('matchedAmenities');
    expect(body.data.recommendations[0]).toHaveProperty('missingAmenities');
    expect(body.data.recommendations[0]).toHaveProperty('likelyToBeBookedProbability');
    expect(response.headers.get('x-ratelimit-limit')).toBeTruthy();
    expect(response.headers.get('x-ratelimit-remaining')).toBeTruthy();

    const metrics = getAiRecommendationMetrics();
    expect(metrics.usageVolume).toBe(1);
    expect(metrics.successCount).toBe(1);
    expect(metrics.fallbackCount).toBe(1);
  });

  it('uses AI-selected ordering when model selection succeeds', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';

    mockGenerateObject.mockResolvedValueOnce({
      object: {
        items: [
          {
            selectionId: 'c1',
            reason: 'Best for collaboration based on amenity fit.',
            fitSummary: 'High capacity and strong group amenity coverage.',
          },
          {
            selectionId: 'c2',
            reason: 'Quiet pod is suitable as a secondary option.',
            fitSummary: 'Lower noise profile with good availability windows.',
          },
        ],
      },
    });

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    buildPremiumSpotsMocks();

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'group project',
        bookingType: 'group',
        durationMinutes: 120,
        noisePreference: 'collaborative',
        requiredAmenities: ['whiteboard', 'group table'],
        maxResults: 2,
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.aiProvider).toBe('openrouter');
    expect(body.data.recommendations).toHaveLength(2);
    expect(body.data.recommendations[0].spotId).toBe('22222222-2222-2222-2222-222222222222');
    expect(body.data.recommendations[1].spotId).toBe('11111111-1111-1111-1111-111111111111');
    expect(body.data.recommendations[0].reason).toContain('collaboration');

    const metrics = getAiRecommendationMetrics();
    expect(metrics.successCount).toBe(1);
    expect(metrics.fallbackCount).toBe(0);
  });

  it('accepts AI selection when model returns spotId values instead of selectionId aliases', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';

    mockGenerateObject.mockResolvedValueOnce({
      object: {
        items: [
          {
            spotId: '22222222-2222-2222-2222-222222222222',
            reason: 'Group room should rank first for collaboration.',
            fitSummary: 'Strong amenity fit for whiteboard and shared table.',
          },
          {
            spotId: '11111111-1111-1111-1111-111111111111',
            reason: 'Quiet pod remains a solid backup choice.',
            fitSummary: 'Lower noise and stable availability window.',
          },
        ],
      },
    });

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    buildPremiumSpotsMocks();

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'group project',
        bookingType: 'group',
        durationMinutes: 120,
        noisePreference: 'collaborative',
        requiredAmenities: ['whiteboard', 'group table'],
        maxResults: 2,
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.aiProvider).toBe('openrouter');
    expect(body.data.recommendations).toHaveLength(2);
    expect(body.data.recommendations[0].spotId).toBe('22222222-2222-2222-2222-222222222222');
    expect(body.data.recommendations[1].spotId).toBe('11111111-1111-1111-1111-111111111111');
  });

  it('returns consistent forecast values when preferredStartTime is omitted', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'subscriptions') {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: () => ({
                  maybeSingle: () =>
                    Promise.resolve({ data: { plan: 'premium', status: 'active' }, error: null }),
                }),
              }),
            }),
          }),
        };
      }

      if (table === 'spots') {
        return {
          select: () => ({
            neq: () =>
              Promise.resolve({
                data: [
                  {
                    id: '11111111-1111-1111-1111-111111111111',
                    title: 'Library Quiet Pod',
                    location: 'Library Level 2',
                    capacity: 2,
                    spot_type: 'standard',
                    experience_features: ['quiet', 'power outlets'],
                    restrictions: [],
                    extension_allowed: true,
                    extension_ticket_cost: 2,
                    open_from: '08:00:00',
                    open_until: '22:00:00',
                    status: 'available',
                  },
                ],
                error: null,
              }),
          }),
        };
      }

      return {};
    });

    const payload = {
      taskType: 'exam prep',
      bookingType: 'solo',
      durationMinutes: 90,
      noisePreference: 'quiet',
      requiredAmenities: ['quiet', 'power outlets'],
      maxResults: 1,
    };

    const firstRequest = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as unknown as NextRequest;

    const secondRequest = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as unknown as NextRequest;

    const firstResponse = await postRecommendations(firstRequest);
    const secondResponse = await postRecommendations(secondRequest);

    const firstBody = await firstResponse.json();
    const secondBody = await secondResponse.json();

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    expect(firstBody.data.recommendations[0].predictedBusyScore).toBe(
      secondBody.data.recommendations[0].predictedBusyScore
    );
    expect(firstBody.data.recommendations[0].likelyToBeBookedProbability).toBe(
      secondBody.data.recommendations[0].likelyToBeBookedProbability
    );
    expect(firstBody.data.recommendations[0].bestWindows).toEqual(
      secondBody.data.recommendations[0].bestWindows
    );
  });

  it('returns 429 when per-user rate limit is exceeded', async () => {
    process.env.AI_RECOMMENDATIONS_RATE_LIMIT_MAX_REQUESTS = '1';
    process.env.AI_RECOMMENDATIONS_RATE_LIMIT_WINDOW_SECONDS = '60';

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });
    buildPremiumSpotsMocks();

    const payload = {
      taskType: 'exam prep',
      bookingType: 'solo',
      durationMinutes: 90,
      noisePreference: 'quiet',
      requiredAmenities: ['quiet'],
      maxResults: 1,
    };

    const firstRequest = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as unknown as NextRequest;
    const secondRequest = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }) as unknown as NextRequest;

    const firstResponse = await postRecommendations(firstRequest);
    const secondResponse = await postRecommendations(secondRequest);
    const secondBody = await secondResponse.json();

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(429);
    expect(secondBody.error).toBe('Too Many Requests');
    expect(secondResponse.headers.get('retry-after')).toBeTruthy();

    const metrics = getAiRecommendationMetrics();
    expect(metrics.usageVolume).toBe(2);
    expect(metrics.rateLimitedCount).toBe(1);
    expect(metrics.response4xxCount).toBeGreaterThanOrEqual(1);
  });

  it('logs provider error and uses fallback reasons when model enhancement fails', async () => {
    process.env.OPENROUTER_API_KEY = 'test-key';

    mockGenerateObject.mockRejectedValueOnce(new Error('provider unavailable'));
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'student@example.com' } },
      error: null,
    });
    buildPremiumSpotsMocks();

    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => undefined);

    const request = new Request('http://localhost/api/ai/recommendations', {
      method: 'POST',
      body: JSON.stringify({
        taskType: 'exam prep',
        bookingType: 'solo',
        durationMinutes: 90,
        noisePreference: 'quiet',
      }),
    }) as unknown as NextRequest;

    const response = await postRecommendations(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.aiProvider).toBe('mock');

    const logged = infoSpy.mock.calls.map((call) => String(call[0]));
    expect(logged.some((line) => line.includes('"event":"provider_error"'))).toBe(true);
    expect(logged.some((line) => line.includes('"event":"fallback_used"'))).toBe(true);

    const metrics = getAiRecommendationMetrics();
    expect(metrics.providerErrorCount).toBe(1);
    expect(metrics.fallbackCount).toBeGreaterThanOrEqual(1);

    infoSpy.mockRestore();
  });
});
