'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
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

export default function MyPostedSpotsList() {
  const { showToast } = useToast();
  const [spotSummaries, setSpotSummaries] = useState<SpotMineSummaryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  useEffect(() => {
    const fetchSpots = async () => {
      try {
        const response = await fetch('/api/spots/mine/summary');
        if (!response.ok) {
          throw new Error('Failed to fetch spots');
        }
        const payload = (await response.json()) as ApiResponse<SpotMineSummaryItem[]>;
        setSpotSummaries(payload.data ?? []);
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
  }, [showToast]);

  const handleDelete = async (spotId: string) => {
    if (!window.confirm('Are you sure? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(spotId);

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
      showToast({
        variant: 'error',
        title: 'Error',
        description: 'Failed to delete spot',
      });
    } finally {
      setIsDeleting(null);
    }
  };

  if (isLoading) {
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

  if (error) {
    return (
      <Card className="border-destructive bg-destructive/10">
        <CardContent className="pt-6 text-destructive">{error}</CardContent>
      </Card>
    );
  }

  if (spotSummaries.length === 0) {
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
      {spotSummaries.map((summary) => {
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
