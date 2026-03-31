import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

// Load your Stripe secret key from environment variables
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

// The endpoint secret for webhook signature verification
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!;

// Helper: Update user subscription status in your database
import { createClient } from '@/lib/supabase/server';
import { SubscriptionStatus } from '@/types';

async function updateUserSubscriptionStatus({
  customerId,
  status,
  subscriptionId,
  currentPeriodEnd,
}: {
  customerId: string;
  status: string;
  subscriptionId: string;
  currentPeriodEnd?: number | null;
}) {
  // Map Stripe status to your SubscriptionStatus type
  let mappedStatus: SubscriptionStatus = 'active';
  switch (status) {
    case 'trialing':
    case 'past_due':
    case 'canceled':
    case 'incomplete':
      mappedStatus = status;
      break;
    case 'payment_failed':
      mappedStatus = 'past_due';
      break;
    default:
      mappedStatus = 'active';
  }

  const supabase = await createClient();
  // Find the student by provider_customer_id
  const { data: studentSub, error: findError } = await supabase
    .from('subscriptions')
    .select('id, student_id')
    .eq('provider_customer_id', customerId)
    .maybeSingle();

  if (findError) {
    console.error('Error finding subscription row:', findError);
    return;
  }

  // If not found, you may want to create a new row (for new checkouts)
  if (!studentSub) {
    // You may want to look up the student_id by customerId from the profiles table if needed
    // For now, skip creation if not found
    return;
  }

  const { error: updateError } = await supabase
    .from('subscriptions')
    .update({
      status: mappedStatus,
      provider_subscription_id: subscriptionId,
      current_period_end: currentPeriodEnd ? new Date(currentPeriodEnd * 1000).toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', studentSub.id);

  if (updateError) {
    console.error('Error updating subscription status:', updateError);
  }
}

export async function POST(req: NextRequest) {
  const sig = req.headers.get('stripe-signature');
  if (!sig) {
    return NextResponse.json({ error: 'Missing Stripe signature' }, { status: 400 });
  }

  const buf = await req.arrayBuffer();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(Buffer.from(buf), sig, endpointSecret);
  } catch (err: any) {
    return NextResponse.json(
      { error: `Webhook signature verification failed: ${err.message}` },
      { status: 400 }
    );
  }

  // Handle the event types
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.customer && session.subscription) {
        await updateUserSubscriptionStatus({
          customerId: session.customer as string,
          status: 'active',
          subscriptionId: session.subscription as string,
        });
      }
      break;
    }
    case 'customer.subscription.updated': {
      // Use the raw event data to access current_period_end
      const subscriptionRaw = event.data.object as any;
      await updateUserSubscriptionStatus({
        customerId: subscriptionRaw.customer as string,
        status: subscriptionRaw.status,
        subscriptionId: subscriptionRaw.id,
        currentPeriodEnd:
          typeof subscriptionRaw.current_period_end === 'number'
            ? subscriptionRaw.current_period_end
            : undefined,
      });
      break;
    }
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await updateUserSubscriptionStatus({
        customerId: subscription.customer as string,
        status: 'canceled',
        subscriptionId: subscription.id,
      });
      break;
    }
    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      if (invoice.customer && invoice.lines?.data?.[0]?.subscription) {
        await updateUserSubscriptionStatus({
          customerId: invoice.customer as string,
          status: 'payment_failed',
          subscriptionId: invoice.lines.data[0].subscription as string,
        });
      }
      break;
    }
    default:
      // Unexpected event type
      break;
  }

  // Return a 200 response to acknowledge receipt of the event
  return NextResponse.json({ received: true });
}
