import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { POST as postRecommendations } from '@/app/api/ai/recommendations/route';

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock('@/lib/supabase/server', () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

describe('app/api/ai/recommendations route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.OPENROUTER_API_KEY;
  });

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
  });

  it('returns deterministic recommendations for premium user', async () => {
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
});
