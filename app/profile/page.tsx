// =============================================================================
// PROFILE PAGE
// =============================================================================
// User account settings and profile information.
//
// STUDENT: This page is currently accessible to everyone — there is NO
// authentication or route protection implemented.
//
// What you need to do:
//   1. Implement authentication and protect this route
//   2. Load the user's actual profile data from your database
//   3. Wire up the form to update user profile information
//   4. Implement the subscription status section with real data
//   5. Connect the "Upgrade" button to your payment flow
//
// See /docs/payments.md for subscription and premium tier guidance.
// =============================================================================

import type { Metadata } from 'next';
import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export const metadata: Metadata = {
  title: 'Profile',
  description: 'Manage your account settings and profile.',
};

const ALLOWED_AVATAR_MIME_TYPES = new Set<string>(['image/jpeg', 'image/png', 'image/webp']);

const AVATAR_EXTENSION_BY_MIME_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

async function uploadProfileAvatar(formData: FormData): Promise<void> {
  'use server';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const avatarFile = formData.get('avatar');
  if (!(avatarFile instanceof File) || avatarFile.size === 0) {
    redirect('/profile?avatarUpdate=missing');
  }

  if (!ALLOWED_AVATAR_MIME_TYPES.has(avatarFile.type)) {
    redirect('/profile?avatarUpdate=invalid_type');
  }

  if (avatarFile.size > 2 * 1024 * 1024) {
    redirect('/profile?avatarUpdate=too_large');
  }

  const extension = AVATAR_EXTENSION_BY_MIME_TYPE[avatarFile.type] ?? 'png';
  const storagePath = `${user.id}/avatar.${extension}`;
  const avatarBuffer = await avatarFile.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from('profile-avatars')
    .upload(storagePath, avatarBuffer, {
      upsert: true,
      contentType: avatarFile.type,
      cacheControl: '3600',
    });

  if (uploadError) {
    redirect('/profile?avatarUpdate=upload_failed');
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from('profile-avatars').getPublicUrl(storagePath);

  const { error: profileUpdateError } = await supabase
    .from('profiles')
    .update({ avatar_url: publicUrl })
    .eq('id', user.id);

  if (profileUpdateError) {
    redirect('/profile?avatarUpdate=profile_update_failed');
  }

  await supabase.auth.updateUser({
    data: {
      ...user.user_metadata,
      avatar_url: publicUrl,
    },
  });

  revalidatePath('/profile');
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/my-bookings');
  redirect('/profile?avatarUpdate=success#profile-avatar');
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const awaitedSearchParams = await searchParams;
  const avatarUpdateStatus = awaitedSearchParams.avatarUpdate;

  const supabase = await createClient();
  // Get the current user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // Fetch the user's profile and subscription info
  // Assumes 'profiles' table for user info and 'subscriptions' table for plan
  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email, avatar_url')
    .eq('id', user.id)
    .single();

  // Get the user's current subscription (active/trialing/past_due)
  const { data: subscription } = await supabase
    .from('subscriptions')
    .select('plan, status')
    .eq('student_id', user.id)
    .in('status', ['active', 'trialing', 'past_due'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  const { data: ticketBalance } = await supabase
    .from('student_ticket_balances')
    .select('tickets_remaining')
    .eq('student_id', user.id)
    .maybeSingle();

  // Determine plan and status
  const plan = subscription?.plan || 'free';
  const status = subscription?.status || null;
  const isPremium = plan === 'premium' && ['active', 'trialing', 'past_due'].includes(status);
  const ticketsRemaining = ticketBalance?.tickets_remaining ?? 0;
  const avatarUrl = typeof profile?.avatar_url === 'string' ? profile.avatar_url : null;
  const avatarFallback =
    typeof profile?.full_name === 'string' && profile.full_name.length > 0
      ? profile.full_name.charAt(0).toUpperCase()
      : typeof profile?.email === 'string' && profile.email.length > 0
        ? profile.email.charAt(0).toUpperCase()
        : 'U';

  return (
    <div className="px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-foreground">Account Settings</h1>
        <p className="mt-2 text-muted-foreground">Manage your profile and preferences.</p>

        {avatarUpdateStatus === 'success' ? (
          <p className="mt-4 rounded-lg border border-emerald-300/60 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800">
            Profile avatar updated successfully.
          </p>
        ) : null}
        {avatarUpdateStatus === 'missing' ? (
          <p className="mt-4 rounded-lg border border-amber-300/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-900">
            Choose an image file before updating your avatar.
          </p>
        ) : null}
        {avatarUpdateStatus === 'invalid_type' ? (
          <p className="mt-4 rounded-lg border border-amber-300/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-900">
            Avatar must be a JPEG, PNG, or WebP image.
          </p>
        ) : null}
        {avatarUpdateStatus === 'too_large' ? (
          <p className="mt-4 rounded-lg border border-amber-300/60 bg-amber-500/10 px-4 py-3 text-sm text-amber-900">
            Avatar must be 2MB or smaller.
          </p>
        ) : null}
        {avatarUpdateStatus === 'upload_failed' ||
        avatarUpdateStatus === 'profile_update_failed' ? (
          <p className="mt-4 rounded-lg border border-red-300/60 bg-red-500/10 px-4 py-3 text-sm text-red-800">
            Unable to update avatar right now. Please try again.
          </p>
        ) : null}

        {/* --- Profile Information --- */}
        <section className="mt-8 rounded-xl border border-border bg-background p-6">
          <h2 className="text-xl font-semibold text-foreground">Profile Information</h2>
          <div className="mt-6 space-y-6">
            <form
              id="profile-avatar"
              action={uploadProfileAvatar}
              className="flex flex-wrap items-center gap-4"
            >
              <Avatar className="h-16 w-16 border border-border">
                {avatarUrl ? (
                  <AvatarImage src={avatarUrl} alt="Profile avatar" className="object-cover" />
                ) : null}
                <AvatarFallback className="text-lg">{avatarFallback}</AvatarFallback>
              </Avatar>
              <div className="grid gap-2">
                <label
                  htmlFor="profile-avatar-file"
                  className="text-sm font-medium text-foreground"
                >
                  Change avatar
                </label>
                <input
                  id="profile-avatar-file"
                  name="avatar"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="block text-sm text-foreground file:mr-3 file:rounded-lg file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-foreground hover:file:bg-muted/80"
                />
                <button
                  type="submit"
                  className="w-fit rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
                >
                  Update avatar
                </button>
              </div>
            </form>

            {/* Name */}
            <div>
              <label htmlFor="profile-name" className="block text-sm font-medium text-foreground">
                Full name
              </label>
              <input
                type="text"
                id="profile-name"
                defaultValue={profile?.full_name || ''}
                placeholder="[User's Name]"
                className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                readOnly
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="profile-email" className="block text-sm font-medium text-foreground">
                Email address
              </label>
              <input
                type="email"
                id="profile-email"
                defaultValue={profile?.email || user.email || ''}
                placeholder="[User's Email]"
                className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                readOnly
              />
            </div>
          </div>
        </section>

        {/* --- Subscription Details --- */}
        <section
          id="subscription-details"
          className="mt-8 rounded-xl border border-border bg-background p-6"
        >
          <h2 className="text-xl font-semibold text-foreground">Subscription Details</h2>
          <div className="mt-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {isPremium ? 'Premium Plan' : 'Free Plan'}
              </span>
              {isPremium && status && (
                <span className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </span>
              )}
            </div>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 7.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 7.5v9A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-9Z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 9.5h8M8 13h8" />
              </svg>
              <span className="font-medium">
                {ticketsRemaining} ticket{ticketsRemaining === 1 ? '' : 's'}
              </span>
              <span className="text-muted-foreground">available</span>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {isPremium
                ? 'You are on the Premium plan. Enjoy all premium features!'
                : 'You are currently on the Free plan. Upgrade to unlock premium features.'}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Plan upgrades and ticket bundle purchases are managed from Pricing.
            </p>
            <Link
              href="/pricing"
              className="mt-4 inline-block rounded-lg bg-primary px-6 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              View Pricing
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
