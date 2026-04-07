'use client';
// =============================================================================
// PRICING PAGE
// =============================================================================
// Displays pricing tiers for your SaaS product.
//
// STUDENT: Replace ALL placeholder content with your actual pricing:
//   - Update tier names, prices, and features
//   - Wire up the CTA buttons to your payment processing (Stripe, etc.)
//   - See /docs/payments.md for guidance on implementing payments
//
// The upgrade/purchase buttons are currently non-functional placeholders.
// You must implement payment processing as part of your project requirements.
// =============================================================================

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/layout/AuthProvider';
import type { ApiResponse, TicketBundle } from '@/types';

// STUDENT: Update these pricing tiers with your actual plans
const tiers = [
  {
    name: 'Free',
    price: '$0',
    period: '/month',
    description: 'Access all standard study spots on campus.',
    features: [
      'Browse all standard study spots',
      'View real-time spot status and availability',
      'Book study sessions',
      'Manage your bookings and history',
      'Group booking support with member approval',
      'Extend sessions up to 1 hour (ticket cost varies by spot)',
    ],
    cta: 'Get Started Free',
    highlighted: false,
  },
  {
    name: 'Premium',
    price: '$40',
    period: '/month CAD',
    description: 'Unlock premium study spaces and extended session support.',
    features: [
      'Everything in Free',
      'Access all premium study spots',
      'Premium spot features and amenities',
      'Extend sessions up to 4 hours (ticket cost varies by spot)',
      'Priority access to premium spaces',
      'Full booking history and session management',
    ],
    cta: 'Upgrade to Premium',
    highlighted: true,
  },
];

function formatBundleLabel(bundleName: string): string {
  const normalized = bundleName.trim().toLowerCase();
  if (normalized === 'starter bundle') return 'Small Bundle';
  if (normalized === 'pro bundle') return 'Large Bundle';
  return bundleName;
}

