const DEFAULT_MAX_REQUESTS = 10;
const DEFAULT_WINDOW_SECONDS = 60;
const MAX_BUCKETS = 5000;

interface RateLimitBucket {
  count: number;
  windowStartedAtMs: number;
}

export interface AiRateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSeconds: number;
  resetAtUnixSeconds: number;
}

const rateLimitBuckets = new Map<string, RateLimitBucket>();

function pruneExpiredBuckets(nowMs: number, windowMs: number): void {
  for (const [key, bucket] of rateLimitBuckets.entries()) {
    if (nowMs - bucket.windowStartedAtMs >= windowMs) {
      rateLimitBuckets.delete(key);
    }
  }
}

function enforceBucketCapacity(): void {
  if (rateLimitBuckets.size < MAX_BUCKETS) return;

  const oldestKey = rateLimitBuckets.keys().next().value;
  if (oldestKey) {
    rateLimitBuckets.delete(oldestKey);
  }
}

function toPositiveInteger(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

export function getAiRateLimitSettings(): { maxRequests: number; windowSeconds: number } {
  return {
    maxRequests: toPositiveInteger(
      process.env.AI_RECOMMENDATIONS_RATE_LIMIT_MAX_REQUESTS,
      DEFAULT_MAX_REQUESTS
    ),
    windowSeconds: toPositiveInteger(
      process.env.AI_RECOMMENDATIONS_RATE_LIMIT_WINDOW_SECONDS,
      DEFAULT_WINDOW_SECONDS
    ),
  };
}

export function consumeAiRecommendationRateLimit(
  userId: string,
  nowMs = Date.now()
): AiRateLimitDecision {
  const settings = getAiRateLimitSettings();
  const windowMs = settings.windowSeconds * 1000;

  // Keep memory bounded for long-lived processes by removing expired windows.
  pruneExpiredBuckets(nowMs, windowMs);

  const bucket = rateLimitBuckets.get(userId);

  if (!bucket || nowMs - bucket.windowStartedAtMs >= windowMs) {
    enforceBucketCapacity();
    rateLimitBuckets.set(userId, {
      count: 1,
      windowStartedAtMs: nowMs,
    });

    return {
      allowed: true,
      limit: settings.maxRequests,
      remaining: Math.max(settings.maxRequests - 1, 0),
      retryAfterSeconds: settings.windowSeconds,
      resetAtUnixSeconds: Math.ceil((nowMs + windowMs) / 1000),
    };
  }

  if (bucket.count >= settings.maxRequests) {
    const resetAtMs = bucket.windowStartedAtMs + windowMs;
    const retryAfterSeconds = Math.max(Math.ceil((resetAtMs - nowMs) / 1000), 1);

    return {
      allowed: false,
      limit: settings.maxRequests,
      remaining: 0,
      retryAfterSeconds,
      resetAtUnixSeconds: Math.ceil(resetAtMs / 1000),
    };
  }

  bucket.count += 1;

  return {
    allowed: true,
    limit: settings.maxRequests,
    remaining: Math.max(settings.maxRequests - bucket.count, 0),
    retryAfterSeconds: settings.windowSeconds,
    resetAtUnixSeconds: Math.ceil((bucket.windowStartedAtMs + windowMs) / 1000),
  };
}

export function resetAiRecommendationRateLimitStore(): void {
  rateLimitBuckets.clear();
}
