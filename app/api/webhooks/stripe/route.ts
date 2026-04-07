import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';

// Load your Stripe secret key from environment variables
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

// The endpoint secret for webhook signature verification
const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET!;

// The webhook runs as a server-to-server Stripe request with no user session.
// Using the service-role client so it can bypass RLS and update subscription rows
// that are otherwise restricted to admin writes via the authenticated RLS policies.
import { createServiceClient } from '@/lib/supabase/service';
import { SubscriptionStatus } from '@/types';

interface UpdateSubscriptionInput {
  customerId: string;
  status: string;
  subscriptionId: string;
  currentPeriodEnd?: number | null;
  studentId?: string;
  plan?: 'free' | 'premium';
}

async function updateUserSubscriptionStatus({
  customerId,
  status,
  subscriptionId,
  currentPeriodEnd,
  studentId,
  plan,
}: UpdateSubscriptionInput) {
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

  const supabase = createServiceClient();
  let targetSubscriptionId: string | null = null;
  let resolvedStudentId = studentId ?? null;

  if (resolvedStudentId) {
    const { data: byStudent, error } = await supabase
      .from('subscriptions')
      .select('id, student_id')
      .eq('student_id', resolvedStudentId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error finding subscription by student_id:', error);
      return;
    }

    targetSubscriptionId = byStudent?.id ?? null;
  }

  if (!targetSubscriptionId) {
    const { data: byCustomer, error } = await supabase
      .from('subscriptions')
      .select('id, student_id')
      .eq('provider_customer_id', customerId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error('Error finding subscription by customer_id:', error);
      return;
    }

    targetSubscriptionId = byCustomer?.id ?? null;
    resolvedStudentId = resolvedStudentId ?? byCustomer?.student_id ?? null;
  }

  if (!targetSubscriptionId && !resolvedStudentId) {
    console.warn('Unable to map Stripe event to a student subscription record', {
      customerId,
      subscriptionId,
    });
    return;
  }

  const updatePayload: {
    status: SubscriptionStatus;
    plan?: 'free' | 'premium';
    provider_subscription_id: string;
    provider_customer_id: string;
    current_period_end: string | null;
    updated_at: string;
  } = {
    status: mappedStatus,
    provider_subscription_id: subscriptionId,
    provider_customer_id: customerId,
    current_period_end: currentPeriodEnd ? new Date(currentPeriodEnd * 1000).toISOString() : null,
    updated_at: new Date().toISOString(),
  };

  if (plan) {
    updatePayload.plan = plan;
  }

  let updateError: { message?: string } | null = null;

  if (targetSubscriptionId) {
    const { error } = await supabase
      .from('subscriptions')
      .update(updatePayload)
      .eq('id', targetSubscriptionId);
    updateError = error;
  } else if (resolvedStudentId) {
    const { error } = await supabase.from('subscriptions').insert({
      student_id: resolvedStudentId,
      plan: plan ?? 'premium',
      status: mappedStatus,
      provider_customer_id: customerId,
      provider_subscription_id: subscriptionId,
      current_period_end: currentPeriodEnd ? new Date(currentPeriodEnd * 1000).toISOString() : null,
    });
    updateError = error;
  }

  if (updateError) {
    console.error('Error updating subscription status:', updateError);
    return;
  } else {
    console.log('Successfully updated/inserted subscription', {
      customerId,
      subscriptionId,
      studentId,
      resolvedStudentId,
      plan,
      status: mappedStatus,
    });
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
        const metadata = session.metadata ?? {};
        const studentId = metadata.student_id;
        const plan = metadata.plan === 'premium' ? 'premium' : undefined;
        await updateUserSubscriptionStatus({
          customerId: session.customer as string,
          status: 'active',
          subscriptionId: session.subscription as string,
          studentId,
          plan,
        });
      }
      break;
    }
    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription & {
        current_period_end?: number | null;
      };
      await updateUserSubscriptionStatus({
        customerId: subscription.customer as string,
        status: subscription.status,
        subscriptionId: subscription.id,
        currentPeriodEnd:
          typeof subscription.current_period_end === 'number'
            ? subscription.current_period_end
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
