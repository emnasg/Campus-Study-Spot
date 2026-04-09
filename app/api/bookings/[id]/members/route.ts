import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import type { ApiError, ApiResponse, BookingMember } from '@/types';

const paramsSchema = z.object({
  id: z.string().uuid('Booking id must be a valid UUID'),
});

const addMembersSchema = z
  .object({
    memberIds: z.array(z.string().uuid('Each memberId must be a valid UUID')).optional(),
    inviteEmails: z.array(z.string().email('Each inviteEmail must be a valid email')).optional(),
  })
  .superRefine((data, ctx) => {
    const hasMemberIds = Array.isArray(data.memberIds) && data.memberIds.length > 0;
    const hasInviteEmails = Array.isArray(data.inviteEmails) && data.inviteEmails.length > 0;

    if (!hasMemberIds && !hasInviteEmails) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['memberIds'],
        message: 'Provide at least one memberId or inviteEmail',
      });
    }

    if (hasMemberIds && new Set(data.memberIds).size !== data.memberIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['memberIds'],
        message: 'Duplicate memberIds are not allowed',
      });
    }

    if (hasInviteEmails) {
      const normalizedEmails = data.inviteEmails.map((email) => email.trim().toLowerCase());

      if (new Set(normalizedEmails).size !== normalizedEmails.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['inviteEmails'],
          message: 'Duplicate inviteEmails are not allowed',
        });
      }
    }
  });

interface BookingRow {
  id: string;
  spot_id: string;
  student_id: string;
  booking_type: 'solo' | 'group';
  start_time: string;
  end_time: string;
  status: string;
}

interface SpotPolicyRow {
  id: string;
  capacity: number;
  allowed_booking_mode: 'solo' | 'group' | 'both';
}

interface OverlappingBookingRow {
  id: string;
  booking_type: 'solo' | 'group';
}

interface BookingMemberCountRow {
  booking_id: string;
  count: number;
}

interface BookingMemberRow {
  booking_id: string;
  member_id: string;
  invite_status: 'pending' | 'approved' | 'declined';
  approved_at: string | null;
  created_at: string;
}

interface ResolvedProfileRow {
  id: string;
  email: string;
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

function calculateSeatUsage(
  overlappingBookings: OverlappingBookingRow[],
  memberCountsByBookingId: Map<string, number>
): number {
  return overlappingBookings.reduce((sum, booking) => {
    if (booking.booking_type === 'solo') {
      return sum + 1;
    }

    return sum + 1 + (memberCountsByBookingId.get(booking.id) ?? 0);
  }, 0);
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
    const memberIds = parsedBody.data.memberIds ?? [];
    const inviteEmails =
      parsedBody.data.inviteEmails?.map((email) => email.trim().toLowerCase()).filter(Boolean) ??
      [];
    const admin = isAdminUser(user);

    let resolvedMemberIds: string[] = memberIds;

    const { data: bookingData, error: bookingError } = await supabase
      .from('bookings')
      .select('id, spot_id, student_id, booking_type, start_time, end_time, status')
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

    if (inviteEmails.length > 0) {
      const serviceSupabase = createServiceClient();
      const { data: resolvedProfiles, error: resolveError } = await serviceSupabase.rpc(
        'resolve_profile_ids_by_emails',
        { emails: inviteEmails }
      );

      if (resolveError) {
        throw resolveError;
      }

      const resolvedRows = (resolvedProfiles ?? []) as ResolvedProfileRow[];
      const resolvedByEmail = new Map<string, string>();

      for (const row of resolvedRows) {
        resolvedByEmail.set(row.email.toLowerCase(), row.id);
      }

      const unknownEmails = inviteEmails.filter((email) => !resolvedByEmail.has(email));
      if (unknownEmails.length > 0) {
        return NextResponse.json(
          {
            error: 'Bad Request',
            message: 'One or more inviteEmails are not registered users',
            statusCode: 400,
            fieldErrors: {
              inviteEmails: [`Unknown emails: ${unknownEmails.join(', ')}`],
            },
          } satisfies ApiError,
          { status: 400 }
        );
      }

      resolvedMemberIds = [
        ...new Set([
          ...memberIds,
          ...inviteEmails.map((email) => resolvedByEmail.get(email) ?? ''),
        ]),
      ].filter((memberId) => memberId.length > 0);
    }

    if (resolvedMemberIds.length === 0) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'No valid members were resolved from the invite payload',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    if (resolvedMemberIds.includes(booking.student_id)) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Captain cannot be invited as a member',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('id, capacity, allowed_booking_mode')
      .eq('id', booking.spot_id)
      .single<SpotPolicyRow>();

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/members (spot lookup)', spotError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Spot access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw spotError;
    }

