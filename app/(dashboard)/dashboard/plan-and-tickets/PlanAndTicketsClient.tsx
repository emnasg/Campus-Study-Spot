'use client';

import { useEffect, useState } from 'react';
import type { ApiResponse, StudentTicketBalance, Subscription, TicketBundle } from '@/types';

function formatBundleLabel(bundleName: string): string {
  const normalized = bundleName.trim().toLowerCase();
  if (normalized === 'starter bundle') return 'Small Bundle';
  if (normalized === 'pro bundle') return 'Large Bundle';
  return bundleName;
}

export default function PlanAndTicketsClient(): React.ReactElement {
  const [plan, setPlan] = useState<'free' | 'premium'>('free');
  const [ticketsRemaining, setTicketsRemaining] = useState<number>(0);
  const [bundles, setBundles] = useState<TicketBundle[]>([]);
  const [loadingBundleId, setLoadingBundleId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [subscriptionResponse, balanceResponse, bundlesResponse] = await Promise.all([
          fetch('/api/subscriptions', { cache: 'no-store' }),
          fetch('/api/tickets/balances', { cache: 'no-store' }),
          fetch('/api/tickets/bundles', { cache: 'no-store' }),
        ]);

        if (subscriptionResponse.ok) {
          const subscriptionPayload =
            (await subscriptionResponse.json()) as ApiResponse<Subscription | null>;
          setPlan(subscriptionPayload.data?.plan === 'premium' ? 'premium' : 'free');
        }

        if (balanceResponse.ok) {
          const balancePayload =
            (await balanceResponse.json()) as ApiResponse<StudentTicketBalance>;
          setTicketsRemaining(balancePayload.data?.ticketsRemaining ?? 0);
        }

        if (bundlesResponse.ok) {
          const bundlesPayload = (await bundlesResponse.json()) as ApiResponse<TicketBundle[]>;
          setBundles(Array.isArray(bundlesPayload.data) ? bundlesPayload.data : []);
        }
      } catch {
        setNotice('Could not load the latest plan and ticket details right now.');
      }
    })();
  }, []);

  async function handleBundleCheckout(bundleId: string): Promise<void> {
    setLoadingBundleId(bundleId);
    setNotice(null);

    try {
      const response = await fetch('/api/tickets/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundleId }),
      });
      const payload = await response.json();
      const checkoutUrl = payload?.data?.url;

      if (!response.ok || !checkoutUrl) {
        setNotice(
          payload?.message || payload?.error || 'Unable to start checkout for this bundle.'
        );
        return;
      }

      window.location.href = checkoutUrl;
    } catch {
      setNotice('Unable to start checkout for this bundle.');
    } finally {
      setLoadingBundleId(null);
    }
  }

  return (
    <section aria-labelledby="plan-and-tickets-heading">
      <h1
        id="plan-and-tickets-heading"
        className="text-3xl font-bold tracking-tight text-foreground"
      >
        Plan And Tickets
      </h1>
      <p className="mt-2 text-muted-foreground">
        View your current plan, ticket balance, and extension limits before booking changes.
      </p>

      {notice && (
        <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          {notice}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <article className="rounded-xl border border-border bg-background p-6">
          <h2 className="text-lg font-semibold text-foreground">Current Plan</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {plan === 'premium' ? 'Premium plan' : 'Free plan'}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            {plan === 'premium'
              ? 'Booking extensions can run up to 4 hours when tickets are available.'
              : 'Booking extensions can run up to 1 hour when tickets are available.'}
          </p>
        </article>

        <article className="rounded-xl border border-border bg-background p-6">
          <h2 className="text-lg font-semibold text-foreground">Tickets Available</h2>
          <p className="mt-2 text-sm text-muted-foreground">{ticketsRemaining} tickets</p>
        </article>
      </div>

      <div className="mt-8 rounded-xl border border-border bg-background p-6">
        <h2 className="text-lg font-semibold text-foreground">Buy Ticket Bundles</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Both Free and Premium students can purchase ticket bundles.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {bundles.map((bundle) => (
            <article key={bundle.id} className="rounded-lg border border-border bg-muted/20 p-4">
              <h3 className="font-medium text-foreground">
                {formatBundleLabel(bundle.bundleName)}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {bundle.ticketsInBundle} tickets for ${(bundle.platformPriceCents / 100).toFixed(2)}
              </p>
              <button
                type="button"
                onClick={() => void handleBundleCheckout(bundle.id)}
                disabled={loadingBundleId === bundle.id}
                className="mt-3 inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loadingBundleId === bundle.id ? 'Redirecting...' : 'Buy bundle'}
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
