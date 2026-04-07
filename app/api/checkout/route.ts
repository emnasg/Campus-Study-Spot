import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createClient } from '@/lib/supabase/server';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  // apiVersion: '2023-10-16', // removed to fix type error
});

export async function POST(req: NextRequest) {
  try {
    const { plan, email } = await req.json();
    if (!plan || !email) {
      return NextResponse.json({ error: 'Missing plan or email' }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Map plan to Stripe price ID (replace with your actual price IDs)
    const priceId = plan === 'premium' ? process.env.STRIPE_PREMIUM_PRICE_ID : null;
    if (!priceId) {
      return NextResponse.json({ error: 'Invalid plan selected' }, { status: 400 });
    }

    const { data: currentSubscription } = await supabase
      .from('subscriptions')
      .select('provider_customer_id')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const appBaseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? req.nextUrl.origin;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      ...(currentSubscription?.provider_customer_id
        ? { customer: currentSubscription.provider_customer_id }
        : { customer_email: email }),
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${appBaseUrl}/pricing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appBaseUrl}/pricing?checkout=cancel`,
      metadata: {
        student_id: user.id,
        plan: 'premium',
      },
    });

    return NextResponse.json({ url: session.url });
  } catch (error: any) {
    console.error('Stripe Checkout error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
