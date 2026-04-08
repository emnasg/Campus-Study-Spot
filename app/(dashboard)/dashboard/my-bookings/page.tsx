import type { Metadata } from 'next';
import MyBookingsClient from './MyBookingsClient';

import MyBookingsPanel from './MyBookingsPanel';

export const metadata: Metadata = {
  title: 'Dashboard | My Bookings',
  description: 'View active and upcoming study spot bookings.',
};

export default async function MyBookingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}): Promise<React.ReactElement> {
  const awaited = await searchParams;
  const selectedSpotId = awaited.spotId;

  return (
    <section aria-labelledby="my-bookings-heading">
      <div className="section-shell-soft px-5 py-5 sm:px-6">
        <h1 id="my-bookings-heading" className="text-3xl font-bold tracking-tight text-foreground">
          My Bookings
        </h1>
        <p className="mt-2 text-muted-foreground">
          Track your active and upcoming bookings, including pending approval group sessions.
        </p>
      </div>

      <MyBookingsPanel selectedSpotId={selectedSpotId} />
    </section>
  );
}
