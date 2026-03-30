// =============================================================================
// SUBSCRIPTIONS API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/subscriptions  — Returns the authenticated student's subscription
//
// Students start on the Free plan by default. If no subscription row exists,
// the response data is null (implicit free-plan state).
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextResponse } from 'next/server';
import type { Subscription, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

interface SubscriptionRow {
  id: string;
  student_id: string;
  plan: string;
  status: string;
  provider_customer_id: string | null;
  provider_subscription_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

function toSubscription(row: SubscriptionRow): Subscription {
  return {
    id: row.id,
    studentId: row.student_id,
    plan: row.plan as Subscription['plan'],
    status: row.status as Subscription['status'],
    providerCustomerId: row.provider_customer_id,
    providerSubscriptionId: row.provider_subscription_id,
    currentPeriodStart: row.current_period_start,
    currentPeriodEnd: row.current_period_end,
    canceledAt: row.canceled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * GET /api/subscriptions
 * Returns the authenticated student's current subscription.
 * Returns null data when no subscription row exists (student is on free plan).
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
        message: 'You must be signed in to view your subscription',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/subscriptions', error);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Subscription access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw error;
    }

    const response: ApiResponse<Subscription | null> = {
      data: data ? toSubscription(data) : null,
      message: data ? 'Subscription retrieved successfully' : 'No active subscription (free plan)',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/subscriptions error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve subscription',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
