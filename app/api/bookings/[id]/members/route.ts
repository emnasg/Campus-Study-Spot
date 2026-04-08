import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import type { ApiError, ApiResponse, BookingMember } from '@/types';

const paramsSchema = z.object({
  id: z.string().uuid('Booking id must be a valid UUID'),
});

const addMembersSchema = z
  .object({
    memberIds: z.array(z.string().uuid('Each memberId must be a valid UUID')).min(1),
  })
  .superRefine((data, ctx) => {
    if (new Set(data.memberIds).size !== data.memberIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['memberIds'],
        message: 'Duplicate memberIds are not allowed',
      });
    }
  });

interface BookingRow {
  id: string;
  student_id: string;
  booking_type: 'solo' | 'group';
  status: string;
}

interface BookingMemberRow {
  booking_id: string;
  member_id: string;
  invite_status: 'pending' | 'approved' | 'declined';
  approved_at: string | null;
  created_at: string;
}

function toBookingMember(row: BookingMemberRow): BookingMember {
  return {
    bookingId: row.booking_id,
    memberId: row.member_id,
    inviteStatus: row.invite_status,
    approvedAt: row.approved_at,
    createdAt: row.created_at,
  };
}

function validationError(fieldErrors: Record<string, string[] | undefined>): NextResponse {
  const body: ApiError = {
    error: 'Bad Request',
    message: 'Validation failed',
    statusCode: 400,
    fieldErrors,
  };

  return NextResponse.json(body, { status: 400 });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'You must be signed in to view booking members',
          statusCode: 401,
        },
        { status: 401 }
      );
    }

    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return validationError(parsedParams.error.flatten().fieldErrors);
    }

    const bookingId = parsedParams.data.id;
    const admin = isAdminUser(user);

    if (!admin) {
      const [
        { data: ownedBooking, error: ownerCheckError },
        { data: memberRow, error: memberCheckError },
      ] = await Promise.all([
        supabase
          .from('bookings')
          .select('id')
          .eq('id', bookingId)
          .eq('student_id', user.id)
          .maybeSingle(),
        supabase
          .from('booking_members')
          .select('booking_id')
          .eq('booking_id', bookingId)
          .eq('member_id', user.id)
          .maybeSingle(),
      ]);

      if (ownerCheckError) {
        if (isRlsPolicyDenied(ownerCheckError)) {
          logRlsPolicyDenied('GET /api/bookings/[id]/members (owner check)', ownerCheckError);
        } else {
          throw ownerCheckError;
        }
      }

      if (memberCheckError) {
        if (isRlsPolicyDenied(memberCheckError)) {
          logRlsPolicyDenied('GET /api/bookings/[id]/members (member check)', memberCheckError);
        } else {
          throw memberCheckError;
        }
      }

      if (!ownedBooking && !memberRow) {
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'You can only view members for your own or invited group bookings',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
    }

    const { data, error } = await supabase
      .from('booking_members')
      .select('*')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: true });

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/bookings/[id]/members', error);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking member access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<BookingMember[]> = {
      data: (data ?? []).map((row) => toBookingMember(row as BookingMemberRow)),
      message: 'Booking members retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/bookings/[id]/members error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve booking members',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'You must be signed in to invite booking members',
          statusCode: 401,
        },
        { status: 401 }
      );
    }

    const parsedParams = paramsSchema.safeParse(await params);
    if (!parsedParams.success) {
      return validationError(parsedParams.error.flatten().fieldErrors);
    }

    const rawBody = await request.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Request body must be valid JSON',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    const parsedBody = addMembersSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return validationError(parsedBody.error.flatten().fieldErrors);
    }

    const bookingId = parsedParams.data.id;
    const { memberIds } = parsedBody.data;
    const admin = isAdminUser(user);

    const { data: bookingData, error: bookingError } = await supabase
      .from('bookings')
      .select('id, student_id, booking_type, status')
      .eq('id', bookingId)
      .maybeSingle();

    if (bookingError) {
      if (isRlsPolicyDenied(bookingError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/members (booking lookup)', bookingError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Booking access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw bookingError;
    }

    if (!bookingData) {
      return NextResponse.json(
        { error: 'Not Found', message: 'Booking not found', statusCode: 404 },
        { status: 404 }
      );
    }

    const booking = bookingData as BookingRow;

    if (!admin && booking.student_id !== user.id) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'Only the group captain can invite members',
          statusCode: 403,
        },
        { status: 403 }
      );
    }

    if (booking.booking_type !== 'group') {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Members can only be invited for group bookings',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    if (booking.status !== 'pending_approval') {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Members can only be invited while booking is pending approval',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    if (memberIds.includes(booking.student_id)) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Captain cannot be invited as a member',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    const payload = memberIds.map((memberId) => ({
      booking_id: bookingId,
      member_id: memberId,
      invite_status: 'pending' as const,
    }));

    const { data: inserted, error: insertError } = await supabase
      .from('booking_members')
      .insert(payload)
      .select('*');

    if (insertError) {
      if (insertError.code === '23505') {
        return NextResponse.json(
          {
            error: 'Conflict',
            message: 'One or more members are already invited to this booking',
            statusCode: 409,
          },
          { status: 409 }
        );
      }

      if (insertError.code === '23503') {
        return NextResponse.json(
          {
            error: 'Bad Request',
            message: 'One or more memberIds do not exist',
            statusCode: 400,
          },
          { status: 400 }
        );
      }

      if (isRlsPolicyDenied(insertError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/members (member insert)', insertError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Member invitation blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }

      throw insertError;
    }

    const response: ApiResponse<BookingMember[]> = {
      data: (inserted ?? []).map((row) => toBookingMember(row as BookingMemberRow)),
      message: 'Booking members invited successfully',
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('POST /api/bookings/[id]/members error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to invite booking members',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
