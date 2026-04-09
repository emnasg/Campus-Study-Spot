// =============================================================================
// GLOBAL LOADING STATE
// =============================================================================
// This loading component is shown automatically by Next.js while a route
// segment is loading. It uses React Suspense under the hood.
//
// How it works:
//   - Next.js wraps your page in a <Suspense> boundary with this as the fallback
//   - While the page component is loading (data fetching, etc.), this is shown
//   - Once the page is ready, Next.js swaps this out for the actual content
//
// STUDENT: You can also create route-specific loading states by adding a
// loading.tsx file in any route segment directory. For example:
//   - app/(dashboard)/dashboard/loading.tsx — loading state for the dashboard
//   - app/(admin)/admin/dashboard/loading.tsx — loading state for admin
//
// See Next.js docs: https://nextjs.org/docs/app/building-your-application/routing/loading-ui-and-streaming
// =============================================================================

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-6 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-5 w-[32rem] max-w-full" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-28" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-16" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-20" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-24" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-8 w-14" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </CardHeader>
        <CardContent className="space-y-3">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
