import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import type { ApiError, ApiResponse } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

interface SyncSubscriptionResponse {
  synced: boolean;
  studentId: string;
  plan: 'premium';
  status: string;
}

export async function POST(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get('session_id');
    if (!sessionId) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Missing required query parameter: session_id',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to sync subscription status',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription'],
    });

    if (session.mode !== 'subscription') {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Checkout session is not a subscription session',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const metadataStudentId = session.metadata?.student_id;
    if (metadataStudentId !== user.id) {
      const errorResponse: ApiError = {
        error: 'Forbidden',
        message: 'Checkout session does not belong to the authenticated user',
        statusCode: 403,
      };
      return NextResponse.json(errorResponse, { status: 403 });
    }

    const providerCustomerId =
      typeof session.customer === 'string' ? session.customer : session.customer?.id;
    const providerSubscriptionId =
      typeof session.subscription === 'string' ? session.subscription : session.subscription?.id;

    if (!providerCustomerId || !providerSubscriptionId) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Checkout session is missing customer or subscription identifiers',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const subscriptionStatus =
      typeof session.subscription === 'string' ? 'active' : session.subscription.status;
    const currentPeriodStart = null;
    const currentPeriodEnd = null;

    const adminSupabase = createServiceClient();
    const { data: existing, error: findError } = await adminSupabase
      .from('subscriptions')
      .select('id')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (findError) {
      console.error('POST /api/subscriptions/sync find error:', findError);
      throw findError;
    }

    if (existing?.id) {
      const { error: updateError } = await adminSupabase
        .from('subscriptions')
        .update({
          plan: 'premium',
          status: subscriptionStatus,
          provider_customer_id: providerCustomerId,
          provider_subscription_id: providerSubscriptionId,
          current_period_start: currentPeriodStart,
          current_period_end: currentPeriodEnd,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id);

      if (updateError) {
        console.error('POST /api/subscriptions/sync update error:', updateError);
        throw updateError;
      }
    } else {
      const { error: insertError } = await adminSupabase.from('subscriptions').insert({
        student_id: user.id,
        plan: 'premium',
        status: subscriptionStatus,
        provider_customer_id: providerCustomerId,
        provider_subscription_id: providerSubscriptionId,
        current_period_start: currentPeriodStart,
        current_period_end: currentPeriodEnd,
      });

      if (insertError) {
        console.error('POST /api/subscriptions/sync insert error:', insertError);
        throw insertError;
      }
    }

    const response: ApiResponse<SyncSubscriptionResponse> = {
      data: {
        synced: true,
        studentId: user.id,
        plan: 'premium',
        status: subscriptionStatus,
      },
      message: 'Subscription synced from checkout session',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/subscriptions/sync error:', error);
    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to sync subscription status',
      statusCode: 500,
    };
    return NextResponse.json(errorResponse, { status: 500 });
  }
}
