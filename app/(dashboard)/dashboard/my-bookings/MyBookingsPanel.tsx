/* Group captain booking workflow with member invites and approval state management */
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import {
  bookingStatusLabelMap,
  GROUP_BOOKING_STATE_MODEL,
  inviteStatusLabelMap,
  type ApiError,
  type ApiResponse,
  type Booking,
  type BookingMember,
  type Spot,
} from '@/types';

type BookingScenario = 'live' | 'loading' | 'empty' | 'error';

interface MyBookingsPanelProps {
  selectedSpotId?: string;
  scenario?: BookingScenario;
}

interface CreateBookingForm {
  spotId: string;
  bookingType: 'solo' | 'group';
  startTime: string;
  endTime: string;
}

interface SpotOption {
  id: string;
  title: string;
  location: string;
}

const bookingStatusVariantMap: Record<Booking['status'], 'default' | 'secondary' | 'outline'> = {
  pending_approval: 'secondary',
  reserved: 'default',
  in_use: 'default',
  completed: 'outline',
  canceled: 'outline',
  expired: 'outline',
};

const inviteStatusVariantMap: Record<
  BookingMember['inviteStatus'],
  'default' | 'secondary' | 'outline'
> = {
  pending: 'secondary',
  approved: 'default',
  declined: 'outline',
};

function toLocalDateTimeInput(date: Date): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}

function toIsoDateTime(localDateTime: string): string {
  return new Date(localDateTime).toISOString();
}

function parseErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const maybeError = payload as Partial<ApiError>;
    if (typeof maybeError.message === 'string' && maybeError.message.length > 0) {
      return maybeError.message;
    }
  }

  return fallback;
}

