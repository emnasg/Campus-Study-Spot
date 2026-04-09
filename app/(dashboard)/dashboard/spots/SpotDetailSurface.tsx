'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ReactElement } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import {
  formatOperatingWindowForDisplay,
  formatTimeForDisplay,
  isWithinOperatingHoursNow,
  toIsoTimestampInTimeZone,
} from '@/lib/utils/operating-hours';
import SpotMediaGallery from '@/app/(dashboard)/dashboard/spots/SpotMediaGallery';
import type {
  ApiError,
  ApiResponse,
  Booking,
  BookingType,
  Spot,
  SpotStatus,
  SpotType,
} from '@/types';

type LoadState = 'loading' | 'success' | 'error' | 'not-found';
export type SpotDetailSurfaceScenario = 'live' | 'loading' | 'success' | 'error' | 'not-found';
type BookingDialogStep = 'booking-details' | 'group-invites';

interface BookingFormState {
  date: string;
  startTime: string;
  endTime: string;
  bookingType: BookingType;
}

interface BookingFormErrors {
  date?: string;
  startTime?: string;
  endTime?: string;
  bookingType?: string;
  general?: string;
}

const initialBookingFormState: BookingFormState = {
  date: '',
  startTime: '',
  endTime: '',
  bookingType: 'solo',
};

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

