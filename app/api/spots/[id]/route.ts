// =============================================================================
// SPOT DETAIL API ROUTE
// =============================================================================
// Endpoints:
//   GET    /api/spots/[id]  — Returns a single spot by ID (requires auth)
//   PATCH  /api/spots/[id]  — Updates spot fields (admin owner only)
//   DELETE /api/spots/[id]  — Deletes spot (admin owner only)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { Spot, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { buildImageVariantUrls, isCloudinaryConfigured } from '@/lib/media/cloudinary';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { toSpot, type SpotMediaRow } from '../_spot';

async function enrichSpotMediaRows(
  supabase: Awaited<ReturnType<typeof createClient>>,
  mediaRows: SpotMediaRow[]
): Promise<SpotMediaRow[]> {
  if (mediaRows.length === 0) {
    return [];
  }

  const cloudinaryEnabled = isCloudinaryConfigured();

  return Promise.all(
    mediaRows.map(async (mediaRow) => {
      if (mediaRow.media_provider === 'cloudinary' && mediaRow.cloudinary_public_id) {
        const variantUrls =
          mediaRow.optimized_variants ??
          (cloudinaryEnabled ? buildImageVariantUrls(mediaRow.cloudinary_public_id) : null);

        return {
          ...mediaRow,
          optimized_variants: variantUrls,
          signed_url: mediaRow.signed_url ?? variantUrls?.card.webp,
        };
      }

      const { data: signedData } = await supabase.storage
        .from('spot-media')
        .createSignedUrl(mediaRow.storage_path, 60 * 60);

      return {
        ...mediaRow,
        signed_url: signedData?.signedUrl,
      };
    })
  );
}

// Reuse spot creation schema for PATCH validation
const updateSpotSchema = z
  .object({
    title: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    capacity: z.coerce.number().int().positive().optional(),
    spotType: z.enum(['standard', 'premium']).optional(),
    experienceFeatures: z.array(z.string()).optional(),
    restrictions: z.array(z.string()).optional(),
    allowedBookingMode: z.enum(['solo', 'group', 'both']).optional(),
    defaultBookingHours: z.coerce.number().int().positive().optional(),
    maxBookingHours: z.coerce.number().int().positive().optional(),
    extensionAllowed: z.boolean().optional(),
    extensionTicketCost: z.coerce.number().int().nonnegative().optional(),
    openFrom: z.string().time().optional(),
    openUntil: z.string().time().optional(),
    status: z
      .enum(['draft', 'available', 'pending_approval', 'reserved', 'in_use', 'maintenance'])
      .optional(),
  })
  .superRefine((data, ctx) => {
    // Only validate time relationship if both are provided
    if (data.openFrom && data.openUntil && data.openFrom >= data.openUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['openFrom'],
        message: 'Opening time must be earlier than closing time.',
      });
    }

    // Enforce relationship between extensionAllowed and extensionTicketCost
    if (data.extensionAllowed !== undefined) {
      if (data.extensionAllowed) {
        if (data.extensionTicketCost !== undefined && data.extensionTicketCost <= 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['extensionTicketCost'],
            message:
              'Extension ticket cost must be a positive integer when extensions are allowed.',
          });
        }
      } else {
        if (data.extensionTicketCost !== undefined && data.extensionTicketCost > 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['extensionTicketCost'],
            message: 'Extension ticket cost must be 0 when extensions are not allowed.',
          });
        }
      }
    }

    const defaultHours = data.defaultBookingHours;
    const maxHours = data.maxBookingHours;
    if (defaultHours !== undefined && maxHours !== undefined && defaultHours > maxHours) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['defaultBookingHours'],
        message: 'Default booking hours must be less than or equal to max booking hours.',
      });
    }
  });