export default function PricingPage() {
  const [freeLoading, setFreeLoading] = useState(false);
  const [upgradeLoading, setUpgradeLoading] = useState(false);
  const [ticketCheckoutLoadingId, setTicketCheckoutLoadingId] = useState<string | null>(null);
  const [ticketBundles, setTicketBundles] = useState<TicketBundle[]>([]);
  const [ticketCheckoutMessage, setTicketCheckoutMessage] = useState<string | null>(null);
  const [showPremiumWelcomeModal, setShowPremiumWelcomeModal] = useState(false);
  const { user, subscriptionPlan, refreshSubscription, markPremiumActivated } = useAuth();
  const searchParams = useSearchParams();
  const subscriptionReason = searchParams.get('reason');
  const checkoutStatus = searchParams.get('checkout');
  const checkoutSessionId = searchParams.get('session_id');
  const ticketCheckoutStatus = searchParams.get('ticket_checkout');
  const ticketSessionId = searchParams.get('ticket_session_id');
  const showSubscriptionBanner =
    subscriptionReason === 'subscription-required' ||
    subscriptionReason === 'subscription_required';
  const showCheckoutSuccess = checkoutStatus === 'success';
  const showTicketCheckoutSuccess = ticketCheckoutStatus === 'success';
  const isPremium = subscriptionPlan === 'premium';
  const isFree = subscriptionPlan === 'free';
  const premiumWelcomeKey = user
    ? `campus-study-spots-premium-welcome-last-session:${user.id}`
    : null;

  const clearCheckoutSuccessParam = (): void => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('checkout') || url.searchParams.has('session_id')) {
      url.searchParams.delete('checkout');
      url.searchParams.delete('session_id');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  const clearTicketCheckoutParams = (): void => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('ticket_checkout') || url.searchParams.has('ticket_session_id')) {
      url.searchParams.delete('ticket_checkout');
      url.searchParams.delete('ticket_session_id');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  };

  useEffect(() => {
    if (!user) {
      setTicketBundles([]);
      return;
    }

    (async () => {
      try {
        const response = await fetch('/api/tickets/bundles', { cache: 'no-store' });
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as ApiResponse<TicketBundle[]>;
        setTicketBundles(Array.isArray(payload.data) ? payload.data : []);
      } catch {
        setTicketBundles([]);
      }
    })();
  }, [user]);

  useEffect(() => {
    if (!user || !showTicketCheckoutSuccess || !ticketSessionId) {
      return;
    }

    (async () => {
      try {
        setTicketCheckoutMessage('Payment received. Finalizing your ticket purchase...');
        const response = await fetch(
          `/api/tickets/sync?ticket_session_id=${encodeURIComponent(ticketSessionId)}`,
          { method: 'POST' }
        );

        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          const failureMessage =
            payload?.message ||
            payload?.error ||
            'Ticket payment was received, but sync is still in progress.';
          setTicketCheckoutMessage(failureMessage);
          return;
        }

        const payload = await response.json();
        const ticketsAdded = payload?.data?.ticketsAdded ?? 0;
        const remaining = payload?.data?.balance?.ticketsRemaining;

        if (payload?.data?.alreadyProcessed) {
          setTicketCheckoutMessage(
            typeof remaining === 'number'
              ? `Ticket purchase already synced. Current balance: ${remaining} tickets.`
              : 'Ticket purchase already synced.'
          );
        } else {
          setTicketCheckoutMessage(
            typeof remaining === 'number'
              ? `Ticket purchase successful. Added ${ticketsAdded} tickets. New balance: ${remaining}.`
              : `Ticket purchase successful. Added ${ticketsAdded} tickets.`
          );
        }
      } catch {
        setTicketCheckoutMessage('Ticket payment was received, but sync is still in progress.');
      } finally {
        window.setTimeout(() => {
          clearTicketCheckoutParams();
        }, 500);
      }
    })();
  }, [user, showTicketCheckoutSuccess, ticketSessionId]);

  useEffect(() => {
    if (!user) {
      return;
    }

    if (showCheckoutSuccess) {
      // Activate protection window BEFORE starting any async refresh so the fetch
      // cannot race and overwrite the optimistic premium state.
      if (typeof markPremiumActivated === 'function') {
        markPremiumActivated();
      }
      // Set cookie to protect from redirect while webhook processes.
      // We await this to ensure the cookie is set before navigation.
      (async () => {
        try {
          console.log('[PRICING-PAGE] Setting subscription protection cookie...');
          const response = await fetch('/api/set-subscription-cookie', { method: 'POST' });
          if (response.ok) {
            console.log('[PRICING-PAGE] Subscription cookie set successfully');
          } else {
            console.warn('[PRICING-PAGE] Failed to set cookie, status:', response.status);
          }
        } catch (error) {
          // Silently fail if cookie setting doesn't work - optimistic state will protect
          console.error('[PRICING-PAGE] Error setting cookie:', error);
        }
      })();

      // Fallback sync for cases where Stripe webhook is delayed or not delivered.
      if (checkoutSessionId) {
        (async () => {
          try {
            console.log('[PRICING-PAGE] Syncing subscription from checkout session...');
            const response = await fetch(
              `/api/subscriptions/sync?session_id=${encodeURIComponent(checkoutSessionId)}`,
              { method: 'POST' }
            );

            if (response.ok) {
              console.log('[PRICING-PAGE] Subscription sync completed successfully');
              if (typeof refreshSubscription === 'function') {
                await refreshSubscription();
              }
            } else {
              console.warn('[PRICING-PAGE] Subscription sync failed, status:', response.status);
            }
          } catch (error) {
            console.error('[PRICING-PAGE] Subscription sync error:', error);
          }
        })();
      }
    } else if (typeof refreshSubscription === 'function') {
      void refreshSubscription();
    }

    if (showCheckoutSuccess) {
      let hasSeenWelcome = false;
      if (premiumWelcomeKey) {
        try {
          const lastSeenSessionId = window.localStorage.getItem(premiumWelcomeKey);
          hasSeenWelcome =
            typeof checkoutSessionId === 'string' && checkoutSessionId.length > 0
              ? lastSeenSessionId === checkoutSessionId
              : false;
        } catch {
          hasSeenWelcome = false;
        }
      }

      if (!hasSeenWelcome) {
        setShowPremiumWelcomeModal(true);
        if (premiumWelcomeKey) {
          try {
            if (typeof checkoutSessionId === 'string' && checkoutSessionId.length > 0) {
              window.localStorage.setItem(premiumWelcomeKey, checkoutSessionId);
            }
          } catch {
            // Ignore localStorage write failures.
          }
        }
      } else {
        clearCheckoutSuccessParam();
      }

      const retry1 = window.setTimeout(() => {
        if (typeof refreshSubscription === 'function') {
          console.log('[PRICING-PAGE] Retry 1: checking subscription status...');
          void refreshSubscription();
        }
      }, 1000); // 1s

      const retry2 = window.setTimeout(() => {
        if (typeof refreshSubscription === 'function') {
          console.log('[PRICING-PAGE] Retry 2: checking subscription status...');
          void refreshSubscription();
        }
      }, 2500); // 2.5s

      const retry3 = window.setTimeout(() => {
        if (typeof refreshSubscription === 'function') {
          console.log('[PRICING-PAGE] Retry 3: checking subscription status...');
          void refreshSubscription();
        }
      }, 4000); // 4s

      const retry4 = window.setTimeout(() => {
        if (typeof refreshSubscription === 'function') {
          console.log('[PRICING-PAGE] Retry 4: checking subscription status...');
          void refreshSubscription();
        }
      }, 6000); // 6s

      return () => {
        window.clearTimeout(retry1);
        window.clearTimeout(retry2);
        window.clearTimeout(retry3);
        window.clearTimeout(retry4);
      };
    }
  }, [
    user,
    showCheckoutSuccess,
    checkoutSessionId,
    refreshSubscription,
    markPremiumActivated,
    premiumWelcomeKey,
  ]);

  async function handleUpgrade() {
    if (!user?.email) {
      alert('You must be logged in to upgrade.');
      return;
    }
    setUpgradeLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'premium', email: user.email }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        alert(data.error || 'Failed to create checkout session');
      }
    } catch (err) {
      alert('Error: ' + err);
    } finally {
      setUpgradeLoading(false);
    }
  }

  async function handleFree() {
    setFreeLoading(true);
    try {
      const res = await fetch('/api/subscription/free', { method: 'POST' });
      if (res.ok) {
        window.location.href = '/dashboard';
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to activate Free plan');
      }
    } catch (err) {
      alert('Error: ' + err);
    } finally {
      setFreeLoading(false);
    }
  }

  async function handleTicketCheckout(bundleId: string): Promise<void> {
    if (!user?.email) {
      alert('You must be logged in to purchase ticket bundles.');
      return;
    }

    setTicketCheckoutLoadingId(bundleId);
    setTicketCheckoutMessage(null);

    try {
      const response = await fetch('/api/tickets/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundleId }),
      });

      const payload = await response.json();
      const checkoutUrl = payload?.data?.url;

      if (!response.ok || !checkoutUrl) {
        alert(payload?.message || payload?.error || 'Failed to start ticket checkout');
        return;
      }

      window.location.href = checkoutUrl;
    } catch (error) {
      alert(`Error: ${String(error)}`);
    } finally {
      setTicketCheckoutLoadingId(null);
    }
  }

  return (
    <div className="px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {showSubscriptionBanner && (
          <div className="mb-10 rounded-lg border border-yellow-300 bg-yellow-50 px-6 py-4 text-center text-sm font-medium text-yellow-800 dark:border-yellow-600 dark:bg-yellow-950 dark:text-yellow-300">
            Only subscribed users can book study spots. Choose a plan below to continue.
          </div>
        )}

        {showCheckoutSuccess && (
          <div className="mb-6 rounded-lg border border-emerald-300 bg-emerald-50 px-6 py-4 text-sm font-medium text-emerald-800">
            Payment received. Updating your Premium access now.
          </div>
        )}

        {ticketCheckoutMessage && (
          <div className="mb-6 rounded-lg border border-emerald-300 bg-emerald-50 px-6 py-4 text-sm font-medium text-emerald-800">
            {ticketCheckoutMessage}
          </div>
        )}

        {showPremiumWelcomeModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div
              className="w-full max-w-md rounded-xl border border-border bg-background p-6 shadow-xl"
              role="dialog"
              aria-modal="true"
              aria-label="Premium welcome"
            >
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Welcome to Campus Study Spots Premium!
              </h2>
              <p className="mt-3 text-sm text-muted-foreground">
                Your upgrade was successful. You now have access to Premium study spaces.
              </p>
              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowPremiumWelcomeModal(false);
                    clearCheckoutSuccessParam();
                  }}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* --- Header --- */}
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Simple, transparent pricing
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free with standard study spots. Upgrade to Premium anytime for access to premium
            spaces. Extension tickets have separate pricing based on spot rules.
          </p>
        </div>

        {/* --- Pricing Cards --- */}
        <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`rounded-xl border p-8 ${
                tier.highlighted
                  ? 'border-primary bg-primary/5 shadow-lg'
                  : 'border-border bg-background'
              }`}
            >
              {tier.highlighted && (
                <span className="mb-4 inline-block rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground">
                  Most Popular
                </span>
              )}
              <h3 className="text-xl font-semibold text-foreground">{tier.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{tier.description}</p>

              <div className="mt-6">
                <span className="text-4xl font-bold text-foreground">{tier.price}</span>
                <span className="text-muted-foreground">{tier.period}</span>
              </div>

              <ul className="mt-8 space-y-3">
                {tier.features.map((feature, index) => (
                  <li key={index} className="flex items-start gap-3 text-sm text-muted-foreground">
                    <svg
                      className="mt-0.5 h-5 w-5 shrink-0 text-primary"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={2}
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4.5 12.75l6 6 9-13.5"
                      />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>

              {/* STUDENT: Wire this button to your payment processing.
                  See /docs/payments.md for Stripe integration guidance. */}
              {tier.name === 'Free' ? (
                <button
                  type="button"
                  onClick={freeLoading || isFree || isPremium ? undefined : handleFree}
                  disabled={isFree || isPremium}
                  className={`mt-8 block w-full rounded-lg px-4 py-3 text-center text-sm font-medium transition-colors ${
                    isFree || isPremium
                      ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
                      : 'bg-primary text-primary-foreground hover:bg-primary/90 ' +
                        (freeLoading ? 'opacity-50 pointer-events-none' : '')
                  }`}
                  aria-disabled={freeLoading || isFree || isPremium}
                  tabIndex={freeLoading || isFree || isPremium ? -1 : 0}
                >
                  {freeLoading
                    ? 'Processing...'
                    : isPremium
                      ? 'You are currently on Premium'
                      : isFree
                        ? 'Enjoy your free subscription!'
                        : tier.cta}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={upgradeLoading || isPremium ? undefined : handleUpgrade}
                  disabled={isPremium}
                  className={`mt-8 block w-full rounded-lg px-4 py-3 text-center text-sm font-medium transition-colors ${
                    isPremium
                      ? 'bg-muted text-muted-foreground cursor-not-allowed opacity-60'
                      : 'bg-primary text-primary-foreground hover:bg-primary/90'
                  } ${upgradeLoading ? 'opacity-50 pointer-events-none' : ''}`}
                  aria-disabled={upgradeLoading || isPremium}
                  tabIndex={upgradeLoading || isPremium ? -1 : 0}
                >
                  {upgradeLoading ? 'Redirecting...' : isPremium ? 'Premium is active' : tier.cta}
                </button>
              )}
            </div>
          ))}
        </div>

        {/* --- Extension Tickets Section --- */}
        <div className="mt-20 rounded-xl border border-border bg-muted/30 p-8 sm:p-12">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Extension Tickets</h2>
          <p className="mt-4 text-lg text-muted-foreground">
            In addition to your plan, you can extend any eligible booking using extension tickets.
            Ticket costs vary by spot and are always shown before you confirm.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-foreground">Free Plan</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Extend active sessions up to <strong>1 hour</strong> using tickets on spots that
                allow extensions.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Premium Plan</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Extend active sessions up to <strong>4 hours</strong> using tickets on spots that
                allow extensions.
              </p>
            </div>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            Extension ticket pricing is set per spot by campus admins. You&apos;ll see the exact
            cost before confirming any extension.
          </p>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {ticketBundles.map((bundle) => (
              <article
                key={bundle.id}
                className="rounded-xl border border-border bg-background p-5"
                aria-label={`${formatBundleLabel(bundle.bundleName)} ticket bundle`}
              >
                <h3 className="text-base font-semibold text-foreground">
                  {formatBundleLabel(bundle.bundleName)}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {bundle.ticketsInBundle} tickets for $
                  {(bundle.platformPriceCents / 100).toFixed(2)}
                </p>
                <button
                  type="button"
                  onClick={() => void handleTicketCheckout(bundle.id)}
                  disabled={ticketCheckoutLoadingId === bundle.id || !user}
                  className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {ticketCheckoutLoadingId === bundle.id ? 'Redirecting...' : 'Buy bundle'}
                </button>
              </article>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
