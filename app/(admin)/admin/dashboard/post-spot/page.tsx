import { redirect } from 'next/navigation';
import Link from 'next/link';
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
      <nav aria-label="Breadcrumb" className="mb-4">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/admin/dashboard" className="hover:text-foreground">
              Admin Dashboard
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            Post Spot
          </li>
        </ol>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Create a New Spot</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Fill in the details below to post a new study spot. You can save as draft and add media
          later.
        </p>
      </div>

      <Link
        href="/admin/dashboard"
        className="mb-4 inline-flex text-sm text-muted-foreground hover:text-foreground"
      >
        &larr; Admin Dashboard
      </Link>

      <PostSpotForm />
    </div>
  );
}
