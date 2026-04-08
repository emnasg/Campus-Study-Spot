// =============================================================================
// LANDING PAGE (Home)
// =============================================================================
// This is the main marketing landing page for your SaaS application.
//
// STUDENT: Replace ALL placeholder content with your actual product information:
//   - Hero section: your headline, tagline, and call-to-action
//   - Features section: your product's actual features
//   - Testimonials: real or realistic testimonials
//   - CTA section: your actual conversion messaging
//
// This page uses Server Components by default (no 'use client' directive).
// See /docs/performance.md for when to use Server vs Client Components.
// =============================================================================

import type { Metadata } from 'next';
import Link from 'next/link';
import { Cormorant_Garamond } from 'next/font/google';

const heroDisplay = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600'],
  style: ['italic'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Campus Study Spot Finder — Find the perfect study spot on campus',
  description:
    'Discover the best study spots on campus with Campus Study Spot Finder. Find quiet places, group study areas, and more to enhance your learning experience.',
};

export default function HomePage() {
  return (
    <div>
      {/* ===== HERO SECTION ===== */}
      <section className="px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p
            className={`${heroDisplay.className} text-4xl font-medium tracking-normal text-primary/85 sm:text-5xl lg:text-[4.25rem]`}
          >
            Campus Study Spots
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Find and reserve study spaces without guesswork
          </h1>
          <p className="mt-6 text-lg text-muted-foreground sm:text-xl">
            Campus Study Spot Finder simplifies your study experience. Browse campus study spaces,
            book with transparent rules, manage your bookings, and extend sessions with clear ticket
            pricing — all in one place.
          </p>
          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
            <Link
              href="/signup"
              className="w-full rounded-lg bg-primary px-8 py-3 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto"
            >
              Get Started Free
            </Link>
            <Link
              href="/pricing"
              className="w-full rounded-lg border border-border px-8 py-3 text-center text-sm font-medium text-foreground transition-colors hover:bg-muted sm:w-auto"
            >
              View Pricing
            </Link>
          </div>
        </div>
      </section>

      {/* ===== FEATURES SECTION ===== */}
      {/* STUDENT: Replace these placeholder features with your actual product features */}
      <section className="border-t border-border bg-muted/30 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Campus study spaces made simple
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Clarity, fairness, and reliability in every interaction. Start free, upgrade when you
              need, and extend your sessions with predictable pricing.
            </p>
          </div>

          <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {/* Feature Card 1 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                ⚡
              </div>
              <h3 className="text-lg font-semibold text-foreground">Browse and Book Instantly</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                View available study spots in real time with clear descriptions, rules, and
                restrictions. Find the perfect space for your study session.
              </p>
            </div>

            {/* Feature Card 2 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                🔒
              </div>
              <h3 className="text-lg font-semibold text-foreground">Simple, Transparent Rules</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Know exactly what you&apos;re getting. See booking limits, extension policies, and
                premium features up front. No hidden surprises.
              </p>
            </div>

            {/* Feature Card 3 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                📊
              </div>
              <h3 className="text-lg font-semibold text-foreground">Group Bookings Protected</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Coordinate group study sessions with built-in member approval. Everyone confirms
                they&apos;re coming — no more flaked group bookings.
              </p>
            </div>

            {/* Feature Card 4 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                🤖
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Start Free, Upgrade When Needed
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Access all standard study spots for free. Upgrade to Premium ($40/month) only when
                you need access to premium spots and premium services.
              </p>
            </div>

            {/* Feature Card 5 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                🚀
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Extend Sessions with Predictable Pricing
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Free: extend up to 1 hour. Premium: extend up to 4 hours. Extension costs are set
                per spot and transparent before you confirm.
              </p>
            </div>

            {/* Feature Card 6 */}
            <div className="rounded-xl border border-border bg-background p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                💬
              </div>
              <h3 className="text-lg font-semibold text-foreground">
                Booking History & Easy Management
              </h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Track all your bookings in one place. View your booking status, extension history,
                and upcoming sessions at a glance.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== TESTIMONIALS SECTION ===== */}
      {/* STUDENT: Replace with real or realistic testimonials */}

      {/* <section className="border-t border-border px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <h2 className="text-center text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            What our users are saying
          </h2>

          <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3">

            <div className="rounded-xl border border-border p-8">
              <p className="text-sm text-muted-foreground">
                &ldquo;[Testimonial text — a short, positive quote about how the product helped this
                user achieve their goals.]&rdquo;
              </p>
              <div className="mt-6">
                <p className="text-sm font-semibold text-foreground">[Person Name]</p>
                <p className="text-sm text-muted-foreground">[Job Title], [Company]</p>
              </div>
            </div>


            <div className="rounded-xl border border-border p-8">
              <p className="text-sm text-muted-foreground">
                &ldquo;[Testimonial text — a short, positive quote about how the product helped this
                user achieve their goals.]&rdquo;
              </p>
              <div className="mt-6">
                <p className="text-sm font-semibold text-foreground">[Person Name]</p>
                <p className="text-sm text-muted-foreground">[Job Title], [Company]</p>
              </div>
            </div>


            <div className="rounded-xl border border-border p-8">
              <p className="text-sm text-muted-foreground">
                &ldquo;[Testimonial text — a short, positive quote about how the product helped this
                user achieve their goals.]&rdquo;
              </p>
              <div className="mt-6">
                <p className="text-sm font-semibold text-foreground">[Person Name]</p>
                <p className="text-sm text-muted-foreground">[Job Title], [Company]</p>
              </div>
            </div>
          </div>
        </div>
      </section> */}

      {/* ===== FINAL CTA SECTION ===== */}
      <section className="border-t border-border bg-muted/30 px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ready to find your study space?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Start free today. Browse available spots, book instantly, and manage your study sessions
            without guesswork.
          </p>
          <div className="mt-8">
            <Link
              href="/signup"
              className="inline-block rounded-lg bg-primary px-8 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Get Started Free
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
