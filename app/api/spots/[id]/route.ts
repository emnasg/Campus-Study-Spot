// =============================================================================
// SPOT DETAIL API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/spots/[id]  — Returns a single spot by ID (requires auth)
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { Spot, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { toSpot } from '../_spot';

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

    const response: ApiResponse<Spot> = {
      data: toSpot(data),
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
