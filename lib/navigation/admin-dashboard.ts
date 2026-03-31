export interface AdminDashboardNavItem {
  label: string;
  href: string;
}

export const adminDashboardNavItems: AdminDashboardNavItem[] = [
  { label: 'Post Spot', href: '/admin/dashboard?view=post-spot' },
  { label: 'My Posted Spots', href: '/admin/dashboard?view=my-posted-spots' },
  { label: 'Spot Policies', href: '/admin/dashboard?view=spot-policies' },
  { label: 'Spot Analytics', href: '/admin/dashboard' },
];