    const { data: overlappingBookings, error: overlapError } = await supabase
      .from('bookings')
      .select('id,booking_type')
      .eq('spot_id', booking.spot_id)
      .in('status', ['pending_approval', 'reserved', 'in_use'])
      .lt('start_time', booking.end_time)
      .gt('end_time', booking.start_time);

    if (overlapError) {
      if (isRlsPolicyDenied(overlapError)) {
        logRlsPolicyDenied('POST /api/bookings/[id]/members (capacity overlap)', overlapError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Booking overlap check blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw overlapError;
    }

    const overlappingRows = (overlappingBookings ?? []) as OverlappingBookingRow[];

    if (spotData.allowed_booking_mode === 'group' && overlappingRows.length > 1) {
      return NextResponse.json(
        {
          error: 'Conflict',
          message: 'Group-only spots can only have one active booking at a time for a time range.',
          statusCode: 409,
        },
        { status: 409 }
      );
    }

    const overlapIds = overlappingRows.map((overlap) => overlap.id);
    let memberCountsByBookingId = new Map<string, number>();

    if (overlapIds.length > 0) {
      const { data: memberCounts, error: memberCountError } = await supabase
        .from('booking_members')
        .select('booking_id,count:member_id.count()')
        .in('booking_id', overlapIds)
        .in('invite_status', ['pending', 'approved']);

      if (memberCountError) {
        if (isRlsPolicyDenied(memberCountError)) {
          logRlsPolicyDenied(
            'POST /api/bookings/[id]/members (capacity member counts)',
            memberCountError
          );
          return NextResponse.json(
            {
              error: 'Forbidden',
              message: 'Booking member capacity check blocked by policy',
              statusCode: 403,
            },
            { status: 403 }
          );
        }
        throw memberCountError;
      }

      memberCountsByBookingId = new Map(
        ((memberCounts ?? []) as BookingMemberCountRow[]).map((row) => [
          row.booking_id,
          row.count ?? 0,
        ])
      );
    }

    const existingInvitedMembers = memberCountsByBookingId.get(bookingId) ?? 0;
    const usedSeats = calculateSeatUsage(overlappingRows, memberCountsByBookingId);
    const requestedAdditionalSeats = resolvedMemberIds.length;

    if (usedSeats + requestedAdditionalSeats > spotData.capacity) {
      const remainingSeats = Math.max(spotData.capacity - usedSeats, 0);
      const message =
        remainingSeats === 0
          ? 'No seats remain for this booking window.'
          : `Only ${remainingSeats} additional seat(s) remain for this booking window.`;

      return NextResponse.json(
        {
          error: 'Conflict',
          message,
          statusCode: 409,
          fieldErrors: {
            memberIds: [
              `Invites exceed spot capacity (${spotData.capacity} seats total, ${existingInvitedMembers + 1} currently used in this group including captain).`,
            ],
          },
        } satisfies ApiError,
        { status: 409 }
      );
    }

    const payload = resolvedMemberIds.map((memberId) => ({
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
            message: 'One or more memberIds or inviteEmails do not map to registered users',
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
