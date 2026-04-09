import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Profile | Subscription Details',
  description: 'Plan and ticket details are available in Profile settings.',
};

export default function PlanAndTicketsPage(): React.ReactElement {
  redirect('/profile#subscription-details');
}
