import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard | Booking History',
  description: 'Review your completed and past study spot sessions.',
};

export default function BookingHistoryPage(): React.ReactElement {
  return (
    <section aria-labelledby="booking-history-heading">
      <div className="section-shell-soft px-5 py-5 sm:px-6">
        <h1 id="booking-history-heading" className="text-3xl font-bold text-foreground">
          Booking History
        </h1>
        <p className="mt-2 text-muted-foreground">
          See your completed and canceled sessions with clear status details.
        </p>
      </div>

      <div className="section-shell mt-8 p-6">
        <p className="text-sm text-muted-foreground">
          No history yet. Your completed bookings will appear here.
        </p>
      </div>
    </section>
  );
}
