import type { Metadata } from 'next';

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
      <h1 id="my-bookings-heading" className="text-3xl font-bold tracking-tight text-foreground">
        My Bookings
      </h1>
      <p className="mt-2 text-muted-foreground">
        Track your active and upcoming bookings, including pending approval group sessions.
      </p>

      {selectedSpotId && (
        <div className="mt-6 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-foreground">
          Spot selected: <span className="font-semibold">{selectedSpotId}</span>. Booking setup will
          be added in the next dashboard iteration.
        </div>
      )}

      <div className="mt-8 rounded-xl border border-border bg-background p-6">
        <p className="text-sm text-muted-foreground">
          You do not have any active bookings yet. Browse spots to reserve a study session.
        </p>
      </div>
    </section>
  );
}
