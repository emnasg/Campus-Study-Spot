import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SpotDetailSurface from '../SpotDetailSurface';

interface GetSpotParams {
  id: string;
}

// Get static metadata if possible; next.js will fetch for dynamic metadata
export async function generateMetadata({
  params,
}: {
  params: Promise<GetSpotParams>;
}): Promise<Metadata> {
  const { id } = await params;

  return {
    title: `Spot Details — Campus Study Spot Finder`,
    description:
      'View complete details about a study spot, including hours, features, and restrictions.',
  };
}

export default async function SpotDetailPage({
  params,
}: {
  params: Promise<GetSpotParams>;
}): Promise<React.ReactElement> {
  const { id } = await params;

  // Validate ID is a UUID-like string (basic validation)
  if (!id || typeof id !== 'string' || !/^[a-f0-9-]+$/i.test(id)) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="px-1">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/dashboard" className="hover:text-foreground">
              Dashboard
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/dashboard" className="hover:text-foreground">
              Browse Spots
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-foreground">
            Spot Details
          </li>
        </ol>
      </nav>

      <SpotDetailSurface spotId={id} />
    </div>
  );
}
