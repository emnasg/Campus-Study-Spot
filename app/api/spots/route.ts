// =============================================================================
// SPOTS API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/spots  — Returns a list of study spots (requires auth)
//   POST /api/spots  — Creates a new spot (admin only)
//
// Key patterns demonstrated:
//   - Admin role guard via isAdminUser()
//   - Zod input validation on write routes
//   - snake_case DB rows mapped to camelCase domain types
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { Spot, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { toSpot } from './_spot';
import { z } from 'zod';

const timeToSeconds = (time: string): number => {
  const [hours, minutes, seconds = '0'] = time.split(':');
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
};

const createSpotSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required'),
    location: z.string().trim().min(1, 'Location is required'),
    capacity: z.number().int().min(1, 'Capacity must be at least 1'),
    spotType: z.enum(['standard', 'premium']),
    experienceFeatures: z.array(z.string()).default([]),
    restrictions: z.array(z.string()).default([]),
    extensionAllowed: z.boolean(),
    extensionTicketCost: z.number().int().min(0).default(0),
    // PostgreSQL TIME format: HH:MM or HH:MM:SS
    openFrom: z
      .string()
      .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'openFrom must be a valid time (HH:MM or HH:MM:SS)'),
    openUntil: z
      .string()
      .regex(/^\d{2}:\d{2}(:\d{2})?$/, 'openUntil must be a valid time (HH:MM or HH:MM:SS)'),
  })
  .superRefine((data, ctx) => {
    // Enforce open_from < open_until
    const fromSeconds = timeToSeconds(data.openFrom);
    const untilSeconds = timeToSeconds(data.openUntil);
    if (fromSeconds >= untilSeconds) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['openFrom'],
        message: 'openFrom must be earlier than openUntil',
      });
    }
    // Enforce extension_allowed / extension_ticket_cost relationship:
    // - if extensionAllowed is true, extensionTicketCost must be > 0
    // - if extensionAllowed is false, extensionTicketCost must be exactly 0
    if (data.extensionAllowed) {
      if (data.extensionTicketCost <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'extensionTicketCost must be greater than 0 when extensionAllowed is true',
        });
      }
    } else {
      if (data.extensionTicketCost !== 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'extensionTicketCost must be 0 when extensionAllowed is false',
        });
      }
    }
  });

/**
 * GET /api/spots
 * Returns a list of study spots. Supports ?spotType and ?status query filters.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view spots',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const spotType = searchParams.get('spotType');
    const status = searchParams.get('status');

    let filterQuery = supabase.from('spots').select('*');
    if (spotType) filterQuery = filterQuery.eq('spot_type', spotType);
    if (status) filterQuery = filterQuery.eq('status', status);

    const { data, error } = await filterQuery.order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    const response: ApiResponse<Spot[]> = {
      data: (data ?? []).map(toSpot),
      message: 'Spots retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/spots error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to retrieve spots', statusCode: 500 },
      { status: 500 }
    );
  }
}

/**
 * POST /api/spots
 * Creates a new study spot. Admin role required.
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
        message: 'You must be signed in to create a spot',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    if (!isAdminUser(user)) {
      const errorResponse: ApiError = {
        error: 'Forbidden',
        message: 'Only admins can create spots',
        statusCode: 403,
      };
      return NextResponse.json(errorResponse, { status: 403 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch (parseError) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Request body must be valid JSON',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const parsed = createSpotSchema.safeParse(body);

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
    } = parsed.data;

    const { data, error } = await supabase
      .from('spots')
      .insert({
        admin_owner_id: user.id,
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
      })
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    const response: ApiResponse<Spot> = {
      data: toSpot(data),
      message: 'Spot created successfully',
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('POST /api/spots error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to create spot', statusCode: 500 },
      { status: 500 }
    );
  }
}
