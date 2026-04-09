import { NextRequest, NextResponse } from 'next/server';

import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import type { ApiError, ApiResponse, Booking } from '@/types';

interface BookingRow {
  id: string;
  spot_id: string;
  student_id: string;
  booking_type: Booking['bookingType'];
  captain_id: string | null;
  approved_members_count: number;
  approval_deadline: string | null;
  start_time: string;
  end_time: string;
  was_extended: boolean;
  tickets_used: number;
  status: Booking['status'];
  created_at: string;
  updated_at: string;
}

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    spotId: row.spot_id,
    studentId: row.student_id,
    bookingType: row.booking_type,
    captainId: row.captain_id,
    approvedMembersCount: row.approved_members_count,
    approvalDeadline: row.approval_deadline,
    startTime: row.start_time,
    endTime: row.end_time,
    wasExtended: row.was_extended,
    ticketsUsed: row.tickets_used,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const USER_CANCELABLE_STATUSES: Booking['status'][] = ['pending_approval', 'reserved'];

/**
 * POST /api/bookings/[id]/cancel
 * Allows a booking owner (or admin) to cancel pending/reserved bookings.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const { id: bookingId } = await params;
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'You must be signed in to cancel a booking',
          statusCode: 401,
        } satisfies ApiError,
        { status: 401 }
      );
    }

    const { data: bookingData, error: bookingError } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .maybeSingle();

    if (bookingError) {
      if (isRlsPolicyDenied(bookingError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/cancel (booking lookup)', bookingError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking access blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw bookingError;
    }

    if (!bookingData) {
      return NextResponse.json(
        {
          error: 'Not Found',
          message: 'Booking not found',
          statusCode: 404,
        } satisfies ApiError,
        { status: 404 }
      );
    }

    const booking = bookingData as BookingRow;
    const admin = isAdminUser(user);

    if (!admin && booking.student_id !== user.id) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You can only cancel your own bookings',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    if (!USER_CANCELABLE_STATUSES.includes(booking.status)) {
      return NextResponse.json(
        {
          error: 'Conflict',
          message: 'Only pending or reserved bookings can be canceled',
          statusCode: 409,
          fieldErrors: {
            status: ['Booking must be pending approval or reserved to be canceled.'],
          },
        } satisfies ApiError,
        { status: 409 }
      );
    }

    const { data: canceledData, error: cancelError } = await supabase
      .from('bookings')
      .update({
        status: 'canceled',
      })
      .eq('id', bookingId)
      .in('status', USER_CANCELABLE_STATUSES)
      .select('*')
      .maybeSingle();

    if (cancelError) {
      if (isRlsPolicyDenied(cancelError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/cancel (update)', cancelError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking cancel blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw cancelError;
    }

    if (!canceledData) {
      return NextResponse.json(
        {
          error: 'Conflict',
          message: 'Booking could not be canceled because its status changed',
          statusCode: 409,
        } satisfies ApiError,
        { status: 409 }
      );
    }

    const response: ApiResponse<Booking> = {
      data: toBooking(canceledData as BookingRow),
      message: 'Booking canceled successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/bookings/[id]/cancel error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to cancel booking',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
