// =============================================================================
// SPOT MEDIA API ROUTE
// =============================================================================
// Endpoints:
//   GET    /api/spots/[id]/media      — List media for a spot
//   POST   /api/spots/[id]/media      — Upload media for a spot (admin owner only)
//   DELETE /api/spots/[id]/media/[mid] — Delete media (admin owner only)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { SpotMedia, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import {
  buildCloudinaryVideoThumbnailUrl,
  buildCloudinaryVideoUrl,
  buildImageVariantUrls,
  deleteCloudinaryAsset,
  deleteCloudinaryImage,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
  uploadVideoToCloudinary,
} from '@/lib/media/cloudinary';
import { toSpotMedia, type SpotMediaRow } from '../../_spot';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm'];
const ALL_ALLOWED_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

/**
 * GET /api/spots/[id]/media
 * Lists all media for a spot, ordered by display_order.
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
      return NextResponse.json(
        { error: 'Unauthorized', message: 'You must be signed in', statusCode: 401 },
        { status: 401 }
      );
    }

    // Verify spot exists
    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('id')
      .eq('id', id)
      .single();

    if (spotError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
        { status: 404 }
      );
    }

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('GET /api/spots/[id]/media', spotError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Spot access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw spotError;
    }

    if (!spotData) {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
        { status: 404 }
      );
    }

    const { data: mediaData, error: mediaError } = await supabase
      .from('spot_media')
      .select('*')
      .eq('spot_id', id)
      .order('display_order', { ascending: true });

    if (mediaError) {
      throw mediaError;
    }

    const mediaRows = mediaData || [];
    const signedUrlRows = await Promise.all(
      mediaRows.map(async (mediaRow) => {
        if (mediaRow.media_provider === 'cloudinary' && mediaRow.cloudinary_public_id) {
          if (mediaRow.media_type === 'video') {
            return {
              ...mediaRow,
              signed_url: buildCloudinaryVideoUrl(mediaRow.cloudinary_public_id),
              video_thumbnail_url:
                mediaRow.video_thumbnail_url ??
                buildCloudinaryVideoThumbnailUrl(mediaRow.cloudinary_public_id),
            };
          }

          const variantUrls =
            mediaRow.optimized_variants ?? buildImageVariantUrls(mediaRow.cloudinary_public_id);

          return {
            ...mediaRow,
            signed_url: variantUrls.card.webp,
            optimized_variants: variantUrls,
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

    const response: ApiResponse<SpotMedia[]> = {
      data: signedUrlRows.map(toSpotMedia),
      message: 'Media retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/spots/[id]/media error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to retrieve media', statusCode: 500 },
      { status: 500 }
    );
  }
}

/**
 * POST /api/spots/[id]/media
 * Uploads a media file for a spot. Requires multipart form data with 'file' and 'displayOrder' fields.
 * Only the spot's admin owner can upload media.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
        { error: 'Forbidden', message: 'Only admins can upload media', statusCode: 403 },
        { status: 403 }
      );
    }

    // Verify spot exists and user owns it
    const { data: spotData, error: spotError } = await supabase
      .from('spots')
      .select('id, admin_owner_id')
      .eq('id', id)
      .single();

    if (spotError?.code === 'PGRST116') {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
        { status: 404 }
      );
    }

    if (spotError) {
      if (isRlsPolicyDenied(spotError)) {
        logRlsPolicyDenied('POST /api/spots/[id]/media', spotError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Spot access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw spotError;
    }

    if (!spotData) {
      return NextResponse.json(
        { error: 'Not Found', message: 'Spot not found', statusCode: 404 },
        { status: 404 }
      );
    }

    if (spotData.admin_owner_id !== user.id) {
      return NextResponse.json(
        { error: 'Forbidden', message: 'You do not own this spot', statusCode: 403 },
        { status: 403 }
      );
    }

    // Parse multipart form data
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const displayOrderStr = formData.get('displayOrder') as string | null;

    if (!file) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Missing file', statusCode: 400 },
        { status: 400 }
      );
    }

    const displayOrder = displayOrderStr ? parseInt(displayOrderStr, 10) : 0;
    if (Number.isNaN(displayOrder)) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'Invalid displayOrder', statusCode: 400 },
        { status: 400 }
      );
    }

    // Validate file type
    if (!ALL_ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Invalid file type. Allowed: jpg, png, webp, mp4, webm',
          statusCode: 400,
        },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'Bad Request', message: 'File too large (max 50 MB)', statusCode: 400 },
        { status: 400 }
      );
    }

    // Determine media type
    const mediaType = ALLOWED_IMAGE_TYPES.includes(file.type) ? 'image' : 'video';

    // Read file buffer once for either storage provider branch.
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    let mediaRecord: SpotMediaRow | null = null;

    const { data: defaultMediaRow, error: defaultMediaError } = await supabase
      .from('spot_media')
      .select('id')
      .eq('spot_id', id)
      .eq('is_default_media', true)
      .maybeSingle();

    if (defaultMediaError) {
      if (isRlsPolicyDenied(defaultMediaError)) {
        logRlsPolicyDenied('POST /api/spots/[id]/media (default media lookup)', defaultMediaError);
        return NextResponse.json(
          { error: 'Forbidden', message: 'Media access blocked by policy', statusCode: 403 },
          { status: 403 }
        );
      }
      throw defaultMediaError;
    }

    const shouldSetAsDefault = !defaultMediaRow;

    if (mediaType === 'image' && isCloudinaryConfigured()) {
      const cloudinaryImage = await uploadImageToCloudinary({
        buffer: fileBuffer,
        spotId: id,
        originalFilename: file.name,
      });

      const insertResult = await supabase
        .from('spot_media')
        .insert([
          {
            spot_id: id,
            storage_path: `cloudinary/${cloudinaryImage.publicId}`,
            media_provider: 'cloudinary',
            cloudinary_public_id: cloudinaryImage.publicId,
            optimized_variants: cloudinaryImage.variants,
            video_thumbnail_url: null,
            media_type: mediaType,
            is_default_media: shouldSetAsDefault,
            display_order: displayOrder,
            uploaded_by: user.id,
            updated_by: user.id,
          },
        ])
        .select()
        .single();

      mediaRecord = insertResult.data as SpotMediaRow;

      if (insertResult.error) {
        try {
          await deleteCloudinaryImage(cloudinaryImage.publicId);
        } catch (cleanupError) {
          console.error('Cloudinary cleanup error after failed metadata insert:', cleanupError);
        }
        console.error('Database insert error:', insertResult.error);
        return NextResponse.json(
          {
            error: 'Internal Server Error',
            message: 'Failed to save cloud image metadata',
            statusCode: 500,
          },
          { status: 500 }
        );
      }
    } else if (mediaType === 'video' && isCloudinaryConfigured()) {
      const cloudinaryVideo = await uploadVideoToCloudinary({
        buffer: fileBuffer,
        spotId: id,
        originalFilename: file.name,
      });

      const insertResult = await supabase
        .from('spot_media')
        .insert([
          {
            spot_id: id,
            storage_path: `cloudinary/${cloudinaryVideo.publicId}`,
            media_provider: 'cloudinary',
            cloudinary_public_id: cloudinaryVideo.publicId,
            optimized_variants: null,
            video_thumbnail_url: cloudinaryVideo.thumbnailUrl,
            media_type: mediaType,
            is_default_media: shouldSetAsDefault,
            display_order: displayOrder,
            uploaded_by: user.id,
            updated_by: user.id,
          },
        ])
        .select()
        .single();

      mediaRecord = insertResult.data as SpotMediaRow;

      if (insertResult.error) {
        try {
          await deleteCloudinaryAsset(cloudinaryVideo.publicId, 'video');
        } catch (cleanupError) {
          console.error(
            'Cloudinary cleanup error after failed video metadata insert:',
            cleanupError
          );
        }
        console.error('Database insert error:', insertResult.error);
        return NextResponse.json(
          {
            error: 'Internal Server Error',
            message: 'Failed to save cloud video metadata',
            statusCode: 500,
          },
          { status: 500 }
        );
      }
    } else {
      // Generate storage path: spot-media/{spot_id}/{uuid}-{filename}
      const uuid = crypto.randomUUID();
      const filename = `${uuid}-${file.name}`;
      const storagePath = `${id}/${filename}`;

      const { error: uploadError } = await supabase.storage
        .from('spot-media')
        .upload(storagePath, fileBuffer, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        return NextResponse.json(
          { error: 'Internal Server Error', message: 'Failed to upload file', statusCode: 500 },
          { status: 500 }
        );
      }

      const insertResult = await supabase
        .from('spot_media')
        .insert([
          {
            spot_id: id,
            storage_path: storagePath,
            media_provider: 'supabase',
            cloudinary_public_id: null,
            optimized_variants: null,
            video_thumbnail_url: null,
            media_type: mediaType,
            is_default_media: shouldSetAsDefault,
            display_order: displayOrder,
            uploaded_by: user.id,
            updated_by: user.id,
          },
        ])
        .select()
        .single();

      mediaRecord = insertResult.data as SpotMediaRow;

      if (insertResult.error) {
        await supabase.storage.from('spot-media').remove([storagePath]);
        console.error('Database insert error:', insertResult.error);
        return NextResponse.json(
          {
            error: 'Internal Server Error',
            message: 'Failed to save media record',
            statusCode: 500,
          },
          { status: 500 }
        );
      }
    }

    if (!mediaRecord) {
      return NextResponse.json(
        { error: 'Internal Server Error', message: 'Failed to save media record', statusCode: 500 },
        { status: 500 }
      );
    }

    const response: ApiResponse<SpotMedia> = {
      data: toSpotMedia(mediaRecord),
      message: 'Media uploaded successfully',
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('POST /api/spots/[id]/media error:', error);
    return NextResponse.json(
      { error: 'Internal Server Error', message: 'Failed to upload media', statusCode: 500 },
      { status: 500 }
    );
  }
}
