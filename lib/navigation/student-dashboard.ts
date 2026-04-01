export interface StudentDashboardNavItem {
  label: string;
  href: string;
  requiresSubscription?: boolean;
}

export const studentDashboardNavItems: StudentDashboardNavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Browse Spots', href: '/dashboard', requiresSubscription: true },
  { label: 'My Bookings', href: '/dashboard/my-bookings', requiresSubscription: true },
  { label: 'Booking History', href: '/dashboard/booking-history', requiresSubscription: true },
  { label: 'Plan And Tickets', href: '/dashboard/plan-and-tickets', requiresSubscription: true },
  { label: 'Pricing', href: '/pricing' },
];
