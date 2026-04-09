import type { Metadata } from 'next';
import Link from 'next/link';
import MyBookingsPanel from './MyBookingsPanel';

export const metadata: Metadata = {
  title: 'Dashboard | My Bookings',
  description: 'View and manage active and upcoming study spot bookings.',
};

export default async function MyBookingsPage(): Promise<React.ReactElement> {
  return (
    <section aria-labelledby="my-bookings-heading">
      <div className="section-shell-soft px-5 py-5 sm:px-6">
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <li>
              <Link href="/dashboard" className="hover:text-foreground">
                Dashboard
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              My Bookings
            </li>
          </ol>
        </nav>

        <h1 id="my-bookings-heading" className="text-3xl font-bold tracking-tight text-foreground">
          My Bookings
        </h1>
        <p className="mt-2 text-muted-foreground">
          Track active and upcoming bookings, including pending approval group sessions.
        </p>
      </div>

      <MyBookingsPanel />
    </section>
  );
}
