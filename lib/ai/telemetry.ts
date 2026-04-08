export type AiRecommendationEventName =
  | 'request_received'
  | 'premium_denied'
  | 'rate_limited'
  | 'provider_error'
  | 'fallback_used'
  | 'recommendation_success'
  | 'recommendation_error';

interface AiRecommendationTelemetryEvent {
  event: AiRecommendationEventName;
  userId?: string;
  statusCode?: number;
  aiProvider?: 'openrouter' | 'mock';
  fallbackReason?: 'missing_api_key' | 'provider_error' | 'invalid_selection';
  recommendationCount?: number;
  durationMs?: number;
}

interface AiRecommendationMetrics {
  usageVolume: number;
  fallbackCount: number;
  successCount: number;
  errorCount: number;
  premiumDeniedCount: number;
  rateLimitedCount: number;
  providerErrorCount: number;
  response2xxCount: number;
  response4xxCount: number;
  response5xxCount: number;
}

const metrics: AiRecommendationMetrics = {
  usageVolume: 0,
  fallbackCount: 0,
  successCount: 0,
  errorCount: 0,
  premiumDeniedCount: 0,
  rateLimitedCount: 0,
  providerErrorCount: 0,
  response2xxCount: 0,
  response4xxCount: 0,
  response5xxCount: 0,
};

function incrementResponseHealth(statusCode: number | undefined): void {
  if (!statusCode) return;

  if (statusCode >= 500) {
    metrics.response5xxCount += 1;
    return;
  }

  if (statusCode >= 400) {
    metrics.response4xxCount += 1;
    return;
  }

  if (statusCode >= 200) {
    metrics.response2xxCount += 1;
  }
}

function isTerminalResponseEvent(event: AiRecommendationEventName): boolean {
  return (
    event === 'recommendation_success' ||
    event === 'recommendation_error' ||
    event === 'premium_denied' ||
    event === 'rate_limited'
  );
}

export function recordAiRecommendationEvent(payload: AiRecommendationTelemetryEvent): void {
  if (payload.event === 'request_received') metrics.usageVolume += 1;
  if (payload.event === 'fallback_used') metrics.fallbackCount += 1;
  if (payload.event === 'recommendation_success') metrics.successCount += 1;
  if (payload.event === 'recommendation_error') metrics.errorCount += 1;
  if (payload.event === 'premium_denied') metrics.premiumDeniedCount += 1;
  if (payload.event === 'rate_limited') metrics.rateLimitedCount += 1;
  if (payload.event === 'provider_error') metrics.providerErrorCount += 1;

  if (isTerminalResponseEvent(payload.event)) {
    incrementResponseHealth(payload.statusCode);
  }

  console.info(
    JSON.stringify({
      scope: 'ai.recommendations',
      timestamp: new Date().toISOString(),
      ...payload,
    })
  );
}

export function getAiRecommendationMetrics(): AiRecommendationMetrics & {
  fallbackRate: number;
  successRate: number;
} {
  const usageVolume = Math.max(metrics.usageVolume, 1);

  return {
    ...metrics,
    fallbackRate: Number((metrics.fallbackCount / usageVolume).toFixed(4)),
    successRate: Number((metrics.successCount / usageVolume).toFixed(4)),
  };
}

export function resetAiRecommendationMetrics(): void {
  metrics.usageVolume = 0;
  metrics.fallbackCount = 0;
  metrics.successCount = 0;
  metrics.errorCount = 0;
  metrics.premiumDeniedCount = 0;
  metrics.rateLimitedCount = 0;
  metrics.providerErrorCount = 0;
  metrics.response2xxCount = 0;
  metrics.response4xxCount = 0;
  metrics.response5xxCount = 0;
}
