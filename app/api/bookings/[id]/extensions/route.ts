// =============================================================================
// BOOKING EXTENSIONS API ROUTE
// =============================================================================
// Endpoints:
//   POST /api/bookings/[id]/extensions  — Extend an active booking using tickets
//
// Extension flow:
//   1. Validate the booking exists and belongs to the student.
//   2. Check the spot allows extensions.
//   3. Validate the student has sufficient ticket balance.
//   4. Deduct tickets from the student's balance.
//   5. Record a ticket transaction.
//   6. Update the booking's end_time and was_extended flag.
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { Booking, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { isBookingWindowWithinOperatingHours } from '@/lib/utils/operating-hours';
import { z } from 'zod';

const extendBookingSchema = z.object({
  newEndTime: z
    .string()
    .datetime({ offset: true, message: 'newEndTime must be a valid ISO 8601 datetime' }),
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

interface SpotRow {
  id: string;
  admin_owner_id: string;
  title: string;
  location: string;
  capacity: number;
  spot_type: string;
  experience_features: string[];
  restrictions: string[];
  extension_allowed: boolean;
  extension_ticket_cost: number;
  open_from: string;
  open_until: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface StudentTicketBalanceRow {
  student_id: string;
  tickets_remaining: number;
  created_at: string;
  updated_at: string;
}

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    spotId: row.spot_id,
    studentId: row.student_id,
    bookingType: row.booking_type as 'solo' | 'group',
    captainId: row.captain_id,
    approvedMembersCount: row.approved_members_count,
    approvalDeadline: row.approval_deadline,
    startTime: row.start_time,
    endTime: row.end_time,
    wasExtended: row.was_extended,
    ticketsUsed: row.tickets_used,
    status: row.status as any,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * POST /api/bookings/[id]/extensions
 * Extends an active booking using the student's ticket balance.
 * Requires the student owns the booking.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to extend a booking',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    // Parse request body
    let payload;
    try {
      payload = await request.json();
    } catch {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Invalid request body',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Validate request body
    const validation = extendBookingSchema.safeParse(payload);
    if (!validation.success) {
      const fieldErrors: Record<string, string[]> = {};
      validation.error.issues.forEach((err) => {
        const path = err.path.join('.');
        if (!fieldErrors[path]) fieldErrors[path] = [];
        fieldErrors[path].push(err.message);
      });

      const errorResponse: ApiError = {
        error: 'Validation Error',
        message: 'Invalid extension request',
        statusCode: 400,
        fieldErrors,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const { newEndTime } = validation.data;
    const { id: bookingId } = await params;

    // Step 1: Fetch the booking
    const { data: bookingData, error: bookingError } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle();

    if (bookingError) {
      if (isRlsPolicyDenied(bookingError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/extensions', bookingError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw bookingError;
    }

    if (!bookingData) {
      const errorResponse: ApiError = {
        error: 'Not Found',
        message: 'Booking not found',
        statusCode: 404,
      };
      return NextResponse.json(errorResponse, { status: 404 });
    }

    const booking = bookingData as BookingRow;

    // Authorize: only the student who created the booking can extend it
    if (booking.student_id !== user.id) {
      const errorResponse: ApiError = {
        error: 'Forbidden',
        message: 'You can only extend your own bookings',
        statusCode: 403,
      };
      return NextResponse.json(errorResponse, { status: 403 });
    }

    // Step 2: Fetch the spot to check extension rules
    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('*')
      .eq('id', booking.spot_id)
      .maybeSingle();

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/extensions (spot lookup)', spotError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Spot access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw spotError;
    }

    if (!spotData) {
      const errorResponse: ApiError = {
        error: 'Not Found',
        message: 'Spot not found',
        statusCode: 404,
      };
      return NextResponse.json(errorResponse, { status: 404 });
    }

    const spot = spotData as SpotRow;

    // Check if extensions are allowed on this spot
    if (!spot.extension_allowed) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'This spot does not allow extensions',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Validate newEndTime is after current booking end time
    const currentEndTime = new Date(booking.end_time);
    const newEnd = new Date(newEndTime);
    if (newEnd.getTime() <= currentEndTime.getTime()) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'New end time must be after the current booking end time',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    if (
      !isBookingWindowWithinOperatingHours(
        booking.start_time,
        newEndTime,
        spot.open_from,
        spot.open_until
      )
    ) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: `Extended booking must remain within spot operating hours (${spot.open_from} - ${spot.open_until}).`,
        statusCode: 400,
        fieldErrors: {
          newEndTime: ['Extended end time must be within operating hours.'],
        },
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Step 3: Check ticket balance
    const { data: balanceData, error: balanceError } = await supabase
      .from('student_ticket_balances')
      .select('*')
      .eq('student_id', user.id)
      .maybeSingle();

    if (balanceError) {
      if (isRlsPolicyDenied(balanceError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/extensions (balance lookup)', balanceError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw balanceError;
    }

    const currentBalance = (balanceData as StudentTicketBalanceRow | null)?.tickets_remaining ?? 0;
    const ticketsCost = spot.extension_ticket_cost;

    if (currentBalance < ticketsCost) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: `Insufficient ticket balance. Required: ${ticketsCost}, Available: ${currentBalance}`,
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Step 4: Calculate new balance and begin transaction
    const newBalance = currentBalance - ticketsCost;

    // Step 5: Update student balance
    const { error: updateBalanceError } = await supabase.from('student_ticket_balances').upsert({
      student_id: user.id,
      tickets_remaining: newBalance,
      updated_at: new Date().toISOString(),
    });

    if (updateBalanceError) {
      if (isRlsPolicyDenied(updateBalanceError)) {
        logRlsPolicyDenied(
          'POST /api/bookings/[id]/extensions (balance update)',
          updateBalanceError
        );
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance update blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw updateBalanceError;
    }

    // Step 6: Record ticket transaction
    const { error: transactionError } = await supabase.from('ticket_transactions').insert({
      student_id: user.id,
      ticket_bundle_id: null,
      booking_id: bookingId,
      transaction_type: 'booking_extension',
      tickets_delta: -ticketsCost,
      balance_after: newBalance,
      note: `Extended booking ${bookingId} on spot ${booking.spot_id}`,
    });

    if (transactionError) {
      if (isRlsPolicyDenied(transactionError)) {
        logRlsPolicyDenied(
          'POST /api/bookings/[id]/extensions (transaction creation)',
          transactionError
        );
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Transaction recording blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw transactionError;
    }

    // Step 7: Update booking with new end time and was_extended flag
    const { data: updatedBookingData, error: updateBookingError } = await supabase
      .from('bookings')
      .update({
        end_time: newEndTime,
        was_extended: true,
        tickets_used: booking.tickets_used + ticketsCost,
        updated_at: new Date().toISOString(),
      })
      .eq('id', bookingId)
      .select('*')
      .single();

    if (updateBookingError) {
      if (isRlsPolicyDenied(updateBookingError)) {
        logRlsPolicyDenied(
          'POST /api/bookings/[id]/extensions (booking update)',
          updateBookingError
        );
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking update blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw updateBookingError;
    }

    const response: ApiResponse<Booking> = {
      data: toBooking(updatedBookingData as BookingRow),
      message: 'Booking extended successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/bookings/[id]/extensions error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to extend booking',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
