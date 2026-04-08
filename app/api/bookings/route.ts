// =============================================================================
// BOOKINGS API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/bookings  — Returns the authenticated student's bookings
//   POST /api/bookings  — Creates a new booking (solo or group)
//
// Booking type rules:
//   - Solo: status set to 'reserved' immediately on create.
//   - Group: status set to 'pending_approval'; captain_id = student_id.
//     Requires at least one invited member to approve before finalising.
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { Booking, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { z } from 'zod';

const createBookingSchema = z
  .object({
    spotId: z.string().uuid('spotId must be a valid UUID'),
    bookingType: z.enum(['solo', 'group']),
    // ISO 8601 datetime strings (e.g. "2026-04-01T09:00:00Z")
    startTime: z
      .string()
      .datetime({ offset: true, message: 'startTime must be a valid ISO 8601 datetime' }),
    endTime: z
      .string()
      .datetime({ offset: true, message: 'endTime must be a valid ISO 8601 datetime' }),
  })
  .superRefine((data, ctx) => {
    // Cross-field validation: endTime must be strictly after startTime
    const start = new Date(data.startTime);
    const end = new Date(data.endTime);
    if (!(end.getTime() > start.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'endTime must be after startTime',
      });
    }
  });

interface BookingRow {
  id: string;
  spot_id: string;
  student_id: string;
  booking_type: string;
  captain_id: string | null;
  approved_members_count: number;
  approval_deadline: string | null;
  start_time: string;
  end_time: string;
  was_extended: boolean;
  tickets_used: number;
  status: string;
  created_at: string;
  updated_at: string;
}

interface SpotAvailabilityRow {
  id: string;
  status: string;
}

interface PostgrestLikeError {
  code?: string;
  constraint?: string;
}

const BOOKING_OVERLAP_CONSTRAINT = 'bookings_spot_active_time_no_overlap';

function isBookingOverlapConstraintViolation(error: unknown): error is PostgrestLikeError {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const pgError = error as PostgrestLikeError;
  return pgError.code === '23P01' || pgError.constraint === BOOKING_OVERLAP_CONSTRAINT;
}

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    spotId: row.spot_id,
    studentId: row.student_id,
    bookingType: row.booking_type as Booking['bookingType'],
    captainId: row.captain_id,
    approvedMembersCount: row.approved_members_count,
    approvalDeadline: row.approval_deadline,
    startTime: row.start_time,
    endTime: row.end_time,
    wasExtended: row.was_extended,
    ticketsUsed: row.tickets_used,
    status: row.status as Booking['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/bookings
 * Returns all bookings for the authenticated student.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view bookings',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false });

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/bookings', error);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Booking access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<Booking[]> = {
      data: (data ?? []).map(toBooking),
      message: 'Bookings retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/bookings error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to retrieve bookings', statusCode: 500 },
      { status: 500 }
    );
  }
}

/**
 * POST /api/bookings
 * Creates a new booking for the authenticated student.
 * Solo bookings are reserved immediately. Group bookings enter pending_approval.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to create a booking',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Request body must be valid JSON',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const parsed = createBookingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Validation failed',
          statusCode: 400,
          fieldErrors: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { spotId, bookingType, startTime, endTime } = parsed.data;
    const isGroup = bookingType === 'group';

    const { data: spot, error: spotError } = await supabase
      .from('spots')
      .select('id,status')
      .eq('id', spotId)
      .single<SpotAvailabilityRow>();

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('POST /api/bookings (spot check)', spotError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Spot access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }

      return NextResponse.json(
        { error: 'Not Found', message: 'Spot was not found', statusCode: 404 },
        { status: 404 }
      );
    }

    if (spot.status !== 'available') {
      return NextResponse.json(
        {
          error: 'Conflict',
          message: 'This spot is not currently available for booking',
          statusCode: 409,
        },
        { status: 409 }
      );
    }

    const { data: overlappingBookings, error: overlapError } = await supabase
      .from('bookings')
      .select('id')
      .eq('spot_id', spotId)
      .in('status', ['pending_approval', 'reserved', 'in_use'])
      .lt('start_time', endTime)
      .gt('end_time', startTime)
      .limit(1);

    if (overlapError) {
      if (isRlsPolicyDenied(overlapError)) {
        logRlsPolicyDenied('POST /api/bookings (availability check)', overlapError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking availability blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw overlapError;
    }

    if (overlappingBookings && overlappingBookings.length > 0) {
      return NextResponse.json(
        {
          error: 'Conflict',
          message: 'This spot is already booked for the selected time range',
          statusCode: 409,
        },
        { status: 409 }
      );
    }

    const { data, error } = await supabase
      .from('bookings')
      .insert({
        spot_id: spotId,
        student_id: user.id,
        booking_type: bookingType,
        // Group booking rule: captain must be the student creating the booking
        captain_id: isGroup ? user.id : null,
        status: isGroup ? 'pending_approval' : 'reserved',
        start_time: startTime,
        end_time: endTime,
      })
      .select('*')
      .single();

    if (error) {
      if (isBookingOverlapConstraintViolation(error)) {
        return NextResponse.json(
          {
            error: 'Conflict',
            message: 'This spot is already booked for the selected time range',
            statusCode: 409,
          },
          { status: 409 }
        );
      }

      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('POST /api/bookings', error);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Booking creation blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<Booking> = {
      data: toBooking(data),
      message: 'Booking created successfully',
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('POST /api/bookings error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to create booking', statusCode: 500 },
      { status: 500 }
    );
  }
}
