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
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { toSpotMedia } from '../../_spot';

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

    const response: ApiResponse<SpotMedia[]> = {
      data: (mediaData || []).map(toSpotMedia),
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
    const isAdmin = user.user_metadata?.role === 'admin';
    if (!isAdmin) {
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

    // Generate storage path: spot-media/{spot_id}/{uuid}-{filename}
    const uuid = crypto.randomUUID();
    const extension = file.name.split('.').pop() || '';
    const filename = `${uuid}-${file.name}`;
    const storagePath = `${id}/${filename}`;

    // Upload to Supabase Storage
    const arrayBuffer = await file.arrayBuffer();
    const fileBuffer = Buffer.from(arrayBuffer);

    const { data: uploadData, error: uploadError } = await supabase.storage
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

    // Insert media record into database
    const { data: mediaRecord, error: insertError } = await supabase
      .from('spot_media')
      .insert([
        {
          spot_id: id,
          storage_path: storagePath,
          media_type: mediaType,
          display_order: displayOrder,
          uploaded_by: user.id,
        },
      ])
      .select()
      .single();

    if (insertError) {
      // Try to clean up uploaded file if DB insert fails
      await supabase.storage.from('spot-media').remove([storagePath]);
      console.error('Database insert error:', insertError);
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
