'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ReactElement } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { ApiError, ApiResponse, Spot, SpotStatus, SpotType } from '@/types';

type LoadState = 'loading' | 'success' | 'error';
export type SpotListSurfaceScenario = 'live' | 'loading' | 'success' | 'empty' | 'error';

const spotTypeLabels: Record<SpotType, string> = {
  standard: 'Standard',
  premium: 'Premium',
};

const spotStatusLabels: Record<SpotStatus, string> = {
  available: 'Available',
  pending_approval: 'Pending Approval',
  reserved: 'Reserved',
  in_use: 'In Use',
  maintenance: 'Maintenance',
};

const formatTagLabel = (value: string): string =>
  value
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());

const getApiErrorMessage = (payload: unknown): string | null => {
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<ApiError>;
  return typeof candidate.message === 'string' && candidate.message.length > 0
    ? candidate.message
    : null;
};

const fetchSpots = async (signal: AbortSignal): Promise<Spot[]> => {
  const response = await fetch('/api/spots', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal,
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(getApiErrorMessage(payload) ?? 'Unable to load study spots right now.');
  }

  const apiResponse = payload as Partial<ApiResponse<unknown>>;
  if (!Array.isArray(apiResponse?.data)) {
    throw new Error('Received an unexpected response while loading study spots.');
  }

  return apiResponse.data as Spot[];
};

const SpotCardSkeleton = (): ReactElement => (
  <Card className="p-5">
    <Skeleton className="h-5 w-1/2" />
    <Skeleton className="mt-3 h-4 w-2/3" />
    <div className="mt-4 flex gap-2">
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-6 w-28 rounded-full" />
    </div>
    <div className="mt-5 space-y-3">
      <Skeleton className="h-4 w-1/3" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <Skeleton className="h-4 w-1/3" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-28 rounded-full" />
      </div>
    </div>
  </Card>
);

/**
 * Props for rendering spot discovery list states in production and Storybook.
 */
export interface SpotListSurfaceProps {
  /**
   * Render mode for the surface. Use live for API-driven behavior.
   */
  scenario?: SpotListSurfaceScenario;
  /**
   * Spot rows to render when using the success scenario.
   */
  spots?: Spot[];
  /**
   * Error message shown in the error scenario.
   */
  errorMessage?: string;
  /**
   * Optional primary action callback for empty state CTA.
   */
  onPrimaryAction?: () => void;
}

export default function SpotListSurface({
  scenario = 'live',
  spots: scenarioSpots,
  errorMessage: scenarioErrorMessage,
  onPrimaryAction,
}: SpotListSurfaceProps): ReactElement {
  const [spots, setSpots] = useState<Spot[]>(scenario === 'success' ? (scenarioSpots ?? []) : []);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const isLive = scenario === 'live';

  const handleRetry = (): void => {
    if (!isLive) {
      onPrimaryAction?.();
      return;
    }

    setLoadState('loading');
    setErrorMessage('');
    setRequestKey((current) => current + 1);
  };

  useEffect(() => {
    if (!isLive) return;

    const controller = new AbortController();
    let isMounted = true;

    fetchSpots(controller.signal)
      .then((nextSpots) => {
        if (!isMounted) return;
        setSpots(nextSpots);
        setLoadState('success');
      })
      .catch((error: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setErrorMessage(
          error instanceof Error ? error.message : 'Unable to load study spots right now.'
        );
        setLoadState('error');
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [requestKey, isLive]);

  const viewLoadState: LoadState = isLive
    ? loadState
    : scenario === 'loading'
      ? 'loading'
      : scenario === 'error'
        ? 'error'
        : 'success';

  const viewSpots = isLive ? spots : scenario === 'success' ? (scenarioSpots ?? []) : [];

  const viewErrorMessage = isLive
    ? errorMessage
    : (scenarioErrorMessage ?? 'Unable to load study spots right now.');

  if (viewLoadState === 'loading') {
    return (
      <div
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        aria-label="Loading spots"
      >
        <SpotCardSkeleton />
        <SpotCardSkeleton />
        <SpotCardSkeleton />
      </div>
    );
  }

  if (viewLoadState === 'error') {
    return (
      <Alert>
        <AlertTitle>Unable to load study spots</AlertTitle>
        <AlertDescription>{viewErrorMessage}</AlertDescription>
        <p className="mt-3 text-sm text-muted-foreground">
          Try again to refresh availability and status.
        </p>
        <Button className="mt-4" variant="secondary" onClick={handleRetry}>
          Try Again
        </Button>
      </Alert>
    );
  }

  if (viewSpots.length === 0) {
    return (
      <Card>
        <CardHeader>
          <div
            aria-hidden="true"
            className="mb-2 flex h-20 w-20 items-center justify-center rounded-full border border-border bg-muted"
          >
            <div className="h-10 w-10 rounded-full bg-primary/15" />
          </div>
          <CardTitle>No study spots available</CardTitle>
          <CardDescription>
            We cannot find any active spots right now. Refresh the list to check for newly posted
            Standard or Premium spots.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handleRetry}>Refresh Spots</Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {viewSpots.map((spot) => (
        <Link
          key={spot.id}
          href={`/dashboard/spots/${spot.id}`}
          className="transition hover:opacity-80"
        >
          <Card className="h-full transition hover:shadow-lg">
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{spot.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{spot.location}</p>
                </div>
                <Badge variant="secondary" className="font-medium">
                  Capacity {spot.capacity}
                </Badge>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Badge>{spotTypeLabels[spot.spotType]}</Badge>
                <Badge variant="secondary">{spotStatusLabels[spot.status]}</Badge>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Feature Tags
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {spot.experienceFeatures.length > 0 ? (
                    spot.experienceFeatures.map((feature) => (
                      <Badge
                        key={`${spot.id}-feature-${feature}`}
                        variant="secondary"
                        className="font-medium"
                      >
                        {formatTagLabel(feature)}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">
                      None
                    </Badge>
                  )}
                </div>
              </div>

              <div className="mt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Restrictions
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {spot.restrictions.length > 0 ? (
                    spot.restrictions.map((restriction) => (
                      <Badge
                        key={`${spot.id}-restriction-${restriction}`}
                        variant="outline"
                        className="font-medium"
                      >
                        {formatTagLabel(restriction)}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="outline" className="text-muted-foreground">
                      None
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
