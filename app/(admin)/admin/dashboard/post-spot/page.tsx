import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import PostSpotForm from './PostSpotForm';

/**
 * Admin Post Spot Page
 * Allows authenticated admins to create new study spots.
 */
export default async function PostSpotPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protect: require authentication
  if (!user) {
    redirect('/login?redirect=/admin/dashboard/post-spot');
  }

  // Protect: require admin role
  if (!isAdminUser(user)) {
    redirect('/dashboard');
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Create a New Spot</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Fill in the details below to post a new study spot. You can save as draft and add media
          later.
        </p>
      </div>
      <PostSpotForm />
    </div>
  );
}
