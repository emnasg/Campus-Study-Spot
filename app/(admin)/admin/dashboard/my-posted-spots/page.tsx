import { redirect } from 'next/navigation';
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
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">My Posted Spots</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage and view all the study spots you&apos;ve created.
        </p>
      </div>
      <MyPostedSpotsList />
    </div>
  );
}
