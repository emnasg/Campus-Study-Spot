export interface AdminDashboardNavItem {
  label: string;
  href: string;
}

export const adminDashboardNavItems: AdminDashboardNavItem[] = [
  { label: 'Home', href: '/admin/dashboard' },
  { label: 'Post Spot', href: '/admin/dashboard/post-spot' },
  { label: 'My Posted Spots', href: '/admin/dashboard/my-posted-spots' },
  { label: 'Spot Policies', href: '/admin/dashboard/spot-policies' },
  { label: 'Spot Analytics', href: '/admin/dashboard' },
];
