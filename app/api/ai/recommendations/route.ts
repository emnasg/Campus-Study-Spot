import { NextRequest, NextResponse } from 'next/server';
import { createOpenAI } from '@ai-sdk/openai';
import { generateObject } from 'ai';
import { z } from 'zod';
import type { ApiError, ApiResponse } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import {
  FORECAST_BASE_BUSY_BY_HOUR,
  FORECAST_CAPACITY_WEIGHT_CAP,
  FORECAST_CAPACITY_WEIGHT_FACTOR,
  FORECAST_DAY_WEIGHTS,
  FORECAST_DEFAULT_ANCHOR_ISO,
  FORECAST_GROUP_LARGE_ROOM_BONUS,
  FORECAST_GROUP_SMALL_ROOM_PENALTY,
  FORECAST_MODEL_VERSION,
  FORECAST_PREMIUM_SPOT_WEIGHT,
  FORECAST_STATUS_AVAILABILITY_BOOST,
  FORECAST_WINDOW_CANDIDATE_HOURS,
} from '@/lib/ai/mock-forecast';
import { consumeAiRecommendationRateLimit, type AiRateLimitDecision } from '@/lib/ai/rate-limit';
import { recordAiRecommendationEvent } from '@/lib/ai/telemetry';

const ACTIVE_PREMIUM_STATUSES = new Set(['active', 'trialing']);
const DEFAULT_MAX_RESULTS = 3;
const MAX_MAX_RESULTS = 5;
const MAX_AI_CANDIDATES = 20;
const DEFAULT_OPENROUTER_MODEL = 'google/gemma-3-12b-it:free';
const OPENROUTER_MODEL_FALLBACKS = [
  'google/gemma-3-12b-it:free',
  'openai/gpt-oss-20b:free',
  'meta-llama/llama-3.2-3b-instruct:free',
];
const PROMPT_TEXT_MAX_CHARS = 80;
const PROMPT_TOKEN_MAX_CHARS = 32;

const recommendationRequestSchema = z.object({
  taskType: z.string().trim().min(1, 'Task type is required').max(80),
  bookingType: z.enum(['solo', 'group']),
  durationMinutes: z.coerce
    .number()
    .int('Duration must be a whole number')
    .min(30, 'Duration must be at least 30 minutes')
    .max(360, 'Duration cannot exceed 360 minutes'),
  noisePreference: z.enum(['quiet', 'moderate', 'collaborative']),
  preferredStartTime: z.string().datetime().optional(),
  requiredAmenities: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  avoidRestrictions: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
  maxResults: z.coerce.number().int().min(1).max(MAX_MAX_RESULTS).default(DEFAULT_MAX_RESULTS),
});

interface SubscriptionRow {
  plan: string;
  status: string;
}

interface SpotRow {
  id: string;
  title: string;
  location: string;
  capacity: number;
  spot_type: 'standard' | 'premium';
  experience_features: string[];
  restrictions: string[];
  extension_allowed: boolean;
  extension_ticket_cost: number;
  open_from: string;
  open_until: string;
  status: 'available' | 'pending_approval' | 'reserved' | 'in_use' | 'maintenance' | 'draft';
}

interface TimeWindow {
  start: string;
  end: string;
  predictedBusyScore: number;
  likelyToBeBookedProbability: number;
  confidence: number;
  reason: string;
}

interface RecommendationRow {
  spotId: string;
  title: string;
  location: string;
  spotType: SpotRow['spot_type'];
  status: SpotRow['status'];
  capacity: number;
  score: number;
  predictedBusyScore: number;
  likelyToBeBookedProbability: number;
  bestWindows: TimeWindow[];
  matchedAmenities: string[];
  missingAmenities: string[];
  fitSummary: string;
  reason: string;
}

interface RecommendationResponse {
  generatedAt: string;
  aiProvider: 'openrouter' | 'mock';
  model: string | null;
  assumptions: {
    forecastModel: 'deterministic-mock-v1';
    note: string;
  };
  recommendations: RecommendationRow[];
}

const aiSelectionSchema = z.object({
  items: z.array(
    z.object({
      selectionId: z.string().optional(),
      spotId: z.string().optional(),
      reason: z.string().min(1),
      fitSummary: z.string().min(1),
    })
  ),
});

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeToken(value: string): string {
  // Normalize separators (hyphens, underscores, spaces) to spaces, then collapse to lowercase
  return value.trim().toLowerCase().replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
}

