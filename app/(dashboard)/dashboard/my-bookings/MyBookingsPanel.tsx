/* Group captain booking workflow with member invites and approval state management */
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { AvatarGroup, type AvatarGroupItem } from '@/components/ui/avatar-group';
import { useAuth } from '@/components/layout/AuthProvider';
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
import {
  formatBookingDuration,
  formatBookingStartTime,
  getBookingPresentationState,
} from '@/lib/utils/booking-status';

type BookingScenario = 'live' | 'loading' | 'empty' | 'error';
type BookingTab = 'active' | 'history';

interface MyBookingsPanelProps {
  scenario?: BookingScenario;
}

interface SpotOption {
  id: string;
  title: string;
  location: string;
  spotType: Spot['spotType'];
  extensionAllowed: boolean;
  extensionTicketCost: number;
}

const visibleBookingStatuses: Booking['status'][] = ['reserved', 'pending_approval', 'in_use'];
const historyBookingStatuses: Booking['status'][] = ['completed', 'canceled', 'expired'];

interface BookingRowViewModel {
  booking: Booking;
  effectiveStatus: Booking['status'];
  startLabel: string;
  durationLabel: string;
  spotLabel: string;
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

function parseErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const maybeError = payload as Partial<ApiError>;
    if (typeof maybeError.message === 'string' && maybeError.message.length > 0) {
      return maybeError.message;
    }
  }

  return fallback;
}

