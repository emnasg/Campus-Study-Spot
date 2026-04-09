import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { ApiError, ApiResponse, Spot } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { toSpot, type SpotRow } from './_spot';

const createSpotSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    location: z.string().min(1, 'Location is required'),
    capacity: z.coerce.number().int().positive(),
    spotType: z.enum(['standard', 'premium']),
    experienceFeatures: z.array(z.string()).default([]),
    restrictions: z.array(z.string()).default([]),
    extensionAllowed: z.boolean(),
    extensionTicketCost: z.coerce.number().int().nonnegative(),
    openFrom: z.string().time(),
    openUntil: z.string().time(),
  })
  .superRefine((data, ctx) => {
    // Enforce open_from < open_until at the request-validation layer
    if (data.openFrom >= data.openUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['openUntil'],
        message: 'Opening time must be earlier than closing time.',
      });
    }

    // Enforce relationship between extensionAllowed and extensionTicketCost
    if (data.extensionAllowed) {
      if (data.extensionTicketCost <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'Extension ticket cost must be a positive integer when extensions are allowed.',
        });
      }
    } else {
      if (data.extensionTicketCost > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'Extension ticket cost must be 0 when extensions are not allowed.',
        });
      }
    }
  });
function normalizeTimeFilterValue(value: string | null | undefined): string | null {
  if (!value) return null;
  // Try to parse HH:MM or HH:MM:SS format
  const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const second = match[3] ? parseInt(match[3], 10) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

function normalizeRestrictionFilterValues(values: string[]): string[] {
  return [...new Set(values.filter((v) => v.trim()))];
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view spots',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    // Extract query filters
    const { searchParams } = new URL(request.url);
    const spotType = searchParams.get('spotType');
    const statusParams = searchParams.getAll('status');
    const timeParam = searchParams.get('time');
    const restrictionParams = searchParams.getAll('restriction');
    const mine = searchParams.get('mine') === 'true';

    // Normalize filters
    const selectedTime = normalizeTimeFilterValue(timeParam);
    const restrictions = normalizeRestrictionFilterValues(restrictionParams);

    const statuses = statusParams
      .flatMap((value) => value.split(','))
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    // Check if user is admin
    const isAdmin = isAdminUser(user);

    // Build query
    let query = supabase.from('spots').select('*');

    // Non-admin users should never see draft spots
    if (!isAdmin) {
      query = query.neq('status', 'draft');
    }

    if (isAdmin && mine) {
      query = query.eq('admin_owner_id', user.id);
    }

    if (spotType) {
      query = query.eq('spot_type', spotType);
    }
    if (statuses.length === 1) {
      query = query.eq('status', statuses[0]);
    }
    if (statuses.length > 1) {
      query = query.in('status', statuses);
    }
    if (selectedTime) {
      query = query.lte('open_from', selectedTime).gte('open_until', selectedTime);
    }
    if (restrictions.length > 0) {
      query = query.overlaps('restrictions', restrictions);
    }

    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json(
        {
          error: 'Internal Server Error',
          message: 'Failed to retrieve spots',
          statusCode: 500,
        } satisfies ApiError,
        { status: 500 }
      );
    }

    const mappedSpots = (data as SpotRow[]).map((row) => toSpot(row, []));
    const response: ApiResponse<Spot[]> = {
      data: mappedSpots,
      message: 'Spots retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err) {
    console.error('Unexpected error:', err);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Unexpected error while retrieving spots',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        {
          error: 'Unauthorized',
          message: 'You must be signed in to create a spot',
          statusCode: 401,
        } satisfies ApiError,
        { status: 401 }
      );
    }

    // Check if user is admin (has role 'admin' in auth metadata)
    if (!isAdminUser(user)) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'Only admins can create spots',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const body = await request.json();

    // Validate input
    const validation = createSpotSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      return NextResponse.json(
        {
          error: 'Validation error',
          message: 'Validation failed',
          fieldErrors,
        },
        { status: 400 }
      );
    }

    const {
      title,
      location,
      capacity,
      spotType,
      experienceFeatures,
      restrictions,
      extensionAllowed,
      extensionTicketCost,
      openFrom,
      openUntil,
    } = validation.data;

    // Validate time format
    const isOpenFromInvalid = !/^\d{2}:\d{2}(:\d{2})?$/.test(openFrom);
    const isOpenUntilInvalid = !/^\d{2}:\d{2}(:\d{2})?$/.test(openUntil);

    if (isOpenFromInvalid || isOpenUntilInvalid) {
      return NextResponse.json(
        {
          error: 'Validation error',
          message: 'Validation failed',
          statusCode: 400,
          fieldErrors: {
            ...(isOpenFromInvalid
              ? { openFrom: ['Time values must use HH:MM or HH:MM:SS format'] }
              : {}),
            ...(isOpenUntilInvalid
              ? { openUntil: ['Time values must use HH:MM or HH:MM:SS format'] }
              : {}),
          },
        } satisfies ApiError,
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('spots')
      .insert([
        {
          admin_owner_id: user.id,
          created_by: user.id,
          updated_by: user.id,
          title,
          location,
          capacity,
          spot_type: spotType,
          experience_features: experienceFeatures,
          restrictions,
          extension_allowed: extensionAllowed,
          extension_ticket_cost: extensionTicketCost,
          open_from: openFrom,
          open_until: openUntil,
          status: 'draft',
        },
      ])
      .select()
      .single();

    if (error) {
      if (error.code === '42501') {
        console.error('POST /api/spots denied by RLS policy', error);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Insert denied by row-level security policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      console.error('Database error:', error);
      return NextResponse.json(
        {
          error: 'Internal Server Error',
          message: 'Failed to create spot',
          statusCode: 500,
        } satisfies ApiError,
        { status: 500 }
      );
    }

    // Fetch media for the spot (will be empty for new spot)
    const { data: mediaData } = await supabase
      .from('spot_media')
      .select('*')
      .eq('spot_id', data.id)
      .order('display_order', { ascending: true });

    const mappedSpot = toSpot(data as SpotRow, mediaData || []);
    const response: ApiResponse<Spot> = {
      data: mappedSpot,
      message: 'Spot created successfully',
    };

    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    console.error('Unexpected error:', err);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Unexpected error while creating spot',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