function normalizeList(values: string[]): string[] {
  return Array.from(new Set(values.map(normalizeToken).filter(Boolean)));
}

function sanitizePromptText(value: string, maxChars: number): string {
  return value
    .replace(/[^\p{L}\p{N}\s\-_,.&()\/+]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}

function sanitizePromptList(
  values: string[],
  maxItems = 8,
  maxCharsPerItem = PROMPT_TOKEN_MAX_CHARS
): string[] {
  return normalizeList(values.map((value) => sanitizePromptText(value, maxCharsPerItem))).slice(
    0,
    maxItems
  );
}

function withRateLimitHeaders(response: NextResponse, decision: AiRateLimitDecision): NextResponse {
  response.headers.set('X-RateLimit-Limit', String(decision.limit));
  response.headers.set('X-RateLimit-Remaining', String(decision.remaining));
  response.headers.set('X-RateLimit-Reset', String(decision.resetAtUnixSeconds));

  if (!decision.allowed) {
    response.headers.set('Retry-After', String(decision.retryAfterSeconds));
  }

  return response;
}

function parseHour(time: string): number {
  const [hourPart] = time.split(':');
  const hour = Number.parseInt(hourPart ?? '0', 10);
  return Number.isNaN(hour) ? 0 : clamp(hour, 0, 23);
}

function formatHour(hour: number): string {
  const safeHour = ((hour % 24) + 24) % 24;
  return `${String(safeHour).padStart(2, '0')}:00`;
}

function busyBaseByHour(hour: number): number {
  if (
    hour >= FORECAST_BASE_BUSY_BY_HOUR.morningPeakStart &&
    hour < FORECAST_BASE_BUSY_BY_HOUR.morningPeakEnd
  ) {
    return FORECAST_BASE_BUSY_BY_HOUR.morningPeakScore;
  }
  if (
    hour >= FORECAST_BASE_BUSY_BY_HOUR.earlyMorningStart &&
    hour < FORECAST_BASE_BUSY_BY_HOUR.earlyMorningEnd
  ) {
    return FORECAST_BASE_BUSY_BY_HOUR.earlyMorningScore;
  }
  if (
    hour >= FORECAST_BASE_BUSY_BY_HOUR.afternoonStart &&
    hour < FORECAST_BASE_BUSY_BY_HOUR.afternoonEnd
  ) {
    return FORECAST_BASE_BUSY_BY_HOUR.afternoonScore;
  }
  if (
    hour >= FORECAST_BASE_BUSY_BY_HOUR.eveningStart &&
    hour < FORECAST_BASE_BUSY_BY_HOUR.eveningEnd
  ) {
    return FORECAST_BASE_BUSY_BY_HOUR.eveningScore;
  }
  return FORECAST_BASE_BUSY_BY_HOUR.offHoursScore;
}

function dayWeight(day: number): number {
  if (day === 0) return FORECAST_DAY_WEIGHTS.sunday;
  if (day === 1) return FORECAST_DAY_WEIGHTS.monday;
  if (day === 5) return FORECAST_DAY_WEIGHTS.friday;
  if (day === 6) return FORECAST_DAY_WEIGHTS.saturday;
  return FORECAST_DAY_WEIGHTS.defaultWeekday;
}

function statusAvailabilityBoost(status: SpotRow['status']): number {
  return (
    FORECAST_STATUS_AVAILABILITY_BOOST[status] ?? FORECAST_STATUS_AVAILABILITY_BOOST.maintenance
  );
}

function derivedAmenities(spot: SpotRow): string[] {
  const amenities = [...spot.experience_features];

  if (spot.extension_allowed) {
    amenities.push('extension');
  }

  if (spot.capacity >= 6) {
    amenities.push('group table');
  }

  if (spot.capacity <= 2) {
    amenities.push('quiet pod');
  }

  return normalizeList(amenities);
}

function calculateBusyScore(spot: SpotRow, when: Date, bookingType: 'solo' | 'group'): number {
  const hour = when.getUTCHours();
  const day = when.getUTCDay();

  let score = busyBaseByHour(hour);
  score += dayWeight(day);

  if (spot.spot_type === 'premium') score += FORECAST_PREMIUM_SPOT_WEIGHT;
  score -= Math.min(
    FORECAST_CAPACITY_WEIGHT_CAP,
    Math.floor(spot.capacity * FORECAST_CAPACITY_WEIGHT_FACTOR)
  );

  if (bookingType === 'group') {
    score +=
      spot.capacity < 4 ? FORECAST_GROUP_SMALL_ROOM_PENALTY : FORECAST_GROUP_LARGE_ROOM_BONUS;
  }

  return clamp(Math.round(score), 5, 95);
}

function buildBestWindows(
  spot: SpotRow,
  requestDate: Date,
  bookingType: 'solo' | 'group'
): TimeWindow[] {
  const openHour = parseHour(spot.open_from);
  const closeHour = parseHour(spot.open_until);
  const candidateHours = FORECAST_WINDOW_CANDIDATE_HOURS;

  const windows = candidateHours
    .filter((hour) => hour >= openHour && hour < closeHour)
    .map((hour) => {
      const date = new Date(requestDate);
      date.setUTCHours(hour, 0, 0, 0);
      const busy = calculateBusyScore(spot, date, bookingType);
      const probability = Number((busy / 100).toFixed(2));
      const confidence = Number(clamp(1 - busy / 100, 0.1, 0.95).toFixed(2));

      return {
        start: formatHour(hour),
        end: formatHour(hour + 1),
        predictedBusyScore: busy,
        likelyToBeBookedProbability: probability,
        confidence,
        reason: busy < 45 ? 'Typically quieter between class blocks.' : 'Moderate demand window.',
      };
    })
    .sort((a, b) => a.predictedBusyScore - b.predictedBusyScore)
    .slice(0, 3);

  return windows.length > 0
    ? windows
    : [
        {
          start: formatHour(openHour),
          end: formatHour(Math.min(closeHour, openHour + 1)),
          predictedBusyScore: 50,
          likelyToBeBookedProbability: 0.5,
          confidence: 0.5,
          reason: 'Fallback estimate based on available open hours.',
        },
      ];
}

function buildDefaultReason(item: RecommendationRow): { reason: string; fitSummary: string } {
  const topWindow = item.bestWindows[0];
  const amenityLine =
    item.matchedAmenities.length > 0
      ? `Top amenity matches: ${item.matchedAmenities.slice(0, 2).join(', ')}.`
      : 'Amenities are a partial match; review spot details before booking.';

  return {
    reason: `${item.title} is a strong fit with score ${item.score}. Lower busyness is expected around ${topWindow?.start ?? 'the suggested window'}.`,
    fitSummary: `${amenityLine} Likely booking probability is ${(item.likelyToBeBookedProbability * 100).toFixed(0)}%.`,
  };
}

async function maybeSelectRecommendationsWithAi(input: {
  items: RecommendationRow[];
  maxResults: number;
  taskType: string;
  bookingType: 'solo' | 'group';
  noisePreference: 'quiet' | 'moderate' | 'collaborative';
}): Promise<{
  aiProvider: RecommendationResponse['aiProvider'];
  model: string | null;
  fallbackReason: 'missing_api_key' | 'provider_error' | 'invalid_selection' | null;
  selectedSpotIds: string[];
  map: Map<string, { reason: string; fitSummary: string }>;
}> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return {
      aiProvider: 'mock',
      model: null,
      fallbackReason: 'missing_api_key',
      selectedSpotIds: [],
      map: new Map(),
    };
  }

  const configuredModel = process.env.OPENROUTER_MODEL ?? DEFAULT_OPENROUTER_MODEL;
  const modelCandidates = Array.from(new Set([configuredModel, ...OPENROUTER_MODEL_FALLBACKS]));

  const openrouter = createOpenAI({
    apiKey,
    baseURL: 'https://openrouter.ai/api/v1',
    headers: {
      'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
      'X-OpenRouter-Title': process.env.NEXT_PUBLIC_APP_NAME ?? 'Campus Study Spot Finder',
    },
  });

  const candidates = input.items.map((item, index) => ({
    selectionId: `c${index + 1}`,
    item,
  }));

  const valueToSpotId = new Map<string, string>();
  for (const candidate of candidates) {
    valueToSpotId.set(candidate.selectionId, candidate.item.spotId);
    valueToSpotId.set(candidate.item.spotId, candidate.item.spotId);
  }

  const prompt = `You are selecting the best study spots for a student from a provided candidate pool.
    Task type: ${sanitizePromptText(input.taskType, PROMPT_TEXT_MAX_CHARS)}
Booking type: ${input.bookingType}
Noise preference: ${input.noisePreference}

Select up to ${input.maxResults} spots and return them in ranked order (best first).
Use only selectionId values from the candidate list. Do not invent IDs.
For each selected spot, provide a short practical reason and fitSummary (1 sentence each).
Prefer lower predictedBusyScore, stronger amenity match, and high overall score.

Candidate spots JSON:\n${JSON.stringify(
    candidates.map(({ selectionId, item }) => ({
      selectionId,
      title: sanitizePromptText(item.title, PROMPT_TEXT_MAX_CHARS),
      score: item.score,
      predictedBusyScore: item.predictedBusyScore,
      matchedAmenities: sanitizePromptList(item.matchedAmenities),
      missingAmenities: sanitizePromptList(item.missingAmenities),
      bestWindow: item.bestWindows[0],
      bookingProbability: item.likelyToBeBookedProbability,
    }))
  )}`;

  let lastProviderError: unknown = null;
  for (const model of modelCandidates) {
    try {
      const { object } = await generateObject({
        model: openrouter(model),
        schema: aiSelectionSchema,
        prompt,
        temperature: 0.3,
      });

      const selectedSpotIds: string[] = [];
      const mapped = new Map<string, { reason: string; fitSummary: string }>();

      for (const row of object.items) {
        const selectedId = row.selectionId ?? row.spotId ?? null;
        if (!selectedId) continue;
        const spotId = valueToSpotId.get(selectedId);
        if (!spotId) continue;
        if (selectedSpotIds.includes(spotId)) continue;

        selectedSpotIds.push(spotId);
        mapped.set(spotId, { reason: row.reason, fitSummary: row.fitSummary });

        if (selectedSpotIds.length >= input.maxResults) break;
      }

      if (selectedSpotIds.length === 0) {
        continue;
      }

      return {
        aiProvider: 'openrouter',
        model,
        fallbackReason: null,
        selectedSpotIds,
        map: mapped,
      };
    } catch (error) {
      lastProviderError = error;
    }
  }

  if (lastProviderError) {
    console.warn(
      'POST /api/ai/recommendations AI selection failed across all models, using fallback ranking:',
      lastProviderError
    );
    return {
      aiProvider: 'mock',
      model: modelCandidates[0] ?? configuredModel,
      fallbackReason: 'provider_error',
      selectedSpotIds: [],
      map: new Map(),
    };
  }

  return {
    aiProvider: 'mock',
    model: modelCandidates[0] ?? configuredModel,
    fallbackReason: 'invalid_selection',
    selectedSpotIds: [],
    map: new Map(),
  };
}