function BookingTableSkeleton(): React.ReactElement {
  return (
    <div className="space-y-4" aria-label="Loading bookings">
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 3 }).map((_, index) => (
          <article
            key={`booking-skeleton-mobile-${index}`}
            className="rounded-lg border border-border p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
            <div className="mt-3 grid gap-2">
              <Skeleton className="h-3 w-44" />
              <Skeleton className="h-3 w-36" />
              <Skeleton className="h-3 w-48" />
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className="pb-3">
                <Skeleton className="h-4 w-20" />
              </th>
              <th className="pb-3">
                <Skeleton className="h-4 w-20" />
              </th>
              <th className="pb-3">
                <Skeleton className="h-4 w-24" />
              </th>
              <th className="pb-3">
                <Skeleton className="h-4 w-24" />
              </th>
              <th className="pb-3">
                <Skeleton className="h-4 w-16" />
              </th>
              <th className="pb-3">
                <Skeleton className="h-4 w-16" />
              </th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 3 }).map((_, index) => (
              <tr key={`booking-skeleton-desktop-${index}`} className="border-b border-border">
                <td className="py-3">
                  <Skeleton className="h-4 w-40" />
                </td>
                <td className="py-3">
                  <Skeleton className="h-4 w-24" />
                </td>
                <td className="py-3">
                  <Skeleton className="h-4 w-32" />
                </td>
                <td className="py-3">
                  <Skeleton className="h-8 w-24 rounded-full" />
                </td>
                <td className="py-3">
                  <Skeleton className="h-5 w-20 rounded-full" />
                </td>
                <td className="py-3">
                  <Skeleton className="h-8 w-28" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function getRemainingTimeLabel(endTimeIso: string, nowMs: number): string {
  const remainingMs = Math.max(0, new Date(endTimeIso).getTime() - nowMs);
  const totalMinutes = Math.floor(remainingMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours}:${String(minutes).padStart(2, '0')} hrs left`;
}

export default function MyBookingsPanel({
  scenario = 'live',
}: MyBookingsPanelProps): React.ReactElement {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [membersByBookingId, setMembersByBookingId] = useState<Record<string, BookingMember[]>>({});
  const [inviteInputs, setInviteInputs] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState<boolean>(scenario === 'loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(
    scenario === 'error' ? 'Could not load bookings at this time.' : null
  );
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [spotOptions, setSpotOptions] = useState<SpotOption[]>([]);
  const [extensionBookingId, setExtensionBookingId] = useState<string | null>(null);
  const [extensionHours, setExtensionHours] = useState<number>(1);
  const [isExtending, setIsExtending] = useState<boolean>(false);
  const [extensionError, setExtensionError] = useState<string | null>(null);
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null);
  const [isCanceling, setIsCanceling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<BookingTab>('active');
  const currentUserAvatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' ? user.user_metadata.avatar_url : undefined;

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
      setSpotOptions([]);
      return;
    }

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
            spotType: spot.spotType,
            extensionAllowed: spot.extensionAllowed,
            extensionTicketCost: spot.extensionTicketCost,
          }))
        : [];

      setSpotOptions(options);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load spots for booking.';
      showToast({
        title: 'Could not load spots',
        description: message,
        variant: 'error',
      });
    }
  }, [scenario, showToast]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    void loadSpotOptions();
  }, [loadSpotOptions]);

  const spotById = useMemo(() => {
    const mapping = new Map<string, SpotOption>();
    spotOptions.forEach((spot) => {
      mapping.set(spot.id, spot);
    });
    return mapping;
  }, [spotOptions]);

  const bookingRows = useMemo<BookingRowViewModel[]>(() => {
    return bookings.map((booking) => {
      const presentation = getBookingPresentationState(booking, nowMs);
      const spot = spotById.get(booking.spotId);

      return {
        booking,
        effectiveStatus: presentation.effectiveStatus,
        startLabel: formatBookingStartTime(booking.startTime),
        durationLabel: formatBookingDuration(booking.startTime, booking.endTime),
        spotLabel: spot ? `${spot.title} - ${spot.location}` : booking.spotId,
      };
    });
  }, [bookings, nowMs, spotById]);

  const activeRows = useMemo(
    () => bookingRows.filter((row) => visibleBookingStatuses.includes(row.effectiveStatus)),
    [bookingRows]
  );

  const historyRows = useMemo(
    () => bookingRows.filter((row) => historyBookingStatuses.includes(row.effectiveStatus)),
    [bookingRows]
  );

  const extensionBooking = useMemo(() => {
    if (!extensionBookingId) {
      return null;
    }

    return activeRows.find((row) => row.booking.id === extensionBookingId)?.booking ?? null;
  }, [activeRows, extensionBookingId]);

  const extensionSpot = useMemo(() => {
    if (!extensionBooking) {
      return null;
    }

    return spotById.get(extensionBooking.spotId) ?? null;
  }, [extensionBooking, spotById]);

  const maxExtensionHours = extensionSpot?.spotType === 'premium' ? 4 : 1;

  useEffect(() => {
    const hasActiveBooking = activeRows.some((row) => row.effectiveStatus === 'in_use');
    if (!hasActiveBooking) {
      return;
    }

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [activeRows]);

  async function handleInviteMembers(bookingId: string): Promise<void> {
    const rawInput = inviteInputs[bookingId] ?? '';
    const inviteTokens = rawInput
      .split(/[\s,]+/)
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    const memberIds = inviteTokens.filter((value) => !value.includes('@'));
    const inviteEmails = inviteTokens.filter((value) => value.includes('@'));

    if (memberIds.length === 0 && inviteEmails.length === 0) {
      showToast({
        title: 'Invite details required',
        description: 'Add at least one member email or UUID to invite.',
        variant: 'warning',
      });
      return;
    }

    setBusyBookingId(bookingId);
    try {
      const response = await fetch(`/api/bookings/${bookingId}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberIds, inviteEmails }),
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

  function openExtensionDialog(bookingId: string): void {
    const bookingRow = activeRows.find((row) => row.booking.id === bookingId);
    if (!bookingRow || bookingRow.effectiveStatus !== 'in_use') {
      return;
    }

    const booking = bookingRow.booking;

    const spot = spotById.get(booking.spotId);
    if (!spot || !spot.extensionAllowed) {
      return;
    }

    setExtensionBookingId(bookingId);
    setExtensionHours(1);
    setExtensionError(null);
  }

  function closeExtensionDialog(): void {
    if (isExtending) {
      return;
    }

    setExtensionBookingId(null);
    setExtensionHours(1);
    setExtensionError(null);
  }

  function openCancelDialog(bookingId: string): void {
    const bookingRow = activeRows.find((row) => row.booking.id === bookingId);
    if (!bookingRow || !['pending_approval', 'reserved'].includes(bookingRow.effectiveStatus)) {
      return;
    }

    setCancelBookingId(bookingId);
    setCancelError(null);
  }

  function closeCancelDialog(): void {
    if (isCanceling) {
      return;
    }

    setCancelBookingId(null);
    setCancelError(null);
  }

  async function handleConfirmCancel(): Promise<void> {
    if (!cancelBookingId) {
      return;
    }

    setIsCanceling(true);
    setCancelError(null);

    try {
      const response = await fetch(`/api/bookings/${cancelBookingId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      const payload = (await response.json()) as ApiResponse<Booking> | ApiError;

      if (!response.ok) {
        const message = parseErrorMessage(payload, 'Unable to cancel booking right now.');
        setCancelError(message);
        showToast({
          title: 'Cancel failed',
          description: message,
          variant: 'error',
        });
        return;
      }

      showToast({
        title: 'Booking canceled',
        description: 'Your booking was canceled successfully.',
        variant: 'success',
      });

      closeCancelDialog();
      await loadBookings();
    } catch {
      const message = 'Unable to cancel booking right now.';
      setCancelError(message);
      showToast({
        title: 'Cancel failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setIsCanceling(false);
    }
  }

  async function handleConfirmExtension(): Promise<void> {
    if (!extensionBooking || !extensionSpot) {
      return;
    }

    setIsExtending(true);
    setExtensionError(null);

    try {
      const nextEndTime = new Date(extensionBooking.endTime);
      nextEndTime.setHours(nextEndTime.getHours() + extensionHours);

      const response = await fetch(`/api/bookings/${extensionBooking.id}/extensions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newEndTime: nextEndTime.toISOString(),
        }),
      });

      const payload = (await response.json()) as ApiResponse<Booking> | ApiError;

      if (!response.ok) {
        const message = parseErrorMessage(payload, 'Unable to extend booking right now.');
        setExtensionError(message);
        showToast({
          title: 'Extension failed',
          description: message,
          variant: 'error',
        });
        return;
      }

      showToast({
        title: 'Booking extended',
        description: `Your booking was extended by ${extensionHours} hour${extensionHours === 1 ? '' : 's'}.`,
        variant: 'success',
      });

      closeExtensionDialog();
      await loadBookings();
    } catch {
      const message = 'Unable to extend booking right now.';
      setExtensionError(message);
      showToast({
        title: 'Extension failed',
        description: message,
        variant: 'error',
      });
    } finally {
      setIsExtending(false);
    }
  }

  function renderParticipantAvatars(row: BookingRowViewModel): React.ReactElement {
    if (row.booking.bookingType === 'solo') {
      return (
        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8 bg-primary/15 text-primary">
            {currentUserAvatarUrl ? (
              <AvatarImage src={currentUserAvatarUrl} alt="Your avatar" className="object-cover" />
            ) : null}
            <AvatarFallback>Y</AvatarFallback>
          </Avatar>
          <span className="text-sm text-foreground">You</span>
        </div>
      );
    }

    const members = membersByBookingId[row.booking.id] ?? [];
    const approvedRemainder = Math.max(row.booking.approvedMembersCount - members.length, 0);
    const memberItems: AvatarGroupItem[] = [
      { id: `booking-${row.booking.id}-you`, label: 'You', src: currentUserAvatarUrl },
      ...members.map((member) => ({
        id: member.memberId,
        label: member.memberId,
      })),
      ...Array.from({ length: approvedRemainder }, (_, index) => ({
        id: `booking-${row.booking.id}-approved-${index}`,
        label: 'Member',
      })),
    ];

    return <AvatarGroup items={memberItems} maxVisible={4} size="md" className="items-center" />;
  }

  function renderBookingStatusBadge(status: Booking['status']): React.ReactElement {
    return <Badge variant={bookingStatusVariantMap[status]}>{bookingStatusLabelMap[status]}</Badge>;
  }

  function renderActionsCell(row: BookingRowViewModel): React.ReactElement {
    const bookingSpot = spotById.get(row.booking.spotId);
    const canExtendBooking =
      row.effectiveStatus === 'in_use' && Boolean(bookingSpot?.extensionAllowed);
    const members = membersByBookingId[row.booking.id] ?? [];
    const pendingMembers = members.filter(
      (member) => member.inviteStatus === GROUP_BOOKING_STATE_MODEL.invited
    ).length;
    const approvedMembers = members.filter(
      (member) => member.inviteStatus === GROUP_BOOKING_STATE_MODEL.approved
    ).length;

    return (
      <div className="grid gap-2">
        {row.effectiveStatus === 'in_use' ? (
          <span className="text-xs font-semibold text-foreground">
            {getRemainingTimeLabel(row.booking.endTime, nowMs)}
          </span>
        ) : null}

        {canExtendBooking ? (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => openExtensionDialog(row.booking.id)}
          >
            Extend Booking
          </Button>
        ) : null}

        {['pending_approval', 'reserved'].includes(row.effectiveStatus) ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => openCancelDialog(row.booking.id)}
          >
            Cancel Booking
          </Button>
        ) : null}

        {row.booking.bookingType === 'group' ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">Pending: {pendingMembers}</Badge>
              <Badge variant="default">Approved: {approvedMembers}</Badge>
            </div>
            {row.effectiveStatus === GROUP_BOOKING_STATE_MODEL.pending ? (
              <div className="grid gap-2">
                <textarea
                  id={`invite-${row.booking.id}`}
                  rows={2}
                  value={inviteInputs[row.booking.id] ?? ''}
                  onChange={(event) =>
                    setInviteInputs((current) => ({
                      ...current,
                      [row.booking.id]: event.target.value,
                    }))
                  }
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  placeholder="Member emails and/or UUIDs (comma or space separated)"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleInviteMembers(row.booking.id)}
                  disabled={busyBookingId === row.booking.id}
                >
                  {busyBookingId === row.booking.id ? 'Inviting...' : 'Invite Members'}
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }

  function renderBookingTable(rows: BookingRowViewModel[], emptyLabel: string): React.ReactElement {
    if (rows.length === 0) {
      return <p className="text-sm text-muted-foreground">{emptyLabel}</p>;
    }

    return (
      <div className="space-y-4">
        <div className="space-y-3 md:hidden">
          {rows.map((row) => (
            <article
              key={row.booking.id}
              className="rounded-lg border border-border bg-muted/15 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">{row.spotLabel}</p>
                {renderBookingStatusBadge(row.effectiveStatus)}
              </div>
              <div className="mt-3 grid gap-2 text-sm text-muted-foreground">
                <p>Start: {row.startLabel}</p>
                <p>Duration: {row.durationLabel}</p>
                <div className="flex items-center gap-2">
                  <span>Participants:</span>
                  {renderParticipantAvatars(row)}
                </div>
              </div>
              <div className="mt-3">{renderActionsCell(row)}</div>
            </article>
          ))}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 font-medium text-muted-foreground">Spot</th>
                <th className="pb-3 font-medium text-muted-foreground">Duration</th>
                <th className="pb-3 font-medium text-muted-foreground">Start Time</th>
                <th className="pb-3 font-medium text-muted-foreground">Participants</th>
                <th className="pb-3 font-medium text-muted-foreground">Status</th>
                <th className="pb-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr
                  key={row.booking.id}
                  className={index === rows.length - 1 ? '' : 'border-b border-border'}
                >
                  <td className="py-3 text-foreground">{row.spotLabel}</td>
                  <td className="py-3 text-muted-foreground">{row.durationLabel}</td>
                  <td className="py-3 text-muted-foreground">{row.startLabel}</td>
                  <td className="py-3">{renderParticipantAvatars(row)}</td>
                  <td className="py-3">{renderBookingStatusBadge(row.effectiveStatus)}</td>
                  <td className="py-3">{renderActionsCell(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-8 grid gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="tracking-tight">My Bookings</CardTitle>
          <CardDescription>Track active and past bookings in one place.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? <BookingTableSkeleton /> : null}

          {!isLoading && errorMessage ? (
            <Alert className="border-destructive/40 bg-destructive/10">
              <AlertTitle>Could not load bookings</AlertTitle>
              <AlertDescription>{errorMessage}</AlertDescription>
            </Alert>
          ) : null}

          {!isLoading && !errorMessage ? (
            <Tabs
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as BookingTab)}
              className="w-full"
            >
              <TabsList>
                <TabsTrigger value="active">Active</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>

              <TabsContent value="active">
                {renderBookingTable(
                  activeRows,
                  'No active or scheduled bookings yet. Create a booking to see upcoming sessions here.'
                )}
              </TabsContent>

              <TabsContent value="history">
                {renderBookingTable(
                  historyRows,
                  'No booking history yet. Completed, canceled, and expired bookings will appear here.'
                )}
              </TabsContent>
            </Tabs>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(extensionBooking && extensionSpot)}
        onOpenChange={(open) => !open && closeExtensionDialog()}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Extend Booking</DialogTitle>
            <DialogDescription>
              {extensionSpot?.spotType === 'premium'
                ? 'Premium spots can be extended up to 4 hours.'
                : 'Standard spots can be extended by 1 hour only.'}
            </DialogDescription>
          </DialogHeader>

          {extensionSpot && extensionBooking ? (
            <div className="grid gap-3">
              <p className="text-sm text-muted-foreground">
                {extensionSpot.title} - {extensionSpot.location}
              </p>

              {maxExtensionHours > 1 ? (
                <div className="grid gap-2">
                  <label htmlFor="extension-hours" className="text-sm font-medium text-foreground">
                    Extension duration
                  </label>
                  <select
                    id="extension-hours"
                    value={extensionHours}
                    onChange={(event) => setExtensionHours(Number(event.target.value))}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    disabled={isExtending}
                  >
                    {Array.from({ length: maxExtensionHours }, (_, index) => index + 1).map(
                      (value) => (
                        <option key={value} value={value}>
                          {value} hour{value === 1 ? '' : 's'}
                        </option>
                      )
                    )}
                  </select>
                </div>
              ) : null}

              <p className="text-sm font-medium text-foreground">
                Use {extensionSpot.extensionTicketCost} ticket
                {extensionSpot.extensionTicketCost === 1 ? '' : 's'} to extend
                {maxExtensionHours > 1
                  ? ` by ${extensionHours} hour${extensionHours === 1 ? '' : 's'}`
                  : ''}
                .
              </p>

              {extensionError ? (
                <Alert className="border-destructive/40 bg-destructive/10">
                  <AlertTitle>Unable to extend booking</AlertTitle>
                  <AlertDescription>{extensionError}</AlertDescription>
                </Alert>
              ) : null}
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeExtensionDialog}
              disabled={isExtending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void handleConfirmExtension()}
              disabled={isExtending || !extensionBooking || !extensionSpot}
            >
              {isExtending
                ? 'Extending...'
                : `Use ${extensionSpot?.extensionTicketCost ?? 0} ticket${(extensionSpot?.extensionTicketCost ?? 0) === 1 ? '' : 's'} to extend`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(cancelBookingId)} onOpenChange={(open) => !open && closeCancelDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
            <DialogDescription>
              This will release your reserved slot. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>

          {cancelError ? (
            <Alert className="border-destructive/40 bg-destructive/10">
              <AlertTitle>Unable to cancel booking</AlertTitle>
              <AlertDescription>{cancelError}</AlertDescription>
            </Alert>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={closeCancelDialog}
              disabled={isCanceling}
            >
              Keep Booking
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={() => void handleConfirmCancel()}
              disabled={isCanceling || !cancelBookingId}
            >
              {isCanceling ? 'Canceling...' : 'Confirm Cancel'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
