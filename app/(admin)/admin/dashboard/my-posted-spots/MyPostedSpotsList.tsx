'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useOptimisticList } from '@/hooks/useOptimisticList';
import { useUrlListState } from '@/hooks/useUrlListState';
import type { ApiResponse, SpotMineSummaryItem, SpotStatus } from '@/types';
import {
  formatOperatingWindowForDisplay,
  formatTimeForDisplay,
  isWithinOperatingHoursNow,
} from '@/lib/utils/operating-hours';

const spotStatusLabels: Record<SpotStatus, string> = {
  draft: 'Draft',
  available: 'Available',
  pending_approval: 'Pending Approval',
  reserved: 'Reserved',
  in_use: 'In Use',
  maintenance: 'Maintenance',
};

const spotStatusColors: Record<SpotStatus, string> = {
  draft: 'secondary',
  available: 'default',
  pending_approval: 'outline',
  reserved: 'secondary',
  in_use: 'default',
  maintenance: 'destructive',
};

type ViewScenario = 'live' | 'loading' | 'error' | 'empty' | 'success';

export interface MyPostedSpotsListProps {
  scenario?: ViewScenario;
  scenarioSummaries?: SpotMineSummaryItem[];
  scenarioErrorMessage?: string;
}

function getEffectiveStatusDisplay(spot: SpotMineSummaryItem['spot']): {
  label: string;
  variant: string;
} {
  const isOutsideOperatingHours =
    spot.status === 'available' && !isWithinOperatingHoursNow(spot.openFrom, spot.openUntil);

  if (isOutsideOperatingHours) {
    return {
      label: `Opens ${formatTimeForDisplay(spot.openFrom)}`,
      variant: 'secondary',
    };
  }

  return {
    label: spotStatusLabels[spot.status],
    variant: spotStatusColors[spot.status],
  };
}

