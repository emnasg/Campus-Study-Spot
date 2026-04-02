// =============================================================================
// ADMIN DASHBOARD
// =============================================================================
// ⚠️  WARNING: This page is currently COMPLETELY UNPROTECTED.
//
// ANY user can access /admin/dashboard right now. This is intentional in the
// starter template — your team MUST implement proper access control.
//
// STUDENT: Before going to production, you MUST:
//   1. Implement authentication (login/signup flow)
//   2. Add a "role" field to your user model (e.g., 'user' | 'admin')
//   3. Protect this route using middleware.ts (see the stub in the root)
//   4. Verify the user's role in your Server Components and API routes
//   5. Only users with an admin role should EVER reach this page
//
// Client-side checks alone are NOT sufficient for security.
// A malicious user can bypass any client-side protection.
// Always verify roles server-side.
//
// See:
//   - /docs/admin-guide.md for detailed RBAC implementation guidance
//   - middleware.ts for the middleware stub
//   - /docs/ai-usage-policy.md for responsible development practices
// =============================================================================

import type { Metadata } from 'next';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import type { AppRole } from '@/lib/auth/roles';
import { isAdminUser } from '@/lib/auth/roles';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

// DATA TYPES: Typed query result shapes keep rendering logic safe and explicit.
type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: AppRole;
  created_at: string;
};

type SubscriptionRow = {
  student_id: string;
  plan: 'free' | 'premium';
  created_at: string;
};

type TicketBundleRow = {
  id: string;
  platform_price_cents: number;
};

type ActivityItem = {
  id: string;
  icon: string;
  message: string;
  createdAt: string;
};

function formatRelativeTime(dateIso: string): string {
  // DATE FORMAT: Convert timestamps to short relative labels for activity rows.
  const diffMs = Date.now() - new Date(dateIso).getTime();
  const minutes = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function formatDate(dateIso: string): string {
  // DATE FORMAT: Keep table dates consistent and readable.
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(dateIso));
}

function formatCurrencyFromCents(amountCents: number): string {
  // CURRENCY FORMAT: Render monthly revenue using one shared formatter.
  return new Intl.NumberFormat('en-CA', {
    style: 'currency',
    currency: 'CAD',
    maximumFractionDigits: 0,
  }).format(amountCents / 100);
}

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  description: 'Admin-only dashboard for managing the application.',
};

