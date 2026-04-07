import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { z } from 'zod';
import type { ApiError, ApiResponse } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

const checkoutTicketSchema = z.object({
  bundleId: z.string().uuid('bundleId must be a valid UUID'),
});

interface TicketBundleRow {
  id: string;
  bundle_name: string;
  tickets_in_bundle: number;
  platform_price_cents: number;
  is_active: boolean;
}

interface CheckoutResponse {
  url: string;
}

function resolveTicketPriceId(bundle: TicketBundleRow): string | null {
  const smallPriceId = process.env.STRIPE_TICKET_SMALL_PRICE_ID;
  const largePriceId = process.env.STRIPE_TICKET_LARGE_PRICE_ID;

  if (bundle.tickets_in_bundle === 10) {
    return smallPriceId ?? null;
  }

  if (bundle.tickets_in_bundle === 25) {
    return largePriceId ?? null;
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to purchase ticket bundles',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Invalid request body',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const validation = checkoutTicketSchema.safeParse(payload);
    if (!validation.success) {
      const fieldErrors: Record<string, string[]> = {};
      validation.error.issues.forEach((err) => {
        const path = err.path.join('.');
        if (!fieldErrors[path]) fieldErrors[path] = [];
        fieldErrors[path].push(err.message);
      });

      const errorResponse: ApiError = {
        error: 'Validation Error',
        message: 'Invalid checkout request',
        statusCode: 400,
        fieldErrors,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const { bundleId } = validation.data;

    const { data: bundleData, error: bundleError } = await supabase
      .from('ticket_bundles')
      .select('*')
      .eq('id', bundleId)
      .maybeSingle();

    if (bundleError) {
      if (isRlsPolicyDenied(bundleError)) {
        logRlsPolicyDenied('POST /api/tickets/checkout (bundle lookup)', bundleError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket bundle access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw bundleError;
    }

    if (!bundleData) {
      const errorResponse: ApiError = {
        error: 'Not Found',
        message: 'Ticket bundle not found',
        statusCode: 404,
      };
      return NextResponse.json(errorResponse, { status: 404 });
    }

    const bundle = bundleData as TicketBundleRow;
    if (!bundle.is_active) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'This ticket bundle is no longer available for purchase',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const priceId = resolveTicketPriceId(bundle);
    if (!priceId) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'No Stripe price configured for this ticket bundle',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const { data: subscriptionData } = await supabase
      .from('subscriptions')
      .select('provider_customer_id')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const appBaseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? request.nextUrl.origin;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      ...(subscriptionData?.provider_customer_id
        ? { customer: subscriptionData.provider_customer_id }
        : { customer_email: user.email ?? undefined }),
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${appBaseUrl}/pricing?ticket_checkout=success&ticket_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appBaseUrl}/pricing?ticket_checkout=cancel`,
      metadata: {
        student_id: user.id,
        bundle_id: bundle.id,
        purchase_type: 'ticket_bundle',
      },
    });

    if (!session.url) {
      throw new Error('Stripe Checkout did not return a URL');
    }

    const response: ApiResponse<CheckoutResponse> = {
      data: { url: session.url },
      message: 'Ticket checkout session created successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/tickets/checkout error:', error);
    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to create ticket checkout session',
      statusCode: 500,
    };
    return NextResponse.json(errorResponse, { status: 500 });
  }
}
