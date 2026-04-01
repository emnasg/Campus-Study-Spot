// =============================================================================
// DASHBOARD PAGE
// =============================================================================
// This is the main authenticated user dashboard.
//
// STUDENT: This page is currently accessible to everyone — there is NO
// authentication or route protection implemented.
//
// What you need to do:
//   1. Implement authentication (see your chosen auth provider's docs)
//   2. Protect this route so only authenticated users can access it
//   3. Replace placeholder data with real data from your database
//   4. Build out the dashboard features your product needs
//
// See /docs/admin-guide.md for route protection guidance and middleware.ts
// for where to implement auth checks.
// =============================================================================

import type { Metadata } from 'next';
import SpotListSurface from './SpotListSurface';

export const metadata: Metadata = {
  title: 'Dashboard | Browse Spots',
  description: 'Browse available standard and premium campus study spots.',
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const awaited = await searchParams;
  const reason = awaited.reason;

  return (
    <div>
      <div>
        <h1 className="text-3xl font-bold text-foreground">Browse Spots</h1>
        <p className="mt-2 text-muted-foreground">
          Discover standard and premium study spaces with clear status, restrictions, and feature
          tags.
        </p>
      </div>

      {reason === 'admin_required' && (
        <div className="mt-6 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
          Admin access required. You have been redirected to the student dashboard.
        </div>
      )}

      <div className="mt-8">
        <SpotListSurface />
      </div>
    </div>
  );
}