export default async function AdminDashboardPage() {
  // METRICS WINDOW: Build date boundaries used by dashboard metrics.
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  // SERVER DATA ACCESS: Create a Supabase server client for secure fetching.
  const supabase = await createClient();

  // ACCESS CONTROL: Verify authenticated admin before rendering dashboard data.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  if (!isAdminUser(user)) {
    redirect('/dashboard');
  }

  // ROLE MANAGEMENT ACTION: Promote/demote users on the server to prevent client-side tampering.
  const updateUserRole = async (formData: FormData) => {
    'use server';

    // INPUT VALIDATION: Validate form payload before any database write.
    const payloadSchema = z.object({
      userId: z.string().uuid(),
      role: z.enum(['admin', 'user']),
    });

    const parsed = payloadSchema.safeParse({
      userId: formData.get('userId'),
      role: formData.get('role'),
    });

    if (!parsed.success) {
      throw new Error('Invalid role update request.');
    }

    const actionSupabase = await createClient();

    // AUTH CHECK: Re-check caller identity inside the server action context.
    const {
      data: { user: actionUser },
    } = await actionSupabase.auth.getUser();

    if (!actionUser || !isAdminUser(actionUser)) {
      throw new Error('Only admins can change user roles.');
    }

    // SAFETY CHECK: Prevent accidental self-demotion from the admin dashboard.
    if (actionUser.id === parsed.data.userId && parsed.data.role === 'user') {
      throw new Error('You cannot demote your own account from this screen.');
    }

    // =============================================================================
    // AUTH ROLE SYNC (SOURCE OF TRUTH FOR GUARDS)
    // =============================================================================
    // Added to update auth app_metadata.role first, because proxy/page/API
    // authorization currently checks auth metadata via isAdminUser().
    const adminSupabase = createAdminClient();
    const { data: targetUserResult, error: targetUserError } =
      await adminSupabase.auth.admin.getUserById(parsed.data.userId);

    if (targetUserError || !targetUserResult.user) {
      throw new Error(
        `Unable to load target user metadata: ${targetUserError?.message ?? 'User not found.'}`
      );
    }

    const existingAppMetadata =
      targetUserResult.user.app_metadata && typeof targetUserResult.user.app_metadata === 'object'
        ? targetUserResult.user.app_metadata
        : {};

    const previousRoleRaw = existingAppMetadata.role;
    const previousRole: AppRole | null =
      previousRoleRaw === 'admin' || previousRoleRaw === 'user' ? previousRoleRaw : null;

    const { error: updateAuthRoleError } = await adminSupabase.auth.admin.updateUserById(
      parsed.data.userId,
      {
        app_metadata: {
          ...existingAppMetadata,
          role: parsed.data.role,
        },
      }
    );

    if (updateAuthRoleError) {
      throw new Error(`Unable to update auth role: ${updateAuthRoleError.message}`);
    }

    // =============================================================================
    // PROFILE ROLE SYNC (DASHBOARD DISPLAY CONSISTENCY)
    // =============================================================================
    // Added to keep profiles.role aligned with auth metadata so table values
    // and backend authorization do not drift apart.
    const { error: profileRoleSyncError } = await actionSupabase
      .from('profiles')
      .update({ role: parsed.data.role })
      .eq('id', parsed.data.userId);

    if (profileRoleSyncError) {
      // =============================================================================
      // BEST-EFFORT ROLLBACK ON PARTIAL FAILURE
      // =============================================================================
      // Added so a failed profile update does not leave auth role changed while
      // profile role remains stale; this reduces inconsistent authorization state.
      if (previousRole) {
        const { error: rollbackAuthError } = await adminSupabase.auth.admin.updateUserById(
          parsed.data.userId,
          {
            app_metadata: {
              ...existingAppMetadata,
              role: previousRole,
            },
          }
        );

        if (rollbackAuthError) {
          throw new Error(
            `Role sync failed and rollback failed. Profile error: ${profileRoleSyncError.message}. Rollback error: ${rollbackAuthError.message}`
          );
        }

        throw new Error(
          `Unable to update role because profile sync failed: ${profileRoleSyncError.message}. Auth role change was rolled back.`
        );
      }

      throw new Error(
        `Auth role was updated but profile sync failed: ${profileRoleSyncError.message}`
      );
    }

    // CACHE REFRESH: Revalidate dashboard so the table reflects role changes.
    revalidatePath('/admin/dashboard');
  };

  // DATA FETCHING: Load dashboard datasets in parallel to reduce render latency.
  // Each query maps to a visible section: cards, activity feed, or user table.
  const [
    totalUsersResult,
    usersAddedThisWeekResult,
    usersAddedLast30DaysResult,
    activeSessionsResult,
    latestProfilesResult,
    latestBookingsResult,
    latestTicketTransactionsResult,
    ticketBundlesResult,
    monthlyPurchaseTransactionsResult,
  ] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }),
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', sevenDaysAgo),
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', thirtyDaysAgo),
    supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'in_use'),
    supabase
      .from('profiles')
      .select('id, email, full_name, role, created_at')
      .order('created_at', { ascending: false }),
    supabase
      .from('bookings')
      .select('id, student_id, status, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase
      .from('ticket_transactions')
      .select('id, student_id, transaction_type, created_at')
      .order('created_at', { ascending: false })
      .limit(6),
    supabase.from('ticket_bundles').select('id, platform_price_cents'),
    supabase
      .from('ticket_transactions')
      .select('ticket_bundle_id')
      .eq('transaction_type', 'purchase')
      .gte('created_at', startOfCurrentMonth),
  ]);

  // DATA SHAPING: Normalize query results and create lookup maps used by the UI.
  // Maps avoid repeated searches when building feed rows and revenue totals.
  const latestProfiles = (latestProfilesResult.data ?? []) as ProfileRow[];
  const latestBookings = latestBookingsResult.data ?? [];
  const latestTicketTransactions = latestTicketTransactionsResult.data ?? [];

  const displayNameByUserId = new Map(
    latestProfiles.map((profile) => [
      profile.id,
      profile.full_name ?? profile.email ?? 'Unknown user',
    ])
  );

  const ticketBundlePriceById = new Map(
    ((ticketBundlesResult.data ?? []) as TicketBundleRow[]).map((bundle) => [
      bundle.id,
      bundle.platform_price_cents,
    ])
  );

  // METRIC CALCULATION: Calculate monthly revenue from purchases and bundle pricing.
  const monthlyRevenueCents = (monthlyPurchaseTransactionsResult.data ?? []).reduce((sum, row) => {
    const bundleId = row.ticket_bundle_id as string | null;
    if (!bundleId) return sum;
    return sum + (ticketBundlePriceById.get(bundleId) ?? 0);
  }, 0);

  // PLAN LOOKUP: Fetch subscription plans for users shown in the table.
  // We keep only the most recent row per student to display the latest plan state.
  const profileIds = latestProfiles.map((profile) => profile.id);
  let latestSubscriptionByUserId = new Map<string, SubscriptionRow>();

  if (profileIds.length > 0) {
    const { data: subscriptions } = await supabase
      .from('subscriptions')
      .select('student_id, plan, created_at')
      .in('student_id', profileIds)
      .order('created_at', { ascending: false });

    latestSubscriptionByUserId = new Map<string, SubscriptionRow>();
    ((subscriptions ?? []) as SubscriptionRow[]).forEach((subscription) => {
      if (!latestSubscriptionByUserId.has(subscription.student_id)) {
        latestSubscriptionByUserId.set(subscription.student_id, subscription);
      }
    });
  }

  // ACTIVITY FEED: Merge profile, booking, and ticket events into one recent feed.
  // The feed is sorted newest-first and capped so the UI stays compact.
  const activityFeed: ActivityItem[] = [
    ...latestProfiles.slice(0, 4).map((profile) => ({
      id: `profile-${profile.id}`,
      icon: '👤',
      message: `${profile.full_name ?? profile.email ?? 'A user'} joined the platform`,
      createdAt: profile.created_at,
    })),
    ...latestBookings.map((booking) => ({
      id: `booking-${booking.id}`,
      icon: '📅',
      message: `${displayNameByUserId.get(booking.student_id as string) ?? 'A user'} created a ${String(booking.status).replace('_', ' ')} booking`,
      createdAt: String(booking.created_at),
    })),
    ...latestTicketTransactions.map((transaction) => ({
      id: `ticket-transaction-${transaction.id}`,
      icon: '🎟️',
      message: `${displayNameByUserId.get(transaction.student_id as string) ?? 'A user'} logged a ${String(transaction.transaction_type).replace('_', ' ')} ticket transaction`,
      createdAt: String(transaction.created_at),
    })),
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 8);

  // METRIC OUTPUT: Prepare final metric values with safe zero defaults.
  const totalUsers = totalUsersResult.count ?? 0;
  const usersAddedThisWeek = usersAddedThisWeekResult.count ?? 0;
  const usersAddedLast30Days = usersAddedLast30DaysResult.count ?? 0;
  const activeSessions = activeSessionsResult.count ?? 0;

  return (
    <div className="px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* --- Header --- */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="mt-2 text-muted-foreground">Application overview and management tools.</p>
        </div>

        {/* --- Stat Cards --- */}
        {/* METRIC CARDS: Render live admin metrics from Supabase queries. */}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-border bg-background p-6">
            <p className="text-sm font-medium text-muted-foreground">Total Users</p>
            <p className="mt-2 text-3xl font-bold text-foreground">{totalUsers}</p>
            <p className="mt-1 text-xs text-muted-foreground">+{usersAddedThisWeek} this week</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-6">
            <p className="text-sm font-medium text-muted-foreground">Active Sessions</p>
            <p className="mt-2 text-3xl font-bold text-foreground">{activeSessions}</p>
            <p className="mt-1 text-xs text-muted-foreground">Bookings currently in use</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-6">
            <p className="text-sm font-medium text-muted-foreground">Recent Signups</p>
            <p className="mt-2 text-3xl font-bold text-foreground">{usersAddedLast30Days}</p>
            <p className="mt-1 text-xs text-muted-foreground">Last 30 days</p>
          </div>
          <div className="rounded-xl border border-border bg-background p-6">
            <p className="text-sm font-medium text-muted-foreground">Revenue</p>
            <p className="mt-2 text-3xl font-bold text-foreground">
              {formatCurrencyFromCents(monthlyRevenueCents)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">This month</p>
          </div>
        </div>

        {/* --- Recent Activity Feed --- */}
        {/* ACTIVITY SECTION: Render merged recent activity feed using live data. */}
        <div className="mt-8 rounded-xl border border-border bg-background p-6">
          <h2 className="text-xl font-semibold text-foreground">Recent Activity</h2>
          <div className="mt-4 space-y-4">
            {activityFeed.length === 0 ? (
              <p className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
                No recent activity yet.
              </p>
            ) : (
              activityFeed.map((item) => (
                <div key={item.id} className="flex items-center gap-4 rounded-lg bg-muted/50 p-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm">
                    {item.icon}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{item.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* --- Data Table Shell --- */}
        {/* USER TABLE: Render user list from profiles + subscriptions tables. */}
        <div className="mt-8 rounded-xl border border-border bg-background p-6">
          <h2 className="text-xl font-semibold text-foreground">Users</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="pb-3 font-medium text-muted-foreground">Name</th>
                  <th className="pb-3 font-medium text-muted-foreground">Email</th>
                  <th className="pb-3 font-medium text-muted-foreground">Role</th>
                  <th className="pb-3 font-medium text-muted-foreground">Plan</th>
                  <th className="pb-3 font-medium text-muted-foreground">Joined</th>
                  <th className="pb-3 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {latestProfiles.length === 0 ? (
                  <tr>
                    <td className="py-4 text-muted-foreground" colSpan={6}>
                      No users found.
                    </td>
                  </tr>
                ) : (
                  latestProfiles.map((profile, index) => {
                    // ROW STATE: Derive row display state from profile and subscription.
                    const latestSubscription = latestSubscriptionByUserId.get(profile.id);
                    const planLabel = latestSubscription?.plan === 'premium' ? 'Premium' : 'Free';
                    const isAdmin = profile.role === 'admin';
                    const isCurrentUser = profile.id === user.id;
                    const nextRole: 'admin' | 'user' = isAdmin ? 'user' : 'admin';
                    const rowClass =
                      index === latestProfiles.length - 1 ? '' : 'border-b border-border';

                    return (
                      <tr key={profile.id} className={rowClass}>
                        <td className="py-3 text-foreground">
                          {profile.full_name ?? 'Unnamed user'}
                        </td>
                        <td className="py-3 text-muted-foreground">
                          {profile.email ?? 'No email'}
                        </td>
                        <td className="py-3">
                          <span
                            className={
                              isAdmin
                                ? 'rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary'
                                : 'rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'
                            }
                          >
                            {profile.role}
                          </span>
                        </td>
                        <td className="py-3 text-muted-foreground">{planLabel}</td>
                        <td className="py-3 text-muted-foreground">
                          {formatDate(profile.created_at)}
                        </td>
                        <td className="py-3">
                          {isCurrentUser ? (
                            <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                              Current user
                            </span>
                          ) : (
                            <form action={updateUserRole}>
                              {/* FORM PAYLOAD: Hidden fields pass target user and desired role to the server action. */}
                              <input type="hidden" name="userId" value={profile.id} />
                              <input type="hidden" name="role" value={nextRole} />
                              <button
                                type="submit"
                                className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                              >
                                {isAdmin ? 'Demote to user' : 'Promote to admin'}
                              </button>
                            </form>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
