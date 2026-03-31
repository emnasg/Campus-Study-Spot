export interface StudentDashboardNavItem {
  label: string;
  href: string;
}

export const studentDashboardNavItems: StudentDashboardNavItem[] = [
  { label: 'Browse Spots', href: '/dashboard' },
  { label: 'My Bookings', href: '/dashboard/my-bookings' },
  { label: 'Booking History', href: '/dashboard/booking-history' },
  { label: 'Plan And Tickets', href: '/dashboard/plan-and-tickets' },
];
