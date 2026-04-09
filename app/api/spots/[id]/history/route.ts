import { NextRequest, NextResponse } from 'next/server';
import type { ApiError, ApiResponse, SpotHistoryEntry, SpotHistorySummary } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

interface SpotOwnershipRow {
  id: string;
  admin_owner_id: string;
}

interface BookingHistoryRow {
  id: string;
  booking_type: 'solo' | 'group';
  approved_members_count: number;
  start_time: string;
  end_time: string;
  status: 'pending_approval' | 'reserved' | 'in_use' | 'completed' | 'canceled' | 'expired';
  tickets_used: number;
  was_extended: boolean;
  created_at: string;
}

function toHistoryEntry(row: BookingHistoryRow): SpotHistoryEntry {
  const baseParticipants = row.booking_type === 'group' ? row.approved_members_count + 1 : 1;

  return {
    id: row.id,
    bookingType: row.booking_type,
    status: row.status,
    startTime: row.start_time,
    endTime: row.end_time,
    approvedMembersCount: row.approved_members_count,
    totalParticipants: baseParticipants,
    ticketsUsed: row.tickets_used,
    wasExtended: row.was_extended,
    createdAt: row.created_at,
  };
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'You must be signed in',
          statusCode: 401,
        } satisfies ApiError,
        { status: 401 }
      );
    }

    if (!isAdminUser(user)) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'Only admins can view spot booking history',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('id, admin_owner_id')
      .eq('id', id)
      .single<SpotOwnershipRow>();

    if (spotError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 } satisfies ApiError,
        { status: 404 }
      );
    }

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('GET /api/spots/[id]/history (spot access)', spotError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Spot access blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw spotError;
    }

    if (!spotData || spotData.admin_owner_id !== user.id) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You do not own this spot',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { data: bookingRows, error: bookingError } = await supabase
      .from('bookings')
      .select(
        'id, booking_type, approved_members_count, start_time, end_time, status, tickets_used, was_extended, created_at'
      )
      .eq('spot_id', id)
      .order('start_time', { ascending: false });

    if (bookingError) {
      if (isRlsPolicyDenied(bookingError)) {
        logRlsPolicyDenied('GET /api/spots/[id]/history (bookings)', bookingError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking history access blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw bookingError;
    }

    const history = (bookingRows || []).map((row) => toHistoryEntry(row as BookingHistoryRow));
    const activeUsers = history
      .filter((entry) => entry.status === 'in_use')
      .reduce((total, entry) => total + entry.totalParticipants, 0);

    const response: ApiResponse<SpotHistorySummary> = {
      data: {
        spotId: id,
        totalBookings: history.length,
        activeUsers,
        history,
      },
      message: 'Spot history retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/spots/[id]/history error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve spot history',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
