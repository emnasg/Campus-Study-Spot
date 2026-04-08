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
import { DataTable, type AdminUserTableRow } from '@/components/ui/data-table';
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

// ROLE MANAGEMENT ACTION: Promote/demote users on the server to prevent client-side tampering.
async function updateUserRole(formData: FormData) {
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
    redirect('/admin/dashboard?roleUpdate=invalid_request');
  }

  const actionSupabase = await createClient();

  // AUTH CHECK: Re-check caller identity inside the server action context.
  const {
    data: { user: actionUser },
  } = await actionSupabase.auth.getUser();

  if (!actionUser) {
    redirect('/admin/dashboard?roleUpdate=auth_required');
  }

  let actingUserIsAdmin = isAdminUser(actionUser);

  if (!actingUserIsAdmin) {
    // AUTH FALLBACK: If metadata role is stale, fallback to the caller's profile role.
    const { data: actingProfile, error: actingProfileError } = await actionSupabase
      .from('profiles')
      .select('role')
      .eq('id', actionUser.id)
      .maybeSingle();

    if (actingProfileError) {
      console.error('[admin/dashboard:updateUserRole] Failed to load acting user profile role', {
        actingUserId: actionUser.id,
        metadataRole: actionUser.app_metadata?.role,
        profileError: actingProfileError.message,
      });
    }

    actingUserIsAdmin = actingProfile?.role === 'admin';
  }

  if (!actingUserIsAdmin) {
    redirect('/admin/dashboard?roleUpdate=not_authorized');
  }

  // SAFETY CHECK: Prevent accidental self-demotion from the admin dashboard.
  if (actionUser.id === parsed.data.userId && parsed.data.role === 'user') {
    redirect('/admin/dashboard?roleUpdate=self_demotion_blocked');
  }

  // =============================================================================
  // AUTH ROLE SYNC (SOURCE OF TRUTH FOR GUARDS)
  // =============================================================================
  const adminSupabase = createAdminClient();
  const { data: targetUserResult, error: targetUserError } =
    await adminSupabase.auth.admin.getUserById(parsed.data.userId);

  if (targetUserError || !targetUserResult.user) {
    console.error('[admin/dashboard:updateUserRole] Unable to load target user metadata', {
      actingUserId: actionUser.id,
      targetUserId: parsed.data.userId,
      targetUserError: targetUserError?.message ?? 'User not found',
    });
    redirect('/admin/dashboard?roleUpdate=target_user_load_failed');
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
    console.error('[admin/dashboard:updateUserRole] Unable to update auth role', {
      actingUserId: actionUser.id,
      targetUserId: parsed.data.userId,
      requestedRole: parsed.data.role,
      error: updateAuthRoleError.message,
    });
    redirect('/admin/dashboard?roleUpdate=auth_role_update_failed');
  }

  // PROFILE ROLE SYNC (DASHBOARD DISPLAY CONSISTENCY)
  const { error: profileRoleSyncError } = await actionSupabase
    .from('profiles')
    .update({ role: parsed.data.role })
    .eq('id', parsed.data.userId);

  if (profileRoleSyncError) {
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
        console.error(
          '[admin/dashboard:updateUserRole] Profile sync and rollback both failed after auth update',
          {
            actingUserId: actionUser.id,
            targetUserId: parsed.data.userId,
            requestedRole: parsed.data.role,
            profileError: profileRoleSyncError.message,
            rollbackError: rollbackAuthError.message,
          }
        );
        redirect('/admin/dashboard?roleUpdate=profile_sync_failed_rollback_failed');
      }

      redirect('/admin/dashboard?roleUpdate=profile_sync_failed');
    }

    console.error(
      '[admin/dashboard:updateUserRole] Profile sync failed after auth role update with no rollback role available',
      {
        actingUserId: actionUser.id,
        targetUserId: parsed.data.userId,
        requestedRole: parsed.data.role,
        profileError: profileRoleSyncError.message,
      }
    );
    redirect('/admin/dashboard?roleUpdate=profile_sync_failed');
  }

  // CACHE REFRESH: Revalidate dashboard so the table reflects role changes.
  revalidatePath('/admin/dashboard');
  redirect('/admin/dashboard?roleUpdate=success');
}

type AdminDashboardPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function AdminDashboardPage({ searchParams }: AdminDashboardPageProps) {
  const awaitedSearchParams = await searchParams;
  const roleUpdateStatus = awaitedSearchParams.roleUpdate;

  const roleUpdateFeedbackByStatus: Record<string, { tone: 'success' | 'error'; message: string }> =
    {
      success: {
        tone: 'success',
        message: 'User role updated successfully.',
      },
      invalid_request: {
        tone: 'error',
        message: 'Unable to update role because the request payload was invalid.',
      },
      auth_required: {
        tone: 'error',
        message: 'Your session expired. Please sign in again and retry.',
      },
      not_authorized: {
        tone: 'error',
        message: 'Only admins can change user roles.',
      },
      self_demotion_blocked: {
        tone: 'error',
        message: 'You cannot demote your own account from this screen.',
      },
      target_user_load_failed: {
        tone: 'error',
        message: 'Unable to load target user metadata. Try again in a moment.',
      },
      auth_role_update_failed: {
        tone: 'error',
        message: 'Unable to update auth role right now. Please try again.',
      },
      profile_sync_failed: {
        tone: 'error',
        message: 'Auth role updated but profile role sync failed. Please contact support.',
      },
      profile_sync_failed_rollback_failed: {
        tone: 'error',
        message: 'Role update failed and rollback also failed. Please contact support immediately.',
      },
    };

  const roleUpdateFeedback = roleUpdateStatus
    ? (roleUpdateFeedbackByStatus[roleUpdateStatus] ?? {
        tone: 'error' as const,
        message: 'Role update failed unexpectedly. Please try again.',
      })
    : null;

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

  const userTableRows: AdminUserTableRow[] = latestProfiles.map((profile) => {
    const latestSubscription = latestSubscriptionByUserId.get(profile.id);

    return {
      id: profile.id,
      name: profile.full_name ?? 'Unnamed user',
      email: profile.email ?? 'No email',
      role: profile.role,
      plan: latestSubscription?.plan === 'premium' ? 'Premium' : 'Free',
      joined: formatDate(profile.created_at),
      isCurrentUser: profile.id === user.id,
    };
  });

  return (
    <div className="px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* --- Header --- */}
        <div>
          <h1 className="text-3xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="mt-2 text-muted-foreground">Application overview and management tools.</p>
        </div>

        {roleUpdateFeedback ? (
          <div
            className={
              roleUpdateFeedback.tone === 'success'
                ? 'mt-4 rounded-lg border border-emerald-300/60 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800'
                : 'mt-4 rounded-lg border border-red-300/60 bg-red-500/10 px-4 py-3 text-sm text-red-800'
            }
            role={roleUpdateFeedback.tone === 'success' ? 'status' : 'alert'}
          >
            {roleUpdateFeedback.message}
          </div>
        ) : null}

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
          <div className="mt-4">
            <DataTable
              tableId="admin-users"
              rows={userTableRows}
              emptyLabel="No users found."
              updateUserRoleAction={updateUserRole}
            />
            {/* Mobile: card list for readable, no-scroll access on small screens. */}
            <div className="space-y-3 md:hidden">
              {latestProfiles.length === 0 ? (
                <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  No users found.
                </p>
              ) : (
                latestProfiles.map((profile) => {
                  const latestSubscription = latestSubscriptionByUserId.get(profile.id);
                  const planLabel = latestSubscription?.plan === 'premium' ? 'Premium' : 'Free';
                  const isAdmin = profile.role === 'admin';
                  const isCurrentUser = profile.id === user.id;
                  const nextRole: 'admin' | 'user' = isAdmin ? 'user' : 'admin';

                  return (
                    <article
                      key={profile.id}
                      className="rounded-lg border border-border bg-muted/20 p-4"
                    >
                      <dl className="space-y-2 text-sm">
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-muted-foreground">Name</dt>
                          <dd className="text-right font-medium text-foreground">
                            {profile.full_name ?? 'Unnamed user'}
                          </dd>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-muted-foreground">Email</dt>
                          <dd className="text-right text-foreground">
                            {profile.email ?? 'No email'}
                          </dd>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-muted-foreground">Role</dt>
                          <dd>
                            <span
                              className={
                                isAdmin
                                  ? 'rounded-full bg-primary/10 px-2 py-1 text-xs font-medium text-primary'
                                  : 'rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground'
                              }
                            >
                              {profile.role}
                            </span>
                          </dd>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-muted-foreground">Plan</dt>
                          <dd className="text-foreground">{planLabel}</dd>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <dt className="text-muted-foreground">Joined</dt>
                          <dd className="text-foreground">{formatDate(profile.created_at)}</dd>
                        </div>
                      </dl>

                      <div className="mt-4">
                        {isCurrentUser ? (
                          <span className="inline-flex rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                            Current user
                          </span>
                        ) : (
                          <form action={updateUserRole}>
                            <input type="hidden" name="userId" value={profile.id} />
                            <input type="hidden" name="role" value={nextRole} />
                            <button
                              type="submit"
                              className="inline-flex h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                            >
                              {isAdmin ? 'Demote to user' : 'Promote to admin'}
                            </button>
                          </form>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Desktop: keep semantic table for scanability. */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Name
                    </th>
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Email
                    </th>
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Role
                    </th>
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Plan
                    </th>
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Joined
                    </th>
                    <th scope="col" className="pb-3 font-medium text-muted-foreground">
                      Actions
                    </th>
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
                                <input type="hidden" name="userId" value={profile.id} />
                                <input type="hidden" name="role" value={nextRole} />
                                <button
                                  type="submit"
                                  className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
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
    </div>
  );
}
