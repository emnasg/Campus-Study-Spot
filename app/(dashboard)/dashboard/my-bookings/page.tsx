import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard | My Bookings',
  description: 'View active and upcoming study spot bookings.',
};

export default function MyBookingsPage(): React.ReactElement {
  return (
    <section aria-labelledby="my-bookings-heading">
      <h1 id="my-bookings-heading" className="text-3xl font-bold text-foreground">
        My Bookings
      </h1>
      <p className="mt-2 text-muted-foreground">
        Track your active and upcoming bookings, including pending approval group sessions.
      </p>

      <div className="mt-8 rounded-xl border border-border bg-background p-6">
        <p className="text-sm text-muted-foreground">
          You do not have any active bookings yet. Browse spots to reserve a study session.
        </p>
      </div>
    </section>
  );
}
