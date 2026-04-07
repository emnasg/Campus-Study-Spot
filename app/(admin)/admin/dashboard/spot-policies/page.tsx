import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import SpotPoliciesView from './SpotPoliciesView';

/**
 * Admin Spot Policies Page
 * Allows admins to manage spot policies (restrictions and premium features).
 */
export default async function SpotPoliciesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect: require authentication
  if (!user) {
    redirect('/login?redirect=/admin/dashboard/spot-policies');
  }

  // Protect: require admin role
  if (!isAdminUser(user)) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Spot Policies</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage restrictions and premium experience features for study spots.
        </p>
      </div>
      <SpotPoliciesView />
    </div>
  );
}
