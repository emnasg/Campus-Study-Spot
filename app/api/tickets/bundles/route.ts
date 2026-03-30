// =============================================================================
// TICKET BUNDLES API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/tickets/bundles  — Returns all active ticket bundles for purchase
//
// Ticket bundle pricing is set by the platform (not individual admins).
// Students purchase bundles to top up their ticket balance for booking extensions.
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextResponse } from 'next/server';
import type { TicketBundle, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

interface TicketBundleRow {
  id: string;
  bundle_name: string;
  tickets_in_bundle: number;
  platform_price_cents: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

function toTicketBundle(row: TicketBundleRow): TicketBundle {
  return {
    id: row.id,
    bundleName: row.bundle_name,
    ticketsInBundle: row.tickets_in_bundle,
    platformPriceCents: row.platform_price_cents,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/tickets/bundles
 * Returns all active ticket bundles available for purchase.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view ticket bundles',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase
      .from('ticket_bundles')
      .select('*')
      .eq('is_active', true)
      .order('platform_price_cents', { ascending: true });

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/tickets/bundles', error);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket bundle access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<TicketBundle[]> = {
      data: (data ?? []).map(toTicketBundle),
      message: 'Ticket bundles retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/tickets/bundles error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve ticket bundles',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