export async function POST(request: NextRequest) {
  const requestStartedAtMs = Date.now();
  let telemetryUserId: string | undefined;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      recordAiRecommendationEvent({
        event: 'recommendation_error',
        statusCode: 401,
        durationMs: Date.now() - requestStartedAtMs,
      });

      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to access AI recommendations',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    telemetryUserId = user.id;
    recordAiRecommendationEvent({
      event: 'request_received',
      userId: user.id,
    });

    const rateLimitDecision = consumeAiRecommendationRateLimit(user.id);
    if (!rateLimitDecision.allowed) {
      recordAiRecommendationEvent({
        event: 'rate_limited',
        userId: user.id,
        statusCode: 429,
        durationMs: Date.now() - requestStartedAtMs,
      });

      const errorResponse: ApiError = {
        error: 'Too Many Requests',
        message: 'Rate limit exceeded for AI recommendations. Please try again shortly.',
        statusCode: 429,
      };

      return withRateLimitHeaders(
        NextResponse.json(errorResponse, { status: 429 }),
        rateLimitDecision
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      recordAiRecommendationEvent({
        event: 'recommendation_error',
        userId: user.id,
        statusCode: 400,
        durationMs: Date.now() - requestStartedAtMs,
      });

      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Request body must be valid JSON',
        statusCode: 400,
        fieldErrors: {},
      };
      return withRateLimitHeaders(
        NextResponse.json(errorResponse, { status: 400 }),
        rateLimitDecision
      );
    }

    const parsed = recommendationRequestSchema.safeParse(body);
    if (!parsed.success) {
      recordAiRecommendationEvent({
        event: 'recommendation_error',
        userId: user.id,
        statusCode: 400,
        durationMs: Date.now() - requestStartedAtMs,
      });

      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Validation failed',
        statusCode: 400,
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
      return withRateLimitHeaders(
        NextResponse.json(errorResponse, { status: 400 }),
        rateLimitDecision
      );
    }

    const { data: subscriptionData, error: subscriptionError } = await supabase
      .from('subscriptions')
      .select('plan, status')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (subscriptionError) {
      if (isRlsPolicyDenied(subscriptionError)) {
        logRlsPolicyDenied('POST /api/ai/recommendations (subscription lookup)', subscriptionError);
        recordAiRecommendationEvent({
          event: 'recommendation_error',
          userId: user.id,
          statusCode: 403,
          durationMs: Date.now() - requestStartedAtMs,
        });

        const errorResponse: ApiError = {
          error: 'Forbidden',
          message: 'Subscription access blocked by policy',
          statusCode: 403,
        };
        return withRateLimitHeaders(
          NextResponse.json(errorResponse, { status: 403 }),
          rateLimitDecision
        );
      }
      throw subscriptionError;
    }

    const subscription = subscriptionData as SubscriptionRow | null;
    const hasPremium =
      subscription?.plan === 'premium' && ACTIVE_PREMIUM_STATUSES.has(subscription.status);

    if (!hasPremium) {
      recordAiRecommendationEvent({
        event: 'premium_denied',
        userId: user.id,
        statusCode: 403,
        durationMs: Date.now() - requestStartedAtMs,
      });

      const errorResponse: ApiError = {
        error: 'Forbidden',
        message: 'Premium plan is required for AI recommendations',
        statusCode: 403,
      };
      return withRateLimitHeaders(
        NextResponse.json(errorResponse, { status: 403 }),
        rateLimitDecision
      );
    }

    const { data: spotsData, error: spotsError } = await supabase
      .from('spots')
      .select(
        'id, title, location, capacity, spot_type, experience_features, restrictions, extension_allowed, open_from, open_until, status'
      )
      .neq('status', 'draft');

    if (spotsError) {
      if (isRlsPolicyDenied(spotsError)) {
        logRlsPolicyDenied('POST /api/ai/recommendations (spots lookup)', spotsError);
        recordAiRecommendationEvent({
          event: 'recommendation_error',
          userId: user.id,
          statusCode: 403,
          durationMs: Date.now() - requestStartedAtMs,
        });

        const errorResponse: ApiError = {
          error: 'Forbidden',
          message: 'Spots access blocked by policy',
          statusCode: 403,
        };
        return withRateLimitHeaders(
          NextResponse.json(errorResponse, { status: 403 }),
          rateLimitDecision
        );
      }
      throw spotsError;
    }

    const spots = (spotsData ?? []) as SpotRow[];
    if (spots.length === 0) {
      const response: ApiResponse<RecommendationResponse> = {
        data: {
          generatedAt: new Date().toISOString(),
          aiProvider: 'mock',
          model: null,
          assumptions: {
            forecastModel: FORECAST_MODEL_VERSION,
            note: 'No spots were available to score.',
          },
          recommendations: [],
        },
        message: 'No recommendations available',
      };
      recordAiRecommendationEvent({
        event: 'recommendation_success',
        userId: user.id,
        statusCode: 200,
        aiProvider: 'mock',
        recommendationCount: 0,
        durationMs: Date.now() - requestStartedAtMs,
      });

      return withRateLimitHeaders(NextResponse.json(response, { status: 200 }), rateLimitDecision);
    }

    const requestData = parsed.data;
    const requestDate = requestData.preferredStartTime
      ? new Date(requestData.preferredStartTime)
      : new Date(FORECAST_DEFAULT_ANCHOR_ISO);

    const requestedAmenities = normalizeList(requestData.requiredAmenities);
    const avoidedRestrictions = normalizeList(requestData.avoidRestrictions);

    const scored = spots
      .map((spot) => {
        const spotAmenities = derivedAmenities(spot);
        const matchedAmenities = requestedAmenities.filter((value) =>
          spotAmenities.includes(value)
        );
        const missingAmenities = requestedAmenities.filter(
          (value) => !spotAmenities.includes(value)
        );

        const restrictionPenalty = normalizeList(spot.restrictions).some((restriction) =>
          avoidedRestrictions.includes(restriction)
        )
          ? 14
          : 0;

        const amenityFit =
          requestedAmenities.length === 0
            ? 78
            : Math.round((matchedAmenities.length / requestedAmenities.length) * 100);

        const busyScore = calculateBusyScore(spot, requestDate, requestData.bookingType);
        const bookingProbability = Number((busyScore / 100).toFixed(2));
        const windows = buildBestWindows(spot, requestDate, requestData.bookingType);

        const score = clamp(
          Math.round(
            amenityFit * 0.55 +
              (100 - busyScore) * 0.35 +
              statusAvailabilityBoost(spot.status) -
              restrictionPenalty
          ),
          0,
          100
        );

        const defaultReason = buildDefaultReason({
          spotId: spot.id,
          title: spot.title,
          location: spot.location,
          spotType: spot.spot_type,
          status: spot.status,
          capacity: spot.capacity,
          score,
          predictedBusyScore: busyScore,
          likelyToBeBookedProbability: bookingProbability,
          bestWindows: windows,
          matchedAmenities,
          missingAmenities,
          fitSummary: '',
          reason: '',
        });

        return {
          spotId: spot.id,
          title: spot.title,
          location: spot.location,
          spotType: spot.spot_type,
          status: spot.status,
          capacity: spot.capacity,
          score,
          predictedBusyScore: busyScore,
          likelyToBeBookedProbability: bookingProbability,
          bestWindows: windows,
          matchedAmenities,
          missingAmenities,
          fitSummary: defaultReason.fitSummary,
          reason: defaultReason.reason,
        } satisfies RecommendationRow;
      })
      .sort((a, b) => b.score - a.score);

    const candidatePool = scored.slice(0, Math.min(MAX_AI_CANDIDATES, scored.length));

    const aiSelection = await maybeSelectRecommendationsWithAi({
      items: candidatePool,
      maxResults: requestData.maxResults,
      taskType: requestData.taskType,
      bookingType: requestData.bookingType,
      noisePreference: requestData.noisePreference,
    });

    if (aiSelection.fallbackReason) {
      recordAiRecommendationEvent({
        event: 'fallback_used',
        userId: user.id,
        statusCode: 200,
        fallbackReason: aiSelection.fallbackReason,
        durationMs: Date.now() - requestStartedAtMs,
      });
    }

    if (aiSelection.fallbackReason === 'provider_error') {
      recordAiRecommendationEvent({
        event: 'provider_error',
        userId: user.id,
        statusCode: 200,
        aiProvider: 'mock',
        durationMs: Date.now() - requestStartedAtMs,
      });
    }

    const candidateBySpotId = new Map(candidatePool.map((item) => [item.spotId, item]));
    const selectedByAi = aiSelection.selectedSpotIds
      .map((spotId) => candidateBySpotId.get(spotId))
      .filter((item): item is RecommendationRow => Boolean(item));

    const selectedSpotIds = new Set(selectedByAi.map((item) => item.spotId));
    const baselineRemainder = candidatePool.filter((item) => !selectedSpotIds.has(item.spotId));

    const orderedRecommendations = [...selectedByAi, ...baselineRemainder].slice(
      0,
      requestData.maxResults
    );

    const recommendations = orderedRecommendations.map((item) => {
      const enhanced = aiSelection.map.get(item.spotId);
      if (!enhanced) return item;

      return {
        ...item,
        reason: enhanced.reason,
        fitSummary: enhanced.fitSummary,
      };
    });

    const response: ApiResponse<RecommendationResponse> = {
      data: {
        generatedAt: new Date().toISOString(),
        aiProvider: aiSelection.aiProvider,
        model: aiSelection.model,
        assumptions: {
          forecastModel: FORECAST_MODEL_VERSION,
          note: 'Busyness and booking probability are deterministic mock estimates for project evaluation.',
        },
        recommendations,
      },
      message: 'AI recommendations generated successfully',
    };

    recordAiRecommendationEvent({
      event: 'recommendation_success',
      userId: user.id,
      statusCode: 200,
      aiProvider: aiSelection.aiProvider,
      recommendationCount: recommendations.length,
      durationMs: Date.now() - requestStartedAtMs,
    });

    return withRateLimitHeaders(NextResponse.json(response, { status: 200 }), rateLimitDecision);
  } catch (error) {
    console.error('POST /api/ai/recommendations error:', error);

    recordAiRecommendationEvent({
      event: 'recommendation_error',
      userId: telemetryUserId,
      statusCode: 500,
      durationMs: Date.now() - requestStartedAtMs,
    });

    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to generate AI recommendations',
      statusCode: 500,
    };
    return NextResponse.json(errorResponse, { status: 500 });
  }
}
