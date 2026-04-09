import { NextRequest, NextResponse } from 'next/server';
import type { ApiError, ApiResponse } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { deleteCloudinaryAsset } from '@/lib/media/cloudinary';

/**
 * DELETE /api/spots/[id]/media/[mid]
 * Deletes one media record and its storage object for an admin-owned spot.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; mid: string }> }
) {
  try {
    const { id, mid } = await params;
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
          message: 'Only admins can delete media',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('admin_owner_id')
      .eq('id', id)
      .single();

    if (spotError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 } satisfies ApiError,
        { status: 404 }
      );
    }

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('DELETE /api/spots/[id]/media/[mid] spot lookup', spotError);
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

    const { data: mediaData, error: mediaSelectError } = await supabase
      .from('spot_media')
      .select(
        'id, storage_path, media_provider, cloudinary_public_id, is_default_media, media_type'
      )
      .eq('id', mid)
      .eq('spot_id', id)
      .single();

    if (mediaSelectError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Media not found', statusCode: 404 } satisfies ApiError,
        { status: 404 }
      );
    }

    if (mediaSelectError) {
      if (isRlsPolicyDenied(mediaSelectError)) {
        logRlsPolicyDenied('DELETE /api/spots/[id]/media/[mid] media lookup', mediaSelectError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Media access blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw mediaSelectError;
    }

    if (mediaData.media_provider === 'cloudinary' && mediaData.cloudinary_public_id) {
      try {
        await deleteCloudinaryAsset(
          mediaData.cloudinary_public_id,
          mediaData.media_type === 'video' ? 'video' : 'image'
        );
      } catch (cloudinaryError) {
        console.error('Cloudinary delete error:', cloudinaryError);
        return NextResponse.json(
          {
            error: 'Internal Server Error',
            message: 'Failed to delete cloud image',
            statusCode: 500,
          } satisfies ApiError,
          { status: 500 }
        );
      }
    } else {
      const { error: storageError } = await supabase.storage
        .from('spot-media')
        .remove([mediaData.storage_path]);

      if (storageError) {
        console.error('Storage delete error:', storageError);
        return NextResponse.json(
          {
            error: 'Internal Server Error',
            message: 'Failed to delete media file',
            statusCode: 500,
          } satisfies ApiError,
          { status: 500 }
        );
      }
    }

    const { error: mediaDeleteError } = await supabase
      .from('spot_media')
      .delete()
      .eq('id', mid)
      .eq('spot_id', id);

    if (mediaDeleteError) {
      if (isRlsPolicyDenied(mediaDeleteError)) {
        logRlsPolicyDenied('DELETE /api/spots/[id]/media/[mid] delete', mediaDeleteError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Media delete blocked by policy',
            statusCode: 403,
          } satisfies ApiError,
          { status: 403 }
        );
      }
      throw mediaDeleteError;
    }

    if (mediaData.is_default_media) {
      const { data: nextDefaultMedia, error: nextDefaultError } = await supabase
        .from('spot_media')
        .select('id')
        .eq('spot_id', id)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true })
        .limit(1)
        .maybeSingle();

      if (nextDefaultError) {
        if (isRlsPolicyDenied(nextDefaultError)) {
          logRlsPolicyDenied(
            'DELETE /api/spots/[id]/media/[mid] fallback default lookup',
            nextDefaultError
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
        throw nextDefaultError;
      }

      if (nextDefaultMedia) {
        const { error: fallbackDefaultError } = await supabase
          .from('spot_media')
          .update({ is_default_media: true, updated_by: user.id })
          .eq('id', nextDefaultMedia.id)
          .eq('spot_id', id);

        if (fallbackDefaultError) {
          if (isRlsPolicyDenied(fallbackDefaultError)) {
            logRlsPolicyDenied(
              'DELETE /api/spots/[id]/media/[mid] fallback default update',
              fallbackDefaultError
            );
            return NextResponse.json(
              {
                error: 'Forbidden',
                message: 'Default media update blocked by policy',
                statusCode: 403,
              } satisfies ApiError,
              { status: 403 }
            );
          }
          throw fallbackDefaultError;
        }
      }
    }

    const response: ApiResponse<null> = {
      data: null,
      message: 'Media deleted successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('DELETE /api/spots/[id]/media/[mid] error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to delete media',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
