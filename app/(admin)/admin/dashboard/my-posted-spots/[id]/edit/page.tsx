import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';
import PostSpotForm from '../../../post-spot/PostSpotForm';

export default async function EditSpotPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=/admin/dashboard/my-posted-spots/${id}/edit`);
  }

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
          <li>
            <Link href="/admin/dashboard/my-posted-spots" className="hover:text-foreground">
              My Posted Spots
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            Edit Spot
          </li>
        </ol>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Edit Spot</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Update spot details and media without direct database access.
        </p>
      </div>

      <Link
        href="/admin/dashboard/my-posted-spots"
        className="mb-4 inline-flex text-sm text-muted-foreground hover:text-foreground"
      >
        &larr; My Posted Spots
      </Link>

      <PostSpotForm mode="edit" spotId={id} />
    </div>
  );
}