function parseFieldErrors(payload: unknown): string[] {
  if (!payload || typeof payload !== 'object') {
    return [];
  }

  const maybeError = payload as Partial<ApiError>;
  if (!maybeError.fieldErrors || typeof maybeError.fieldErrors !== 'object') {
    return [];
  }

  const entries = Object.entries(maybeError.fieldErrors);
  const flattened = entries.flatMap(([field, messages]) => {
    if (!Array.isArray(messages)) {
      return [];
    }

    return messages
      .filter((message): message is string => typeof message === 'string' && message.length > 0)
      .map((message) => `${field}: ${message}`);
  });

  return flattened;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export default function MyBookingsPanel({
  selectedSpotId,
  scenario = 'live',
}: MyBookingsPanelProps): React.ReactElement {
  const { showToast } = useToast();
  const defaultStart = useMemo(() => {
    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setMinutes(0, 0, 0);
    nextHour.setHours(nextHour.getHours() + 1);
    return toLocalDateTimeInput(nextHour);
  }, []);
  const defaultEnd = useMemo(() => {
    const base = new Date(defaultStart);
    base.setHours(base.getHours() + 2);
    return toLocalDateTimeInput(base);
  }, [defaultStart]);

  const [form, setForm] = useState<CreateBookingForm>({
    spotId: '',
    bookingType: 'group',
    startTime: defaultStart,
    endTime: defaultEnd,
  });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [membersByBookingId, setMembersByBookingId] = useState<Record<string, BookingMember[]>>({});
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState<boolean>(scenario === 'loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(
    scenario === 'error' ? 'Could not load bookings at this time.' : null
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [spotOptions, setSpotOptions] = useState<SpotOption[]>([]);
  const [spotsLoading, setSpotsLoading] = useState<boolean>(scenario === 'live');

  const loadBookings = useCallback(async (): Promise<void> => {
    if (scenario !== 'live') {
      if (scenario === 'empty') {
        setBookings([]);
        setMembersByBookingId({});
      }
      if (scenario === 'error') {
        setErrorMessage('Could not load bookings at this time.');
      }
      setIsLoading(scenario === 'loading');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch('/api/bookings', { cache: 'no-store' });
      const payload = (await response.json()) as ApiResponse<Booking[]> | ApiError;

      if (!response.ok) {
        throw new Error(parseErrorMessage(payload, 'Unable to load bookings.'));
      }

      const rows = Array.isArray((payload as ApiResponse<Booking[]>).data)
        ? (payload as ApiResponse<Booking[]>).data
        : [];
      setBookings(rows);

      const groupBookingIds = new Set(
        rows.filter((booking) => booking.bookingType === 'group').map((booking) => booking.id)
      );

      setMembersByBookingId((current) => {
        const next: Record<string, BookingMember[]> = {};

        groupBookingIds.forEach((bookingId) => {
          next[bookingId] = current[bookingId] ?? [];
        });

        return next;
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load bookings.';
      setErrorMessage(message);
      showToast({
        title: 'Could not load bookings',
        description: message,
        variant: 'error',
      });
    } finally {
      setIsLoading(false);
    }
  }, [scenario, showToast]);

  const loadSpotOptions = useCallback(async (): Promise<void> => {
    if (scenario !== 'live') {
      setSpotsLoading(false);
      setSpotOptions([]);
      return;
    }

    setSpotsLoading(true);
    try {
      const response = await fetch('/api/spots', { cache: 'no-store' });
      const payload = (await response.json()) as ApiResponse<Spot[]> | ApiError;

      if (!response.ok) {
        throw new Error(parseErrorMessage(payload, 'Could not load spots for booking.'));
      }

      const options = Array.isArray((payload as ApiResponse<Spot[]>).data)
        ? (payload as ApiResponse<Spot[]>).data.map((spot) => ({
            id: spot.id,
            title: spot.title,
            location: spot.location,
          }))
        : [];

      setSpotOptions(options);

      if (options.length > 0) {
        setForm((current) => ({
          ...current,
          spotId: options.some((option) => option.id === current.spotId)
            ? current.spotId
            : options[0].id,
        }));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load spots for booking.';
      showToast({
        title: 'Could not load spots',
        description: message,
        variant: 'error',
      });
    } finally {
      setSpotsLoading(false);
    }
  }, [scenario, showToast]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadSpotOptions();
  }, [loadSpotOptions]);

  useEffect(() => {
    if (!selectedSpotId) {
      return;
    }

    if (!isUuid(selectedSpotId)) {
      return;
    }

    setForm((current) => ({ ...current, spotId: selectedSpotId }));
  }, [selectedSpotId]);

  async function handleCreateBooking(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();

    if (!form.spotId.trim()) {
      showToast({
        title: 'Spot required',
        description: 'Choose a spot before creating a booking.',
        variant: 'warning',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spotId: form.spotId.trim(),
          bookingType: form.bookingType,
          startTime: toIsoDateTime(form.startTime),
          endTime: toIsoDateTime(form.endTime),
        }),
      });

      const payload = (await response.json()) as ApiResponse<Booking> | ApiError;
      if (!response.ok) {
        const message = parseErrorMessage(payload, 'Booking could not be created.');
        const fieldErrors = parseFieldErrors(payload);
        throw new Error(
          fieldErrors.length > 0 ? `${message} (${fieldErrors.join(' | ')})` : message
        );
      }

      const createdBooking = (payload as ApiResponse<Booking>).data;
      showToast({
        title: 'Booking submitted',
        description:
          createdBooking.bookingType === 'group'
            ? 'Group booking is pending approval. Invite at least one member.'
            : 'Solo booking is reserved.',
        variant: 'success',
      });

      if (createdBooking.bookingType === 'group') {
        setInviteInputs((current) => ({ ...current, [createdBooking.id]: '' }));
      }

      await loadBookings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Booking could not be created.';
      showToast({
        title: 'Failed to create booking',
        description: message,
        variant: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleInviteMembers(bookingId: string): Promise<void> {
    const rawInput = inviteInputs[bookingId] ?? '';
    const memberIds = rawInput
      .split(/[\s,]+/)
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    if (memberIds.length === 0) {
      showToast({
        title: 'Member IDs required',
        description: 'Add at least one member UUID to invite.',
        variant: 'warning',
      });
      return;
    }

    setBusyBookingId(bookingId);
    try {
      const response = await fetch(`/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberIds }),
      });
      const payload = (await response.json()) as ApiResponse<BookingMember[]> | ApiError;

      if (!response.ok) {
        throw new Error(parseErrorMessage(payload, 'Could not invite booking members.'));
      }

      setInviteInputs((current) => ({ ...current, [bookingId]: '' }));
      showToast({
        title: 'Invites sent',
        description: 'Members have been invited. Booking remains pending until one approves.',
        variant: 'success',
      });

      await loadBookings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not invite booking members.';
      showToast({
        title: 'Invite failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setBusyBookingId(null);
    }
  }

  return (
    <div className="mt-8 grid gap-6">
      {selectedSpotId ? (
        <Alert className="border-primary/30 bg-primary/10">
          <AlertTitle>Spot selected</AlertTitle>
          <AlertDescription>
            The booking form is prefilled with spot ID{' '}
            <span className="font-semibold">{selectedSpotId}</span>.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="tracking-tight">Create Booking</CardTitle>
          <CardDescription>
            Group bookings enter {bookingStatusLabelMap.pending_approval} and finalize after one
            member approves.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={(event) => void handleCreateBooking(event)}>
            <div className="grid gap-2">
              <label htmlFor="booking-spot-id" className="text-sm font-medium text-foreground">
                Spot title
              </label>
              <select
                id="booking-spot-id"
                value={form.spotId}
                onChange={(event) =>
                  setForm((current) => ({ ...current, spotId: event.target.value }))
                }
                className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                disabled={spotsLoading}
              >
                {spotsLoading ? (
                  <option value="">Loading spots…</option>
                ) : spotOptions.length === 0 ? (
                  <option value="">No spots available</option>
                ) : (
                  spotOptions.map((spot) => (
                    <option key={spot.id} value={spot.id}>
                      {spot.title} — {spot.location}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="grid gap-2">
              <span className="text-sm font-medium text-foreground">Booking type</span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={form.bookingType === 'group' ? 'default' : 'outline'}
                  onClick={() => setForm((current) => ({ ...current, bookingType: 'group' }))}
                >
                  Group
                </Button>
                <Button
                  type="button"
                  variant={form.bookingType === 'solo' ? 'default' : 'outline'}
                  onClick={() => setForm((current) => ({ ...current, bookingType: 'solo' }))}
                >
                  Solo
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <label htmlFor="booking-start-time" className="text-sm font-medium text-foreground">
                  Start time
                </label>
                <input
                  id="booking-start-time"
                  type="datetime-local"
                  value={form.startTime}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      startTime: event.target.value,
                    }))
                  }
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                />
              </div>
              <div className="grid gap-2">
                <label htmlFor="booking-end-time" className="text-sm font-medium text-foreground">
                  End time
                </label>
                <input
                  id="booking-end-time"
                  type="datetime-local"
                  value={form.endTime}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      endTime: event.target.value,
                    }))
                  }
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                />
              </div>
            </div>

            <div className="flex justify-start">
              <Button type="submit" disabled={isSubmitting || spotsLoading || !form.spotId}>
                {isSubmitting ? 'Submitting…' : spotsLoading ? 'Loading spots…' : 'Submit Booking'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="tracking-tight">My Bookings</CardTitle>
          <CardDescription>
            Track invited, approved, pending, and finalized states for your group bookings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <p className="text-sm text-muted-foreground">Loading bookings...</p> : null}

          {!isLoading && errorMessage ? (
            <Alert className="border-destructive/40 bg-destructive/10">
              <AlertTitle>Could not load bookings</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {!isLoading && !errorMessage && bookings.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No bookings yet. Submit a booking above to start the group captain workflow.
            </p>
          ) : null}

          {!isLoading && !errorMessage && bookings.length > 0 ? (
            <ul className="grid gap-4">
              {bookings.map((booking) => {
                const members = membersByBookingId[booking.id] ?? [];
                const pendingMembers = members.filter(
                  (member) => member.inviteStatus === GROUP_BOOKING_STATE_MODEL.invited
                ).length;
                const approvedMembers = members.filter(
                  (member) => member.inviteStatus === GROUP_BOOKING_STATE_MODEL.approved
                ).length;

                return (
                  <li key={booking.id} className="rounded-lg border border-border bg-muted/15 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={bookingStatusVariantMap[booking.status]}>
                        {bookingStatusLabelMap[booking.status]}
                      </Badge>
                      <Badge variant="outline">
                        {booking.bookingType === 'group' ? 'Group' : 'Solo'}
                      </Badge>
                    </div>

                    <p className="mt-3 text-sm text-foreground">Booking ID: {booking.id}</p>
                    <p className="mt-1 text-sm text-muted-foreground">Spot: {booking.spotId}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {new Date(booking.startTime).toLocaleString()} to{' '}
                      {new Date(booking.endTime).toLocaleString()}
                    </p>

                    {booking.bookingType === 'group' ? (
                      <div className="mt-4 grid gap-3">
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary">Invited pending: {pendingMembers}</Badge>
                          <Badge variant="default">Approved: {approvedMembers}</Badge>
                        </div>

                        {members.length > 0 ? (
                          <ul className="grid gap-2">
                            {members.map((member) => (
                              <li
                                key={`${member.bookingId}-${member.memberId}`}
                                className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                              >
                                <span className="truncate text-sm text-foreground">
                                  {member.memberId}
                                </span>
                                <Badge variant={inviteStatusVariantMap[member.inviteStatus]}>
                                  {inviteStatusLabelMap[member.inviteStatus]}
                                </Badge>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No members invited yet. Invite at least one member to satisfy group
                            rules.
                          </p>
                        )}

                        {booking.status === GROUP_BOOKING_STATE_MODEL.pending ? (
                          <div className="grid gap-2">
                            <label
                              htmlFor={`invite-${booking.id}`}
                              className="text-sm font-medium text-foreground"
                            >
                              Invite member UUIDs (comma or space separated)
                            </label>
                            <textarea
                              id={`invite-${booking.id}`}
                              rows={3}
                              value={inviteInputs[booking.id] ?? ''}
                              onChange={(event) =>
                                setInviteInputs((current) => ({
                                  ...current,
                                  [booking.id]: event.target.value,
                                }))
                              }
                              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                              placeholder="22222222-2222-4222-8222-222222222222, 33333333-3333-4333-8333-333333333333"
                            />
                            <div>
                              <Button
                                type="button"
                                onClick={() => void handleInviteMembers(booking.id)}
                                disabled={busyBookingId === booking.id}
                              >
                                {busyBookingId === booking.id ? 'Inviting...' : 'Invite Members'}
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