function getDurationHours(form: BookingFormState): number | null {
  if (!form.date || !form.startTime || !form.endTime) {
    return null;
  }

  const start = new Date(`${form.date}T${form.startTime}:00`);
  const end = new Date(`${form.date}T${form.endTime}:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null;
  }

  return (end.getTime() - start.getTime()) / (1000 * 60 * 60);
}

function validateBookingForm(form: BookingFormState, maxBookingHours: number): BookingFormErrors {
  const errors: BookingFormErrors = {};

  if (!form.date) {
    errors.date = 'Date is required';
  }

  if (!form.startTime) {
    errors.startTime = 'Start time is required';
  }

  if (!form.endTime) {
    errors.endTime = 'End time is required';
  }

  if (form.date && form.startTime && form.endTime) {
    const start = new Date(`${form.date}T${form.startTime}:00`);
    const end = new Date(`${form.date}T${form.endTime}:00`);

    if (Number.isNaN(start.getTime())) {
      errors.startTime = 'Start time is invalid';
    }

    if (Number.isNaN(end.getTime())) {
      errors.endTime = 'End time is invalid';
    }

    if (!errors.startTime && !errors.endTime && !(end.getTime() > start.getTime())) {
      errors.endTime = 'End time must be after start time';
    }
  }

  const durationHours = getDurationHours(form);
  if (durationHours !== null && durationHours > maxBookingHours) {
    errors.endTime = `Initial booking cannot exceed ${maxBookingHours} hour(s) for this spot`;
  }

  return errors;
}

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
  /**
   * Optional plan override for deterministic non-live rendering in tests and stories.
   */
  viewerPlan?: 'free' | 'premium' | null;
}

export default function SpotDetailSurface({
  spotId,
  scenario = 'live',
  spot: scenarioSpot,
  errorMessage: scenarioErrorMessage,
  onRetry,
  viewerPlan,
}: SpotDetailSurfaceProps): ReactElement {
  const router = useRouter();
  const { showToast } = useToast();
  const [spot, setSpot] = useState<Spot | null>(
    scenario === 'success' ? (scenarioSpot ?? null) : null
  );
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [requestKey, setRequestKey] = useState(0);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [bookingDialogStep, setBookingDialogStep] = useState<BookingDialogStep>('booking-details');
  const [bookingFormState, setBookingFormState] =
    useState<BookingFormState>(initialBookingFormState);
  const [bookingFormErrors, setBookingFormErrors] = useState<BookingFormErrors>({});
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [viewerPlanState, setViewerPlanState] = useState<'free' | 'premium' | null>(
    viewerPlan ?? null
  );
  const [planLoading, setPlanLoading] = useState(scenario === 'live' && viewerPlan === undefined);
  const [createdGroupBookingId, setCreatedGroupBookingId] = useState<string | null>(null);
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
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

  useEffect(() => {
    if (!isLive || viewerPlan !== undefined) {
      return;
    }

    let isMounted = true;

    const loadViewerPlan = async (): Promise<void> => {
      setPlanLoading(true);
      try {
        const response = await fetch('/api/subscriptions', { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as
          | ApiResponse<{ plan: 'free' | 'premium' } | null>
          | ApiError
          | null;

        if (!isMounted) {
          return;
        }

        if (!response.ok) {
          setViewerPlanState(null);
          return;
        }

        const plan = payload && 'data' in payload ? payload.data?.plan : null;
        setViewerPlanState(plan === 'premium' ? 'premium' : 'free');
      } catch {
        if (isMounted) {
          setViewerPlanState(null);
        }
      } finally {
        if (isMounted) {
          setPlanLoading(false);
        }
      }
    };

    void loadViewerPlan();

    return () => {
      isMounted = false;
    };
  }, [isLive, viewerPlan]);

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

  const isOutsideOperatingHours =
    viewSpot.status === 'available' &&
    !isWithinOperatingHoursNow(viewSpot.openFrom, viewSpot.openUntil);
  const canBook = viewSpot.status === 'available' && !isOutsideOperatingHours;
  const opensAtLabel = formatTimeForDisplay(viewSpot.openFrom);
  const operatingWindowLabel = formatOperatingWindowForDisplay(
    viewSpot.openFrom,
    viewSpot.openUntil
  );
  const isPremiumSpot = viewSpot.spotType === 'premium';
  const bookingTypeOptions: BookingType[] =
    viewSpot.allowedBookingMode === 'both'
      ? ['solo', 'group']
      : [viewSpot.allowedBookingMode as BookingType];
  const selectedBookingType = bookingTypeOptions.includes(bookingFormState.bookingType)
    ? bookingFormState.bookingType
    : bookingTypeOptions[0];
  const isFreeUserOnPremiumSpot = isPremiumSpot && viewerPlanState === 'free';
  const shouldBlockBookingForPlan = isFreeUserOnPremiumSpot;
  const returnToSpotPath = `/dashboard/spots/${encodeURIComponent(viewSpot.id)}`;
  const pricingHref = `/pricing?reason=premium-required&returnTo=${encodeURIComponent(returnToSpotPath)}`;

  const closeBookingDialog = (): void => {
    if (bookingSubmitting || inviteSubmitting) {
      return;
    }

    setBookingDialogOpen(false);
    setBookingDialogStep('booking-details');
    setBookingFormState(initialBookingFormState);
    setBookingFormErrors({});
    setCreatedGroupBookingId(null);
    setInviteInput('');
    setInviteError(null);
  };

  const openBookingDialog = (): void => {
    setBookingDialogStep('booking-details');
    setBookingFormErrors({});
    setInviteError(null);
    setCreatedGroupBookingId(null);
    setInviteInput('');
    setBookingFormState((current) => ({
      ...current,
      bookingType: bookingTypeOptions[0],
    }));
    setBookingDialogOpen(true);
  };

  const handleBookingFieldChange = (field: keyof BookingFormState, value: string): void => {
    setBookingFormState((current) => ({
      ...current,
      [field]: value,
    }));
    setBookingFormErrors((current) => ({
      ...current,
      [field]: undefined,
      general: undefined,
    }));
  };

  const handleCreateBooking = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    const validationErrors = validateBookingForm(bookingFormState, viewSpot.maxBookingHours);
    if (Object.keys(validationErrors).length > 0) {
      setBookingFormErrors(validationErrors);
      return;
    }

    if (shouldBlockBookingForPlan) {
      setBookingFormErrors({
        general: 'Premium spots require a Premium plan. Upgrade to continue this booking.',
      });
      return;
    }

    setBookingSubmitting(true);

    try {
      const startTimeIso = toIsoTimestampInTimeZone(
        bookingFormState.date,
        bookingFormState.startTime
      );
      const endTimeIso = toIsoTimestampInTimeZone(bookingFormState.date, bookingFormState.endTime);

      if (!startTimeIso || !endTimeIso) {
        const message =
          'Booking time is invalid for campus timezone. Please choose a different date or time.';
        setBookingFormErrors({ general: message });
        showToast({
          title: 'Booking failed',
          description: message,
          variant: 'error',
        });
        return;
      }

      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          spotId: viewSpot.id,
          bookingType: selectedBookingType,
          startTime: startTimeIso,
          endTime: endTimeIso,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | ApiResponse<Booking>
        | ApiError
        | null;

      if (!response.ok) {
        const message = getApiErrorMessage(payload) ?? 'Unable to create booking right now.';
        setBookingFormErrors({ general: message });
        showToast({
          title: 'Booking failed',
          description: message,
          variant: 'error',
        });
        return;
      }

      const createdBooking = payload && 'data' in payload ? payload.data : null;
      const isGroupPending =
        selectedBookingType === 'group' || createdBooking?.status === 'pending_approval';

      if (isGroupPending && createdBooking) {
        setCreatedGroupBookingId(createdBooking.id);
        setBookingDialogStep('group-invites');
        return;
      }

      showToast({
        title: 'Booking confirmed',
        description: 'Your booking is confirmed. Redirecting to My Bookings.',
        variant: 'success',
      });
      closeBookingDialog();
      router.push('/dashboard/my-bookings');
    } catch {
      const message = 'Unable to create booking right now.';
      setBookingFormErrors({ general: message });
      showToast({
        title: 'Booking failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setBookingSubmitting(false);
    }
  };

  const handleInviteMembers = async (): Promise<void> => {
    if (!createdGroupBookingId) {
      return;
    }

    const memberIds = inviteInput
      .split(/[\s,]+/)
      .map((value) => value.trim())
      .filter(Boolean);

    if (memberIds.length === 0) {
      setInviteError('Add at least one member UUID to continue group booking setup.');
      return;
    }

    setInviteSubmitting(true);
    setInviteError(null);

    try {
      const response = await fetch(`/api/bookings/${createdGroupBookingId}/members`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ memberIds }),
      });

      const payload = (await response.json().catch(() => null)) as ApiResponse<unknown> | ApiError;

      if (!response.ok) {
        const message = getApiErrorMessage(payload) ?? 'Could not invite members right now.';
        setInviteError(message);
        return;
      }

      showToast({
        title: 'Group booking submitted',
        description: 'Invites were sent. Redirecting to My Bookings for approval tracking.',
        variant: 'success',
      });
      closeBookingDialog();
      router.push('/dashboard/my-bookings');
    } catch {
      setInviteError('Could not invite members right now. Please try again.');
    } finally {
      setInviteSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-4xl">
          {viewSpot.title}
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">{viewSpot.location}</p>
      </div>

      <SpotMediaGallery media={viewSpot.media} spotTitle={viewSpot.title} />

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
              Booking Mode
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground capitalize">
              {viewSpot.allowedBookingMode === 'both'
                ? 'Solo and Group'
                : viewSpot.allowedBookingMode}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Initial Duration
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">
              Default {viewSpot.defaultBookingHours}h, max {viewSpot.maxBookingHours}h
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Operating Hours
            </p>
            <p className="mt-2 text-lg font-semibold text-foreground">{operatingWindowLabel}</p>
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
          <Button onClick={openBookingDialog}>Book This Spot</Button>
        ) : isOutsideOperatingHours ? (
          <Button disabled>{`Opens ${opensAtLabel}`}</Button>
        ) : (
          <Button disabled>Unavailable Right Now</Button>
        )}
        <Link href="/dashboard">
          <Button variant="secondary">Back to Dashboard</Button>
        </Link>
      </div>

      {isOutsideOperatingHours ? (
        <p className="text-sm text-muted-foreground">Opens {opensAtLabel}.</p>
      ) : null}

      <Dialog open={bookingDialogOpen} onOpenChange={(open) => !open && closeBookingDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bookingDialogStep === 'booking-details' ? 'Book This Spot' : 'Invite Group Members'}
            </DialogTitle>
            <DialogDescription>
              {bookingDialogStep === 'booking-details'
                ? 'Choose your date, time, and booking type to reserve this study spot.'
                : 'Add at least one member UUID to complete group booking setup.'}
            </DialogDescription>
          </DialogHeader>

          {bookingDialogStep === 'booking-details' ? (
            <form
              className="space-y-4"
              onSubmit={(event) => void handleCreateBooking(event)}
              noValidate
            >
              <div className="space-y-2">
                <label
                  htmlFor="spot-booking-date"
                  className="text-sm font-semibold text-foreground"
                >
                  Date
                </label>
                <input
                  id="spot-booking-date"
                  type="date"
                  value={bookingFormState.date}
                  onChange={(event) => handleBookingFieldChange('date', event.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  aria-invalid={Boolean(bookingFormErrors.date)}
                />
                {bookingFormErrors.date ? (
                  <p className="text-sm text-destructive">{bookingFormErrors.date}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="spot-booking-start-time"
                    className="text-sm font-semibold text-foreground"
                  >
                    Start time
                  </label>
                  <input
                    id="spot-booking-start-time"
                    type="time"
                    value={bookingFormState.startTime}
                    onChange={(event) => handleBookingFieldChange('startTime', event.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    aria-invalid={Boolean(bookingFormErrors.startTime)}
                  />
                  {bookingFormErrors.startTime ? (
                    <p className="text-sm text-destructive">{bookingFormErrors.startTime}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="spot-booking-end-time"
                    className="text-sm font-semibold text-foreground"
                  >
                    End time
                  </label>
                  <input
                    id="spot-booking-end-time"
                    type="time"
                    value={bookingFormState.endTime}
                    onChange={(event) => handleBookingFieldChange('endTime', event.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    aria-invalid={Boolean(bookingFormErrors.endTime)}
                  />
                  {bookingFormErrors.endTime ? (
                    <p className="text-sm text-destructive">{bookingFormErrors.endTime}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="spot-booking-type"
                  className="text-sm font-semibold text-foreground"
                >
                  Booking type
                </label>
                <select
                  id="spot-booking-type"
                  value={selectedBookingType}
                  onChange={(event) =>
                    handleBookingFieldChange('bookingType', event.target.value as BookingType)
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {bookingTypeOptions.includes('solo') ? <option value="solo">Solo</option> : null}
                  {bookingTypeOptions.includes('group') ? (
                    <option value="group">Group</option>
                  ) : null}
                </select>
                <p className="text-xs text-muted-foreground">
                  Default initial duration is {viewSpot.defaultBookingHours} hour(s). Maximum is{' '}
                  {viewSpot.maxBookingHours} hour(s).
                </p>
              </div>

              {planLoading && isPremiumSpot ? (
                <Alert>
                  <AlertTitle>Checking your plan</AlertTitle>
                  <AlertDescription>
                    We are verifying Premium access before confirming this booking.
                  </AlertDescription>
                </Alert>
              ) : null}

              {shouldBlockBookingForPlan ? (
                <Alert>
                  <AlertTitle>Premium plan required</AlertTitle>
                  <AlertDescription>
                    Premium spots need an active Premium plan. Upgrade to continue this booking.
                  </AlertDescription>
                  <div className="mt-3">
                    <Link href={pricingHref}>
                      <Button type="button" variant="secondary">
                        Upgrade to Premium
                      </Button>
                    </Link>
                  </div>
                </Alert>
              ) : null}

              {bookingFormErrors.general ? (
                <Alert>
                  <AlertTitle>Unable to create booking</AlertTitle>
                  <AlertDescription>{bookingFormErrors.general}</AlertDescription>
                </Alert>
              ) : null}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeBookingDialog}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={bookingSubmitting || planLoading || shouldBlockBookingForPlan}
                >
                  {bookingSubmitting ? 'Saving reservation...' : 'Confirm Booking'}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-4">
              <Alert>
                <AlertTitle>Booking pending approval</AlertTitle>
                <AlertDescription>
                  Add at least one member now so the invited member can approve and finalize your
                  group booking.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <label htmlFor="group-member-ids" className="text-sm font-semibold text-foreground">
                  Member UUIDs (comma or space separated)
                </label>
                <textarea
                  id="group-member-ids"
                  value={inviteInput}
                  onChange={(event) => {
                    setInviteInput(event.target.value);
                    setInviteError(null);
                  }}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  placeholder="11111111-1111-1111-1111-111111111111"
                />
                <p className="text-xs text-muted-foreground">
                  Group minimum is captain plus one approved invited member.
                </p>
              </div>

              {inviteError ? (
                <Alert>
                  <AlertTitle>Unable to send invites</AlertTitle>
                  <AlertDescription>{inviteError}</AlertDescription>
                </Alert>
              ) : null}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={closeBookingDialog}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={() => void handleInviteMembers()}
                  disabled={inviteSubmitting}
                >
                  {inviteSubmitting ? 'Sending invites...' : 'Send Invites and Continue'}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
