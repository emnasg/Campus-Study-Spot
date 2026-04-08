import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import type { ApiError, ApiResponse, BookingMember } from '@/types';

const paramsSchema = z.object({
  id: z.string().uuid('Booking id must be a valid UUID'),
  memberId: z.string().uuid('memberId must be a valid UUID'),
});

const respondSchema = z.object({
  inviteStatus: z.enum(['approved', 'declined']),
});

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

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> }
) {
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
          message: 'You must be signed in to respond to an invite',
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

    const parsedBody = respondSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return validationError(parsedBody.error.flatten().fieldErrors);
    }

    const { id: bookingId, memberId } = parsedParams.data;
    const { inviteStatus } = parsedBody.data;

    if (!isAdminUser(user) && user.id !== memberId) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You can only respond to your own invitation',
          statusCode: 403,
        },
        { status: 403 }
      );
    }

    const { data: existingData, error: existingError } = await supabase
      .from('booking_members')
      .select('*')
      .eq('booking_id', bookingId)
      .eq('member_id', memberId)
      .maybeSingle();

    if (existingError) {
      if (isRlsPolicyDenied(existingError)) {
        logRlsPolicyDenied('PATCH /api/bookings/[id]/members/[memberId] (lookup)', existingError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking member access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw existingError;
    }

    if (!existingData) {
      return NextResponse.json(
        {
          error: 'Not Found',
          message: 'Booking invitation not found',
          statusCode: 404,
        },
        { status: 404 }
      );
    }

    const existing = existingData as BookingMemberRow;

    if (existing.invite_status !== 'pending') {
      const response: ApiResponse<BookingMember> = {
        data: toBookingMember(existing),
        message: 'Invitation was already processed',
      };

      return NextResponse.json(response, { status: 200 });
    }

    const approvedAt = inviteStatus === 'approved' ? new Date().toISOString() : null;
    const { data: updatedData, error: updateError } = await supabase
      .from('booking_members')
      .update({
        invite_status: inviteStatus,
        approved_at: approvedAt,
      })
      .eq('booking_id', bookingId)
      .eq('member_id', memberId)
      .eq('invite_status', 'pending')
      .select('*')
      .maybeSingle();

    if (updateError) {
      if (isRlsPolicyDenied(updateError)) {
        logRlsPolicyDenied('PATCH /api/bookings/[id]/members/[memberId] (update)', updateError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Invitation update blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw updateError;
    }

    if (!updatedData) {
      const refetch = await supabase
        .from('booking_members')
        .select('*')
        .eq('booking_id', bookingId)
        .eq('member_id', memberId)
        .maybeSingle();

      if (refetch.error) {
        throw refetch.error;
      }

      const response: ApiResponse<BookingMember> = {
        data: toBookingMember(refetch.data as BookingMemberRow),
        message: 'Invitation state updated by another request',
      };

      return NextResponse.json(response, { status: 200 });
    }

    const response: ApiResponse<BookingMember> = {
      data: toBookingMember(updatedData as BookingMemberRow),
      message:
        inviteStatus === 'approved'
          ? 'Invitation approved. Booking will finalize when approval rules are met.'
          : 'Invitation declined successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/bookings/[id]/members/[memberId] error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to update booking invitation',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
