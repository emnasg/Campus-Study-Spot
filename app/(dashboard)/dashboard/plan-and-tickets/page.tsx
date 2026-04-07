import type { Metadata } from 'next';
import PlanAndTicketsClient from './PlanAndTicketsClient';

export const metadata: Metadata = {
  title: 'Dashboard | Plan And Tickets',
  description: 'Manage your plan status and ticket balance for booking extensions.',
};

export default function PlanAndTicketsPage(): React.ReactElement {
  return <PlanAndTicketsClient />;
}
