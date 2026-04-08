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

type LoadState = 'loading' | 'success' | 'error' | 'not-found';
export type SpotDetailSurfaceScenario = 'live' | 'loading' | 'success' | 'error' | 'not-found';

const spotTypeLabels: Record<SpotType, string> = {
  standard: 'Standard',
  premium: 'Premium',
};

const spotStatusLabels: Record<SpotStatus, string> = {
  draft: 'Draft',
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

const fetchSpotDetail = async (
  spotId: string,
  signal: AbortSignal
): Promise<{ spot: Spot | null; statusCode: number }> => {
  const response = await fetch(`/api/spots/${spotId}`, {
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
    if (response.status === 404) {
      return { spot: null, statusCode: 404 };
    }
    throw new Error(getApiErrorMessage(payload) ?? 'Unable to load spot details right now.');
  }

  const apiResponse = payload as Partial<ApiResponse<unknown>>;
  if (!apiResponse?.data || typeof apiResponse.data !== 'object') {
    throw new Error('Received an unexpected response while loading spot details.');
  }

  return { spot: apiResponse.data as Spot, statusCode: 200 };
};

const DetailSkeleton = (): ReactElement => (
  <div className="space-y-6">
    <div>
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="mt-2 h-4 w-1/2" />
    </div>

    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-1/4" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-2 h-6 w-32" />
        </div>
        <div>
          <Skeleton className="h-4 w-20" />
          <Skeleton className="mt-2 h-6 w-40" />
        </div>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-1/4" />
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </CardContent>
    </Card>
  </div>
);

export interface SpotDetailSurfaceProps {
  spotId: string;
  /**
   * Render mode for the surface. Use live for API-driven behavior.
   */
  scenario?: SpotDetailSurfaceScenario;
  /**
   * Spot row to render when using the success scenario.
   */
  spot?: Spot;
  /**
   * Error message shown in the error scenario.
   */
  errorMessage?: string;
  /**
   * Optional callback used for retry in static scenarios.
   */
  onRetry?: () => void;
}

export default function SpotDetailSurface({
  spotId,
  scenario = 'live',
  spot: scenarioSpot,
  errorMessage: scenarioErrorMessage,
  onRetry,
}: SpotDetailSurfaceProps): ReactElement {
  const [spot, setSpot] = useState<Spot | null>(
    scenario === 'success' ? (scenarioSpot ?? null) : null
  );
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const isLive = scenario === 'live';

  const handleRetry = (): void => {
    if (!isLive) {
      onRetry?.();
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

    fetchSpotDetail(spotId, controller.signal)
      .then(({ spot: fetchedSpot, statusCode }) => {
        if (!isMounted) return;
        if (statusCode === 404) {
          setLoadState('not-found');
          return;
        }
        setSpot(fetchedSpot);
        setLoadState('success');
      })
      .catch((error: unknown) => {
        if (!isMounted || controller.signal.aborted) return;
        setErrorMessage(
          error instanceof Error ? error.message : 'Unable to load spot details right now.'
        );
        setLoadState('error');
      });

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [spotId, requestKey, isLive]);

  const viewLoadState: LoadState = isLive
    ? loadState
    : scenario === 'loading'
      ? 'loading'
      : scenario === 'error'
        ? 'error'
        : scenario === 'not-found'
          ? 'not-found'
          : 'success';

  const viewSpot = isLive ? spot : scenario === 'success' ? (scenarioSpot ?? null) : null;
  const viewErrorMessage = isLive
    ? errorMessage
    : (scenarioErrorMessage ?? 'Unable to load spot details right now.');

  if (viewLoadState === 'loading') {
    return <DetailSkeleton />;
  }

  if (viewLoadState === 'not-found') {
    return (
      <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTitle>Spot not found</AlertTitle>
        <AlertDescription>
          The spot you&apos;re looking for doesn&apos;t exist. It may have been removed or the link
          is incorrect.
        </AlertDescription>
        <div className="mt-4 flex gap-2">
          <Link href="/dashboard">
            <Button variant="secondary">Back to Dashboard</Button>
          </Link>
        </div>
      </Alert>
    );
  }

  if (viewLoadState === 'error') {
    return (
      <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTitle>Unable to load spot details</AlertTitle>
        <AlertDescription>{viewErrorMessage}</AlertDescription>
        <div className="mt-4 flex gap-2">
          <Button onClick={handleRetry}>Try Again</Button>
          <Link href="/dashboard">
            <Button variant="secondary">Back to Dashboard</Button>
          </Link>
        </div>
      </Alert>
    );
  }

  if (!viewSpot) {
    return (
      <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
        <AlertTitle>Spot data missing</AlertTitle>
        <AlertDescription>Unable to display spot information.</AlertDescription>
      </Alert>
    );
  }

  const canBook = viewSpot.status === 'available';
  const bookingHref = `/dashboard/my-bookings?spotId=${encodeURIComponent(viewSpot.id)}`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          {viewSpot.title}
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">{viewSpot.location}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Status
            </p>
            <Badge className="mt-2">{spotStatusLabels[viewSpot.status]}</Badge>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Type
            </p>
            <Badge variant="secondary" className="mt-2">
              {spotTypeLabels[viewSpot.spotType]}
            </Badge>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Capacity
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">{viewSpot.capacity} people</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Operating Hours
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              {viewSpot.openFrom} - {viewSpot.openUntil}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Premium Experience Features</CardTitle>
          <CardDescription>
            {viewSpot.spotType === 'premium'
              ? 'Exclusive amenities and features available at this spot'
              : 'This is a standard study spot'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {viewSpot.experienceFeatures.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {viewSpot.experienceFeatures.map((feature) => (
                <Badge key={`feature-${feature}`} variant="secondary" className="font-medium">
                  {formatTagLabel(feature)}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No special features</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Usage Restrictions</CardTitle>
          <CardDescription>Rules and limitations for booking this spot</CardDescription>
        </CardHeader>
        <CardContent>
          {viewSpot.restrictions.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {viewSpot.restrictions.map((restriction) => (
                <Badge key={`restriction-${restriction}`} variant="outline" className="font-medium">
                  {formatTagLabel(restriction)}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No special restrictions</p>
          )}
        </CardContent>
      </Card>

      {viewSpot.extensionAllowed && (
        <Card>
          <CardHeader>
            <CardTitle>Extension Eligibility</CardTitle>
            <CardDescription>Eligible for booking extensions</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground">
              Extensions cost{' '}
              <span className="font-semibold">{viewSpot.extensionTicketCost} ticket(s)</span> per
              extension.
            </p>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2 pt-2">
        {canBook ? (
          <Link href={bookingHref}>
            <Button>Book This Spot</Button>
          </Link>
        ) : (
          <Button disabled>Unavailable Right Now</Button>
        )}
        <Link href="/dashboard">
          <Button variant="secondary">Back to Dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
