import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

const ADMIN_VIEW_MODE_KEY = 'campus-admin-view-mode';

export default async function StudentDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const cookieStore = await cookies();
  const isAdminViewingAsStudent = cookieStore.get(ADMIN_VIEW_MODE_KEY)?.value === 'student';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?reason=auth_required');
  }

  if (isAdminUser(user) && !isAdminViewingAsStudent) {
    redirect('/admin/dashboard');
  }

  // Check for active subscription in database
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('student_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  // Also check for the protection cookie (set after checkout completion)
  // This gives the Stripe webhook time to fire and create the subscription in the database.
  // Without this, users get redirected to pricing during the brief window between
  // checkout completion and webhook processing.
  const hasSubscriptionCookie = cookieStore.get('has-subscription')?.value === 'true';

  if (process.env.NODE_ENV === 'development') {
    console.log('[DASHBOARD-LAYOUT] Subscription check:', {
      hasSubscription: !!subscription,
      hasSubscriptionCookie,
      userId: user.id,
      redirecting: !subscription && !hasSubscriptionCookie,
    });
  }

  if (!subscription && !hasSubscriptionCookie) {
    redirect('/pricing?reason=subscription-required');
  }

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl section-shell p-4 sm:p-6">{children}</div>
    </div>
  );
}
