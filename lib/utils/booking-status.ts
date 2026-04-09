import type { Booking, BookingStatus } from '@/types';

const TERMINAL_BOOKING_STATUSES: BookingStatus[] = ['completed', 'canceled', 'expired'];

export interface BookingPresentationState {
  effectiveStatus: BookingStatus;
  startMs: number | null;
  endMs: number | null;
}

export function getBookingPresentationState(
  booking: Booking,
  nowMs = Date.now()
): BookingPresentationState {
  const startMs = new Date(booking.startTime).getTime();
  const endMs = new Date(booking.endTime).getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return {
      effectiveStatus: booking.status,
      startMs: null,
      endMs: null,
    };
  }

  if (TERMINAL_BOOKING_STATUSES.includes(booking.status)) {
    return {
      effectiveStatus: booking.status,
      startMs,
      endMs,
    };
  }

  if (booking.status === 'pending_approval') {
    return {
      effectiveStatus: nowMs >= endMs ? 'expired' : 'pending_approval',
      startMs,
      endMs,
    };
  }

  if (booking.status === 'reserved' || booking.status === 'in_use') {
    if (nowMs < startMs) {
      return {
        effectiveStatus: 'reserved',
        startMs,
        endMs,
      };
    }

    if (nowMs < endMs) {
      return {
        effectiveStatus: 'in_use',
        startMs,
        endMs,
      };
    }

    return {
      effectiveStatus: 'completed',
      startMs,
      endMs,
    };
  }

  return {
    effectiveStatus: booking.status,
    startMs,
    endMs,
  };
}

export function formatBookingStartTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatBookingDuration(startIso: string, endIso: string): string {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();

  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    return 'N/A';
  }

  const totalMinutes = Math.round((end - start) / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h`;
  }

  return `${minutes}m`;
}
