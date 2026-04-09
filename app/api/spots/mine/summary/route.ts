import { NextRequest, NextResponse } from 'next/server';
import type { ApiError, ApiResponse, SpotMineSummaryItem } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import { buildImageVariantUrls } from '@/lib/media/cloudinary';
import { toSpot, type SpotMediaRow, type SpotRow } from '../../_spot';

interface BookingSummaryRow {
  spot_id: string;
  booking_type: 'solo' | 'group';
  approved_members_count: number;
  status: 'pending_approval' | 'reserved' | 'in_use' | 'completed' | 'canceled' | 'expired';
}

export async function GET(request: NextRequest) {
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
          message: 'You must be signed in to view spot summaries',
          statusCode: 401,
        } satisfies ApiError,
        { status: 401 }
      );
    }

    if (!isAdminUser(user)) {
      return NextResponse.json(
        {
          error: 'Forbidden',
          message: 'Only admins can view their spot summaries',
          statusCode: 403,
        } satisfies ApiError,
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const statusParams = searchParams.getAll('status');
    const statuses = statusParams
      .flatMap((value) => value.split(','))
      .map((value) => value.trim())
      .filter((value) => value.length > 0);

    let spotQuery = supabase.from('spots').select('*').eq('admin_owner_id', user.id);

    if (statuses.length === 1) {
      spotQuery = spotQuery.eq('status', statuses[0]);
    }

    if (statuses.length > 1) {
      spotQuery = spotQuery.in('status', statuses);
    }

    const { data: spotRows, error: spotError } = await spotQuery.order('created_at', {
      ascending: false,
    });

    if (spotError) {
      throw spotError;
    }

    if (!spotRows || spotRows.length === 0) {
      const emptyResponse: ApiResponse<SpotMineSummaryItem[]> = {
        data: [],
        message: 'Spot summaries retrieved successfully',
      };

      return NextResponse.json(emptyResponse, { status: 200 });
    }

    const spotIds = spotRows.map((spot) => spot.id);

    const { data: mediaRows, error: mediaError } = await supabase
      .from('spot_media')
      .select('*')
      .in('spot_id', spotIds)
      .order('display_order', { ascending: true });

    if (mediaError) {
      throw mediaError;
    }

    const mediaRowsWithUrls = await Promise.all(
      (mediaRows || []).map(async (mediaRow) => {
        if (mediaRow.media_provider === 'cloudinary' && mediaRow.cloudinary_public_id) {
          const variantUrls =
            mediaRow.optimized_variants ?? buildImageVariantUrls(mediaRow.cloudinary_public_id);

          return {
            ...mediaRow,
            signed_url: variantUrls.card.webp,
            optimized_variants: variantUrls,
          } as SpotMediaRow;
        }

        const { data: signedData } = await supabase.storage
          .from('spot-media')
          .createSignedUrl(mediaRow.storage_path, 60 * 60);

        return {
          ...mediaRow,
          signed_url: signedData?.signedUrl,
        } as SpotMediaRow;
      })
    );

    const mediaBySpotId = new Map<string, SpotMediaRow[]>();

    for (const mediaRow of mediaRowsWithUrls) {
      const rows = mediaBySpotId.get(mediaRow.spot_id) ?? [];
      rows.push(mediaRow);
      mediaBySpotId.set(mediaRow.spot_id, rows);
    }

    const { data: bookingRows, error: bookingError } = await supabase
      .from('bookings')
      .select('spot_id, booking_type, approved_members_count, status')
      .in('spot_id', spotIds);

    if (bookingError) {
      throw bookingError;
    }

    const bookingStatsBySpotId = new Map<string, { totalBookings: number; activeUsers: number }>();

    for (const bookingRow of (bookingRows || []) as BookingSummaryRow[]) {
      const existing = bookingStatsBySpotId.get(bookingRow.spot_id) ?? {
        totalBookings: 0,
        activeUsers: 0,
      };

      existing.totalBookings += 1;

      if (bookingRow.status === 'in_use') {
        const participants =
          bookingRow.booking_type === 'group' ? bookingRow.approved_members_count + 1 : 1;
        existing.activeUsers += participants;
      }

      bookingStatsBySpotId.set(bookingRow.spot_id, existing);
    }

    const summaryItems: SpotMineSummaryItem[] = (spotRows as SpotRow[]).map((spotRow) => {
      const mediaForSpot = mediaBySpotId.get(spotRow.id) ?? [];
      const bookingStats = bookingStatsBySpotId.get(spotRow.id) ?? {
        totalBookings: 0,
        activeUsers: 0,
      };

      return {
        spot: toSpot(spotRow, mediaForSpot),
        mediaCount: mediaForSpot.length,
        totalBookings: bookingStats.totalBookings,
        activeUsers: bookingStats.activeUsers,
      };
    });

    const response: ApiResponse<SpotMineSummaryItem[]> = {
      data: summaryItems,
      message: 'Spot summaries retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/spots/mine/summary error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve spot summaries',
        statusCode: 500,
      } satisfies ApiError,
      { status: 500 }
    );
  }
}
