'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactElement,
} from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOptimisticList } from '@/hooks/useOptimisticList';
import { useToast } from '@/components/ui/toast';
import { toIsoTimestampInTimeZone } from '@/lib/utils/operating-hours';
import type { ApiError, ApiResponse, Booking, BookingStatus, BookingType } from '@/types';

const activeBookingStatuses: BookingStatus[] = ['reserved', 'pending_approval', 'in_use'];

const statusLabelMap: Record<BookingStatus, string> = {
  pending_approval: 'Pending Approval',
  reserved: 'Reserved',
  in_use: 'In Use',
  completed: 'Completed',
  canceled: 'Canceled',
  expired: 'Expired',
};

type LoadState = 'loading' | 'success' | 'error';

type ViewScenario = 'live' | 'loading' | 'error' | 'empty' | 'success';

interface FormState {
  date: string;
  startTime: string;
  endTime: string;
  bookingType: BookingType;
}

interface FormErrors {
  date?: string;
  startTime?: string;
  endTime?: string;
  bookingType?: string;
  general?: string;
}

export interface MyBookingsClientProps {
  selectedSpotId?: string;
  scenario?: ViewScenario;
  scenarioBookings?: Booking[];
  scenarioErrorMessage?: string;
}

function getApiErrorMessage(payload: unknown): string {
  if (!payload || typeof payload !== 'object') {
    return 'Unable to complete your request right now.';
  }

  const apiError = payload as Partial<ApiError>;
  if (typeof apiError.message === 'string' && apiError.message.length > 0) {
    return apiError.message;
  }

  if (typeof apiError.error === 'string' && apiError.error.length > 0) {
    return apiError.error;
  }

  return 'Unable to complete your request right now.';
}

function formatBookingWindow(startTime: string, endTime: string): string {
  const formatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return `${formatter.format(new Date(startTime))} - ${formatter.format(new Date(endTime))}`;
}

