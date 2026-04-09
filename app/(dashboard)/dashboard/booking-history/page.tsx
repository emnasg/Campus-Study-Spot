import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Dashboard | My Bookings',
  description: 'Booking history is available in My Bookings.',
};

export default function BookingHistoryPage(): React.ReactElement {
  redirect('/dashboard/my-bookings');
}
