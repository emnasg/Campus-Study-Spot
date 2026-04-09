import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import MyPostedSpotsList from './MyPostedSpotsList';

/**
 * Admin My Posted Spots Page
 * Shows all spots posted by the authenticated admin.
 */
export default async function MyPostedSpotsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect: require authentication
  if (!user) {
    redirect('/login?redirect=/admin/dashboard/my-posted-spots');
  }

  // Protect: require admin role
  if (!isAdminUser(user)) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/admin/dashboard" className="hover:text-foreground">
              Admin Dashboard
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            My Posted Spots
          </li>
        </ol>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">My Posted Spots</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage and view all the study spots you&apos;ve created.
        </p>
      </div>

      <Link
        href="/admin/dashboard"
        className="mb-4 inline-flex text-sm text-muted-foreground hover:text-foreground"
      >
        &larr; Admin Dashboard
      </Link>

      <MyPostedSpotsList />
    </div>
  );
}