export default function MyBookingsClient({
  selectedSpotId,
  scenario = 'live',
  scenarioBookings = [],
  scenarioErrorMessage,
}: MyBookingsClientProps): ReactElement {
  const { showToast } = useToast();

  const isLive = scenario === 'live';

  const [loadState, setLoadState] = useState<LoadState>(isLive ? 'loading' : 'success');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formState, setFormState] = useState<FormState>({
    date: '',
    startTime: '',
    endTime: '',
    bookingType: 'solo',
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});

  const loadBookings = useCallback(async (): Promise<void> => {
    if (!isLive) {
      return;
    }

    setLoadState('loading');
    setErrorMessage('');

    try {
      const response = await fetch('/api/bookings', {
        method: 'GET',
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as
        | ApiResponse<Booking[]>
        | ApiError
        | null;

      if (!response.ok) {
        setLoadState('error');
        setErrorMessage(getApiErrorMessage(payload));
        return;
      }

      const data = (payload as ApiResponse<Booking[]> | null)?.data;
      setBookings(Array.isArray(data) ? data : []);
      setLoadState('success');
    } catch {
      setLoadState('error');
      setErrorMessage('Unable to load bookings right now.');
    }
  }, [isLive]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const viewLoadState: LoadState = isLive
    ? loadState
    : scenario === 'loading'
      ? 'loading'
      : scenario === 'error'
        ? 'error'
        : 'success';

  const viewError = isLive
    ? errorMessage
    : (scenarioErrorMessage ?? 'Unable to load bookings right now.');

  const sourceBookings = useMemo(() => {
    if (isLive) {
      return bookings;
    }

    if (scenario === 'empty') {
      return [];
    }

    return scenarioBookings;
  }, [bookings, isLive, scenario, scenarioBookings]);

  const { items: optimisticBookings, addItem: addOptimisticBooking } = useOptimisticList(
    sourceBookings,
    (booking) => booking.id
  );

  const activeBookings = useMemo(
    () => optimisticBookings.filter((booking) => activeBookingStatuses.includes(booking.status)),
    [optimisticBookings]
  );

  const validateForm = useCallback(
    (state: FormState): FormErrors => {
      const errors: FormErrors = {};

      if (!selectedSpotId) {
        errors.general = 'A valid spot is required to create a booking.';
        return errors;
      }

      if (!state.date) {
        errors.date = 'Date is required';
      }

      if (!state.startTime) {
        errors.startTime = 'Start time is required';
      }

      if (!state.endTime) {
        errors.endTime = 'End time is required';
      }

      if (state.date && state.startTime && state.endTime) {
        const start = new Date(`${state.date}T${state.startTime}:00`);
        const end = new Date(`${state.date}T${state.endTime}:00`);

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

      return errors;
    },
    [selectedSpotId]
  );

  const handleFieldChange = useCallback((field: keyof FormState, value: string) => {
    setFormState((previous) => ({
      ...previous,
      [field]: value,
    }));

    setFormErrors((previous) => ({
      ...previous,
      [field]: undefined,
      general: undefined,
    }));
  }, []);

  const handleSubmit = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();

      const validationErrors = validateForm(formState);
      if (Object.keys(validationErrors).length > 0) {
        setFormErrors(validationErrors);
        return;
      }

      if (!selectedSpotId) {
        setFormErrors({ general: 'Select a study spot before booking.' });
        return;
      }

      setIsSubmitting(true);

      try {
        const startTime = toIsoTimestampInTimeZone(formState.date, formState.startTime);
        const endTime = toIsoTimestampInTimeZone(formState.date, formState.endTime);

        if (!startTime || !endTime) {
          const message =
            'Booking time is invalid for campus timezone. Please choose a different date or time.';
          setFormErrors({ general: message });
          showToast({
            variant: 'error',
            title: 'Booking failed',
            description: message,
          });
          return;
        }

        const response = await fetch('/api/bookings', {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            spotId: selectedSpotId,
            bookingType: formState.bookingType,
            startTime,
            endTime,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | ApiResponse<Booking>
          | ApiError
          | null;

        if (!response.ok) {
          const message = getApiErrorMessage(payload);
          setFormErrors({ general: message });
          showToast({
            variant: 'error',
            title: 'Booking failed',
            description: message,
          });
          return;
        }

        const createdBooking = payload && 'data' in payload && payload.data ? payload.data : null;
        const requiresApproval =
          createdBooking?.status === 'pending_approval' || createdBooking?.bookingType === 'group';

        if (createdBooking) {
          addOptimisticBooking(createdBooking);
        }

        showToast({
          variant: 'success',
          title: requiresApproval ? 'Approval required' : 'Booking confirmed',
          description: requiresApproval
            ? 'Your group booking is pending approval and is not confirmed yet.'
            : 'Your reservation has been added to My Bookings.',
        });

        setFormState((previous) => ({
          ...previous,
          startTime: '',
          endTime: '',
        }));

        await loadBookings();
      } catch {
        const message = 'Unable to create booking right now.';
        setFormErrors({ general: message });
        showToast({
          variant: 'error',
          title: 'Booking failed',
          description: message,
        });
      } finally {
        setIsSubmitting(false);
      }
    },
    [addOptimisticBooking, formState, loadBookings, selectedSpotId, showToast, validateForm]
  );

  return (
    <div className="space-y-6">
      {selectedSpotId ? (
        <Card>
          <CardHeader>
            <CardTitle>Reserve Your Spot</CardTitle>
            <CardDescription>Choose your booking date, time, and reservation type.</CardDescription>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleSubmit} noValidate>
              <div className="space-y-2">
                <label htmlFor="booking-date" className="text-sm font-semibold text-foreground">
                  Date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={formState.date}
                  onChange={(event) => handleFieldChange('date', event.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  aria-invalid={Boolean(formErrors.date)}
                  required
                />
                {formErrors.date ? (
                  <p className="text-sm text-destructive">{formErrors.date}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="booking-start-time"
                    className="text-sm font-semibold text-foreground"
                  >
                    Start time
                  </label>
                  <input
                    id="booking-start-time"
                    type="time"
                    value={formState.startTime}
                    onChange={(event) => handleFieldChange('startTime', event.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    aria-invalid={Boolean(formErrors.startTime)}
                    required
                  />
                  {formErrors.startTime ? (
                    <p className="text-sm text-destructive">{formErrors.startTime}</p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="booking-end-time"
                    className="text-sm font-semibold text-foreground"
                  >
                    End time
                  </label>
                  <input
                    id="booking-end-time"
                    type="time"
                    value={formState.endTime}
                    onChange={(event) => handleFieldChange('endTime', event.target.value)}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    aria-invalid={Boolean(formErrors.endTime)}
                    required
                  />
                  {formErrors.endTime ? (
                    <p className="text-sm text-destructive">{formErrors.endTime}</p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="booking-type" className="text-sm font-semibold text-foreground">
                  Booking type
                </label>
                <select
                  id="booking-type"
                  value={formState.bookingType}
                  onChange={(event) =>
                    handleFieldChange('bookingType', event.target.value as BookingType)
                  }
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="solo">Solo</option>
                  <option value="group">Group</option>
                </select>
                {formErrors.bookingType ? (
                  <p className="text-sm text-destructive">{formErrors.bookingType}</p>
                ) : null}
              </div>

              {formErrors.general ? (
                <Alert>
                  <AlertTitle>Unable to create booking</AlertTitle>
                  <AlertDescription>{formErrors.general}</AlertDescription>
                </Alert>
              ) : null}

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Saving reservation...' : 'Confirm Booking'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Active Bookings</CardTitle>
          <CardDescription>
            View reserved sessions, pending approvals, and currently active bookings.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {viewLoadState === 'loading' ? (
            <div className="space-y-3" aria-label="Loading bookings">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : null}

          {viewLoadState === 'error' ? (
            <Alert>
              <AlertTitle>Unable to load bookings</AlertTitle>
              <AlertDescription>{viewError}</AlertDescription>
              <Button
                className="mt-4"
                type="button"
                variant="secondary"
                onClick={() => void loadBookings()}
              >
                Try Again
              </Button>
            </Alert>
          ) : null}

          {viewLoadState === 'success' && activeBookings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              You do not have any active bookings yet. Browse spots to reserve a study session.
            </p>
          ) : null}

          {viewLoadState === 'success' && activeBookings.length > 0 ? (
            <ul className="space-y-3" aria-label="Active bookings">
              {activeBookings.map((booking) => (
                <li key={booking.id} className="rounded-lg border border-border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-foreground">Spot {booking.spotId}</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatBookingWindow(booking.startTime, booking.endTime)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Type: {booking.bookingType === 'solo' ? 'Solo' : 'Group'}
                      </p>
                    </div>
                    <Badge variant={booking.status === 'reserved' ? 'default' : 'secondary'}>
                      {statusLabelMap[booking.status]}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