/**
 * GET /api/spots/[id]
 * Returns a single spot by its UUID. Returns 404 if the spot does not exist.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view spot details',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase.from('spots').select('*').eq('id', id).single();

    // PostgREST returns PGRST116 when .single() finds no rows
    if (error?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
        { status: 404 }
      );
    }

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/spots/[id]', error);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Spot access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw error;
    }

    // Fetch media for this spot
    const { data: mediaData } = await supabase
      .from('spot_media')
      .select('*')
      .eq('spot_id', id)
      .order('display_order', { ascending: true });

    const enrichedMediaRows = await enrichSpotMediaRows(
      supabase,
      (mediaData || []) as SpotMediaRow[]
    );

    const response: ApiResponse<Spot> = {
      data: toSpot(data, enrichedMediaRows),
      message: 'Spot retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/spots/[id] error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to retrieve spot', statusCode: 500 },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/spots/[id]
 * Updates a spot. Only the admin owner can update their own spots.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'You must be signed in', statusCode: 401 },
        { status: 401 }
      );
    }

    // Check if user is admin
    if (!isAdminUser(user)) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only admins can update spots', statusCode: 403 },
        { status: 403 }
      );
    }

    const body = await request.json();

    // Validate input
    const validation = updateSpotSchema.safeParse(body);
    if (!validation.success) {
      const fieldErrors = validation.error.flatten().fieldErrors;
      return NextResponse.json(
        {
          error: 'Validation error',
          message: 'Validation failed',
          statusCode: 400,
          fieldErrors,
        },
        { status: 400 }
      );
    }

    // Build update object (only include provided fields)
    const updateData: Record<string, unknown> = {};
    const {
      title,
      location,
      capacity,
      spotType,
      experienceFeatures,
      restrictions,
      allowedBookingMode,
      defaultBookingHours,
      maxBookingHours,
      extensionAllowed,
      extensionTicketCost,
      openFrom,
      openUntil,
      status,
    } = validation.data;

    if (title !== undefined) updateData.title = title;
    if (location !== undefined) updateData.location = location;
    if (capacity !== undefined) updateData.capacity = capacity;
    if (spotType !== undefined) updateData.spot_type = spotType;
    if (experienceFeatures !== undefined) updateData.experience_features = experienceFeatures;
    if (restrictions !== undefined) updateData.restrictions = restrictions;
    if (allowedBookingMode !== undefined) updateData.allowed_booking_mode = allowedBookingMode;
    if (defaultBookingHours !== undefined) updateData.default_booking_hours = defaultBookingHours;
    if (maxBookingHours !== undefined) updateData.max_booking_hours = maxBookingHours;
    if (extensionAllowed !== undefined) updateData.extension_allowed = extensionAllowed;
    if (extensionTicketCost !== undefined) updateData.extension_ticket_cost = extensionTicketCost;
    if (openFrom !== undefined) updateData.open_from = openFrom;
    if (openUntil !== undefined) updateData.open_until = openUntil;
    if (status !== undefined) updateData.status = status;
    updateData.updated_by = user.id;

    const { data, error } = await supabase
      .from('spots')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
          { status: 404 }
        );
      }
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('PATCH /api/spots/[id]', error);
        return NextResponse.json(
          { error: 'Forbidden', message: 'You do not own this spot', statusCode: 403 },
          { status: 403 }
        );
      }
      throw error;
    }

    // Fetch media for this spot
    const { data: mediaData } = await supabase
      .from('spot_media')
      .select('*')
      .eq('spot_id', id)
      .order('display_order', { ascending: true });

    const enrichedMediaRows = await enrichSpotMediaRows(
      supabase,
      (mediaData || []) as SpotMediaRow[]
    );

    const response: ApiResponse<Spot> = {
      data: toSpot(data, enrichedMediaRows),
      message: 'Spot updated successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/spots/[id] error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to update spot', statusCode: 500 },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/spots/[id]
 * Deletes a spot. Only the admin owner can delete their own spots.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized', message: 'You must be signed in', statusCode: 401 },
        { status: 401 }
      );
    }

    // Check if user is admin
    if (!isAdminUser(user)) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'Only admins can delete spots', statusCode: 403 },
        { status: 403 }
      );
    }

    const { error } = await supabase.from('spots').delete().eq('id', id);

    if (error) {
      if (error.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
          { status: 404 }
        );
      }
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('DELETE /api/spots/[id]', error);
        return NextResponse.json(
          { error: 'Forbidden', message: 'You do not own this spot', statusCode: 403 },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<null> = {
      data: null,
      message: 'Spot deleted successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('DELETE /api/spots/[id] error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to delete spot', statusCode: 500 },
      { status: 500 }
    );
  }
}
