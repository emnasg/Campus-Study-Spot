import { NextRequest, NextResponse } from 'next/server';

import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { toSpotMedia, type SpotMediaRow } from '@/app/api/spots/_spot';
import type { ApiError, ApiResponse, SpotMedia } from '@/types';

/**
 * POST /api/spots/[id]/media/[mid]/set-default
 * Marks one media record as the default media for the specified spot.
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string }> }
): Promise<NextResponse> {
  try {
    const { id: spotId, mid: mediaId } = await params;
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
          message: 'Only admins can set default media',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('id, admin_owner_id')
      .eq('id', spotId)
      .single();

    if (spotError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 } satisfies ApiError,
        { status: 404 }
      );
    }

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('POST /api/spots/[id]/media/[mid]/set-default spot lookup', spotError);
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

    if (spotData.admin_owner_id !== user.id) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'You do not own this spot',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { data: targetMediaData, error: targetMediaError } = await supabase
      .from('spot_media')
      .select('*')
      .eq('spot_id', spotId)
      .eq('id', mediaId)
      .maybeSingle();

    if (targetMediaError) {
      if (isRlsPolicyDenied(targetMediaError)) {
        logRlsPolicyDenied(
          'POST /api/spots/[id]/media/[mid]/set-default media lookup',
          targetMediaError
        );
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Media access blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }

      throw targetMediaError;
    }

    if (!targetMediaData) {
      return NextResponse.json(
        { error: 'Not Found', message: 'Media not found', statusCode: 404 } satisfies ApiError,
        { status: 404 }
      );
    }

    const { data: updatedMedia, error: updateMediaError } = await supabase
      .rpc('set_default_spot_media', {
        p_spot_id: spotId,
        p_media_id: mediaId,
        p_updated_by: user.id,
      })
      .single();

    if (updateMediaError) {
      if (updateMediaError.code === 'PGRST116') {
        return NextResponse.json(
          { error: 'Not Found', message: 'Media not found', statusCode: 404 } satisfies ApiError,
          { status: 404 }
        );
      }

      if (isRlsPolicyDenied(updateMediaError)) {
        logRlsPolicyDenied('POST /api/spots/[id]/media/[mid]/set-default update', updateMediaError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Default media update blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }

      throw updateMediaError;
    }

    const response: ApiResponse<SpotMedia> = {
      data: toSpotMedia(updatedMedia as SpotMediaRow),
      message: 'Default media updated successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/spots/[id]/media/[mid]/set-default error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to set default media',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