export default function MyPostedSpotsList({
  scenario = 'live',
  scenarioSummaries = [],
  scenarioErrorMessage,
}: MyPostedSpotsListProps) {
  const isLive = scenario === 'live';
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const [spotSummaries, setSpotSummaries] = useState<SpotMineSummaryItem[]>(
    scenario === 'success' ? scenarioSummaries : []
  );
  const {
    items: optimisticSpotSummaries,
    removeById: removeOptimisticSpot,
    setItems: setOptimisticSpots,
  } = useOptimisticList(spotSummaries, (summary) => summary.spot.id);
  const {
    state: listState,
    setQuery,
    setSort,
    setStatus,
  } = useUrlListState({
    pathname,
    initialSearchParams: searchParams,
    replace: (href) => {
      router.replace(href, { scroll: false });
    },
  });
  const [isLoading, setIsLoading] = useState(isLive);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  useEffect(() => {
    if (!isLive) {
      return;
    }

    const fetchSpots = async () => {
      try {
        const response = await fetch('/api/spots/mine/summary');
        if (!response.ok) {
          throw new Error('Failed to fetch spots');
        }
        const payload = (await response.json()) as ApiResponse<SpotMineSummaryItem[]>;
        const nextSummaries = payload.data ?? [];
        setSpotSummaries(nextSummaries);
        setOptimisticSpots(nextSummaries);
      } catch (err) {
        console.error('Error fetching spots:', err);
        setError('Failed to load your spots');
        showToast({
          variant: 'error',
          title: 'Error',
          description: 'Failed to load your spots',
        });
      } finally {
        setIsLoading(false);
      }
    };

    fetchSpots();
  }, [isLive, setOptimisticSpots, showToast]);

  const viewLoading = isLive ? isLoading : scenario === 'loading';
  const viewError = isLive
    ? error
    : scenario === 'error'
      ? (scenarioErrorMessage ?? 'Failed to load your spots')
      : null;

  const sourceSummaries = useMemo(() => {
    if (isLive) {
      return optimisticSpotSummaries;
    }

    if (scenario === 'empty') {
      return [];
    }

    if (scenario === 'success') {
      return scenarioSummaries;
    }

    return [];
  }, [isLive, optimisticSpotSummaries, scenario, scenarioSummaries]);

  const handleDelete = async (spotId: string) => {
    if (!window.confirm('Are you sure? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(spotId);
    const snapshot = optimisticSpotSummaries;
    removeOptimisticSpot(spotId);

    try {
      const response = await fetch(`/api/spots/${spotId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete spot');
      }

      setSpotSummaries((prev) => prev.filter((summary) => summary.spot.id !== spotId));
      showToast({
        variant: 'success',
        title: 'Success',
        description: 'Spot deleted successfully',
      });
    } catch (err) {
      console.error('Error deleting spot:', err);
      setOptimisticSpots(snapshot);
      showToast({
        variant: 'error',
        title: 'Error',
        description: 'Failed to delete spot',
      });
    } finally {
      setIsDeleting(null);
    }
  };

  const visibleSpotSummaries = useMemo(() => {
    const query = listState.query.trim().toLowerCase();

    const filtered = sourceSummaries.filter((summary) => {
      const titleMatch = summary.spot.title.toLowerCase().includes(query);
      const locationMatch = summary.spot.location.toLowerCase().includes(query);
      const matchesQuery = query.length === 0 ? true : titleMatch || locationMatch;

      const matchesStatus =
        listState.status === 'all' ? true : summary.spot.status === listState.status;

      return matchesQuery && matchesStatus;
    });

    const sorted = [...filtered];
    if (listState.sort === 'title') {
      sorted.sort((a, b) => a.spot.title.localeCompare(b.spot.title));
      return sorted;
    }

    sorted.sort((a, b) => {
      const left = new Date(a.spot.createdAt).getTime();
      const right = new Date(b.spot.createdAt).getTime();
      return listState.sort === 'oldest' ? left - right : right - left;
    });

    return sorted;
  }, [listState.query, listState.sort, listState.status, sourceSummaries]);

  if (viewLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-6 w-full" />
              <Skeleton className="mt-2 h-4 w-2/3" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-4 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (viewError) {
    return (
      <Card className="border-destructive bg-destructive/10">
        <CardContent className="pt-6 text-destructive">{viewError}</CardContent>
      </Card>
    );
  }

  if (sourceSummaries.length === 0) {
    return (
      <Card>
        <CardContent className="pt-12 text-center">
          <h3 className="text-lg font-medium text-foreground">No spots yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            You haven&apos;t posted any study spots. Get started by creating your first spot!
          </p>
          <Link href="/admin/dashboard/post-spot">
            <Button className="mt-4">Create a Spot</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr]">
            <div className="space-y-1">
              <label
                htmlFor="posted-spot-query"
                className="text-xs font-semibold text-muted-foreground"
              >
                Search
              </label>
              <input
                id="posted-spot-query"
                type="search"
                value={listState.query}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="Search by title or location"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="posted-spot-status"
                className="text-xs font-semibold text-muted-foreground"
              >
                Status
              </label>
              <select
                id="posted-spot-status"
                value={listState.status}
                onChange={(event) => setStatus(event.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="all">All statuses</option>
                <option value="draft">Draft</option>
                <option value="available">Available</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="reserved">Reserved</option>
                <option value="in_use">In Use</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="posted-spot-sort"
                className="text-xs font-semibold text-muted-foreground"
              >
                Sort
              </label>
              <select
                id="posted-spot-sort"
                value={listState.sort}
                onChange={(event) => setSort(event.target.value as 'newest' | 'oldest' | 'title')}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="title">Title (A-Z)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {visibleSpotSummaries.length === 0 ? (
        <Card>
          <CardContent className="pt-8">
            <h3 className="text-lg font-medium text-foreground">No matching spots</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Try a different search, status filter, or sort option.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {visibleSpotSummaries.map((summary) => {
        const spot = summary.spot;
        const statusDisplay = getEffectiveStatusDisplay(spot);

        return (
          <Card key={spot.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-xl">{spot.title}</CardTitle>
                  <CardDescription>{spot.location}</CardDescription>
                </div>
                <Badge variant={statusDisplay.variant as any}>{statusDisplay.label}</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {spot.media.length > 0 && (
                <div className="overflow-hidden rounded-md border border-border bg-muted/40 p-2">
                  <div className="flex gap-2 overflow-x-auto">
                    {spot.media.map((mediaItem) =>
                      mediaItem.mediaType === 'image' && mediaItem.signedUrl ? (
                        // Signed or CDN URLs are rendered directly for preview strips.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={mediaItem.id}
                          src={mediaItem.signedUrl}
                          alt={`Uploaded media for ${spot.title}`}
                          className="h-20 w-28 rounded-md border border-border object-cover"
                        />
                      ) : (
                        <div
                          key={mediaItem.id}
                          className="flex h-20 w-28 items-center justify-center rounded-md border border-border bg-background text-xs text-muted-foreground"
                        >
                          Video
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm md:grid-cols-6">
                <div>
                  <p className="text-muted-foreground">Capacity</p>
                  <p className="font-medium">{spot.capacity} people</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Type</p>
                  <p className="font-medium capitalize">{spot.spotType}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Open Window</p>
                  <p className="font-medium">
                    {formatOperatingWindowForDisplay(spot.openFrom, spot.openUntil)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Media</p>
                  <p className="font-medium">{summary.mediaCount} file(s)</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Bookings</p>
                  <p className="font-medium">{summary.totalBookings}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Active Users</p>
                  <p className="font-medium">{summary.activeUsers}</p>
                </div>
              </div>

              {(spot.restrictions.length > 0 || spot.experienceFeatures.length > 0) && (
                <div className="space-y-2 border-t border-border pt-4">
                  {spot.restrictions.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Restrictions</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {spot.restrictions.map((r) => (
                          <Badge key={r} variant="outline" className="text-xs">
                            {r}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  {spot.experienceFeatures.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">Premium Features</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {spot.experienceFeatures.map((f) => (
                          <Badge key={f} variant="secondary" className="text-xs">
                            {f}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2 border-t border-border pt-4">
                <Link href={`/admin/dashboard/my-posted-spots/${spot.id}/edit`}>
                  <Button size="sm" variant="outline">
                    Edit
                  </Button>
                </Link>
                <Link href={`/admin/dashboard/my-posted-spots/${spot.id}/history`}>
                  <Button size="sm" variant="outline">
                    History
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-destructive text-destructive hover:bg-destructive/10"
                  disabled={isDeleting === spot.id}
                  onClick={() => handleDelete(spot.id)}
                >
                  {isDeleting === spot.id ? 'Deleting...' : 'Delete'}
                </Button>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
