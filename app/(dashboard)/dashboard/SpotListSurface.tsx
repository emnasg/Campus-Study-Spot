'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { ReactElement } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { ApiError, ApiResponse, Spot, SpotStatus, SpotType } from '@/types';
import { formatTimeForDisplay, isWithinOperatingHoursNow } from '@/lib/utils/operating-hours';

type LoadState = 'loading' | 'success' | 'error';
export type SpotListSurfaceScenario = 'live' | 'loading' | 'success' | 'empty' | 'error';

interface SpotFilters {
  spotType?: SpotType;
  status?: SpotStatus;
  time?: string;
  restrictions: string[];
}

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

const parseSpotFilters = (searchParams: URLSearchParams): SpotFilters => {
  const spotType = searchParams.get('spotType') as SpotType | null;
  const status = searchParams.get('status') as SpotStatus | null;
  const time = searchParams.get('time');
  const restrictions = searchParams.getAll('restriction').filter(Boolean);

  return {
    spotType: spotType ?? undefined,
    status: status ?? undefined,
    time: time ?? undefined,
    restrictions,
  };
};

const buildSpotFiltersQuery = (filters: SpotFilters): string => {
  const params = new URLSearchParams();

  if (filters.spotType) params.set('spotType', filters.spotType);
  if (filters.status) params.set('status', filters.status);
  if (filters.time) params.set('time', filters.time);
  for (const restriction of filters.restrictions) {
    params.append('restriction', restriction);
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
};

const fetchSpots = async (signal: AbortSignal, filters: SpotFilters): Promise<Spot[]> => {
  const query = buildSpotFiltersQuery(filters);
  const response = await fetch(`/api/spots${query}`, {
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

const getSpotCardImageSrc = (spot: Spot): string | null => {
  const firstImage = spot.media.find((media) => media.mediaType === 'image');

  if (!firstImage) {
    return null;
  }

  return (
    firstImage.optimizedVariants?.card.webp ??
    firstImage.optimizedVariants?.card.avif ??
    firstImage.signedUrl ??
    null
  );
};

function getEffectiveStatusDisplay(spot: Spot): {
  label: string;
  badgeVariant: 'default' | 'secondary';
} {
  const isOutsideOperatingHours =
    spot.status === 'available' && !isWithinOperatingHoursNow(spot.openFrom, spot.openUntil);

  if (isOutsideOperatingHours) {
    return {
      label: `Opens ${formatTimeForDisplay(spot.openFrom)}`,
      badgeVariant: 'secondary',
    };
  }

  return {
    label: spotStatusLabels[spot.status],
    badgeVariant: 'secondary',
  };
}

export default function SpotListSurface({
  scenario = 'live',
  spots: scenarioSpots,
  errorMessage: scenarioErrorMessage,
  onPrimaryAction,
}: SpotListSurfaceProps): ReactElement {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isLive = scenario === 'live';

  const [spots, setSpots] = useState<Spot[]>(scenario === 'success' ? (scenarioSpots ?? []) : []);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [filters, setFilters] = useState<SpotFilters>(() => parseSpotFilters(searchParams));
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const filterDropdownRef = useRef<HTMLDivElement | null>(null);

  const updateUrlFilters = useCallback(
    (nextFilters: SpotFilters) => {
      const query = buildSpotFiltersQuery(nextFilters);
      router.replace(`${pathname}${query}`, { scroll: false });
    },
    [pathname, router]
  );

  const handleSpotTypeToggle = (spotType: SpotType): void => {
    const nextFilters: SpotFilters = {
      ...filters,
      spotType: filters.spotType === spotType ? undefined : spotType,
    };
    setFilters(nextFilters);
    updateUrlFilters(nextFilters);
  };

  const handleStatusToggle = (status: SpotStatus): void => {
    const nextFilters: SpotFilters = {
      ...filters,
      status: filters.status === status ? undefined : status,
    };
    setFilters(nextFilters);
    updateUrlFilters(nextFilters);
  };

  const handleTimeChange = (time: string): void => {
    const normalized = time ? `${time}:00` : undefined;
    const nextFilters: SpotFilters = {
      ...filters,
      time: normalized,
    };
    setFilters(nextFilters);
    updateUrlFilters(nextFilters);
  };

  const handleRestrictionToggle = (restriction: string): void => {
    const nextRestrictions = filters.restrictions.includes(restriction)
      ? filters.restrictions.filter((value) => value !== restriction)
      : [...filters.restrictions, restriction];
    const nextFilters: SpotFilters = {
      ...filters,
      restrictions: nextRestrictions,
    };
    setFilters(nextFilters);
    updateUrlFilters(nextFilters);
  };

  const handleResetFilters = (): void => {
    const nextFilters: SpotFilters = { restrictions: [] };
    setFilters(nextFilters);
    updateUrlFilters(nextFilters);
  };

  const handleRetry = (): void => {
    if (!isLive) {
      onPrimaryAction?.();
      return;
    }

    setLoadState('loading');
    setErrorMessage('');
  };

  useEffect(() => {
    if (!isLive) return;

    const controller = new AbortController();
    let isMounted = true;

    fetchSpots(controller.signal, filters)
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
  }, [filters, isLive]);

  useEffect(() => {
    if (!showFilters) {
      return;
    }

    const handlePointerOutside = (event: MouseEvent | TouchEvent): void => {
      if (!filterDropdownRef.current) {
        return;
      }

      const target = event.target;
      if (target instanceof Node && !filterDropdownRef.current.contains(target)) {
        setShowFilters(false);
      }
    };

    const handleScrollClose = (): void => {
      setShowFilters(false);
    };

    const handleEscapeClose = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setShowFilters(false);
      }
    };

    document.addEventListener('mousedown', handlePointerOutside);
    document.addEventListener('touchstart', handlePointerOutside);
    window.addEventListener('scroll', handleScrollClose, { passive: true });
    window.addEventListener('keydown', handleEscapeClose);

    return () => {
      document.removeEventListener('mousedown', handlePointerOutside);
      document.removeEventListener('touchstart', handlePointerOutside);
      window.removeEventListener('scroll', handleScrollClose);
      window.removeEventListener('keydown', handleEscapeClose);
    };
  }, [showFilters]);

  const availableRestrictions = useMemo(() => {
    const uniqueRestrictions = new Set<string>();
    for (const spot of spots) {
      for (const restriction of spot.restrictions) {
        uniqueRestrictions.add(restriction);
      }
    }
    return Array.from(uniqueRestrictions).sort();
  }, [spots]);

  const viewLoadState: LoadState = isLive
    ? loadState
    : scenario === 'loading'
      ? 'loading'
      : scenario === 'error'
        ? 'error'
        : 'success';

  const viewSpots = useMemo(
    () => (isLive ? spots : scenario === 'success' ? (scenarioSpots ?? []) : []),
    [isLive, scenario, scenarioSpots, spots]
  );

  const viewErrorMessage = isLive
    ? errorMessage
    : (scenarioErrorMessage ?? 'Unable to load study spots right now.');

  const searchedSpots = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    if (!normalizedQuery) {
      return viewSpots;
    }

    return viewSpots.filter((spot) => {
      const title = spot.title.toLowerCase();
      const location = spot.location.toLowerCase();
      return title.includes(normalizedQuery) || location.includes(normalizedQuery);
    });
  }, [searchQuery, viewSpots]);

  const hasSearchQuery = searchQuery.trim().length > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="w-full sm:flex-1">
          <label htmlFor="spot-search" className="sr-only">
            Search spots by title or location
          </label>
          <input
            id="spot-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by title or location"
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <div className="relative shrink-0" ref={filterDropdownRef}>
          <Button
            type="button"
            variant="outline"
            className="w-full sm:w-auto"
            onClick={() => setShowFilters((current) => !current)}
            aria-expanded={showFilters}
            aria-controls="spot-filter-panel"
          >
            {showFilters ? 'Hide Filters' : 'Show Filters'}
          </Button>

          {showFilters && (
            <Card
              id="spot-filter-panel"
              data-testid="filter-panel"
              className="absolute right-0 top-full z-20 mt-2 w-[min(24rem,calc(100vw-2rem))] border border-border/90 shadow-xl"
            >
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Filter Study Spots</CardTitle>
              </CardHeader>
              <CardContent className="max-h-80 space-y-4 overflow-y-auto pb-4">
                <div>
                  <p className="mb-2 text-sm font-semibold">Spot Type</p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(spotTypeLabels) as SpotType[]).map((spotType) => (
                      <Button
                        key={spotType}
                        size="sm"
                        variant={filters.spotType === spotType ? 'default' : 'outline'}
                        onClick={() => handleSpotTypeToggle(spotType)}
                      >
                        {spotTypeLabels[spotType]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-sm font-semibold">Status</p>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(spotStatusLabels) as SpotStatus[]).map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant={filters.status === status ? 'default' : 'outline'}
                        onClick={() => handleStatusToggle(status)}
                      >
                        {spotStatusLabels[status]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="open-at-time" className="mb-2 block text-sm font-semibold">
                    Open At
                  </label>
                  <input
                    id="open-at-time"
                    type="time"
                    value={filters.time ? filters.time.slice(0, 5) : ''}
                    onChange={(event) => handleTimeChange(event.target.value)}
                    className="w-full rounded border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>

                {availableRestrictions.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-semibold">Restrictions</p>
                    <div className="flex flex-wrap gap-2">
                      {availableRestrictions.map((restriction) => (
                        <Button
                          key={restriction}
                          size="sm"
                          variant={
                            filters.restrictions.includes(restriction) ? 'default' : 'outline'
                          }
                          onClick={() => handleRestrictionToggle(restriction)}
                        >
                          {formatTagLabel(restriction)}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                <Button variant="secondary" className="w-full" onClick={handleResetFilters}>
                  Reset Filters
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {viewLoadState === 'loading' && (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Loading spots"
        >
          <SpotCardSkeleton />
          <SpotCardSkeleton />
          <SpotCardSkeleton />
        </div>
      )}

      {viewLoadState === 'error' && (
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
      )}

      {viewLoadState === 'success' && searchedSpots.length === 0 && (
        <Card>
          <CardHeader>
            <div
              aria-hidden="true"
              className="mb-2 flex h-20 w-20 items-center justify-center rounded-full border border-border bg-muted"
            >
              <div className="h-10 w-10 rounded-full bg-primary/15" />
            </div>
            <CardTitle>
              {hasSearchQuery ? 'No matching spots found' : 'No study spots available'}
            </CardTitle>
            <CardDescription>
              {hasSearchQuery
                ? 'Try a different title or location keyword, or adjust filters.'
                : 'We cannot find any active spots right now. Refresh the list to check for newly posted Standard or Premium spots.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleRetry}>Refresh Spots</Button>
          </CardContent>
        </Card>
      )}

      {viewLoadState === 'success' && searchedSpots.length > 0 && (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          data-testid="spot-grid"
        >
          {searchedSpots.map((spot) => {
            const cardImageSrc = getSpotCardImageSrc(spot);
            const effectiveStatus = getEffectiveStatusDisplay(spot);

            return (
              <Link
                key={spot.id}
                href={`/dashboard/spots/${spot.id}`}
                className="transition hover:opacity-80"
              >
                <Card className="h-full overflow-hidden transition hover:shadow-lg">
                  {cardImageSrc ? (
                    <Image
                      src={cardImageSrc}
                      alt={`${spot.title} preview image`}
                      width={640}
                      height={360}
                      className="h-48 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-48 w-full items-center justify-center bg-muted text-sm text-muted-foreground">
                      No image available
                    </div>
                  )}
                  <CardContent className="space-y-3 px-4 pb-4 pt-6 sm:p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg font-semibold text-foreground">{spot.title}</h3>
                        <p className="mt-1 text-sm text-muted-foreground">{spot.location}</p>
                      </div>
                      <Badge variant="secondary" className="font-medium">
                        Capacity {spot.capacity}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge>{spotTypeLabels[spot.spotType]}</Badge>
                      <Badge variant={effectiveStatus.badgeVariant}>{effectiveStatus.label}</Badge>
                    </div>

                    <div>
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

                    <div>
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
            );
          })}
        </div>
      )}
    </div>
  );
}
