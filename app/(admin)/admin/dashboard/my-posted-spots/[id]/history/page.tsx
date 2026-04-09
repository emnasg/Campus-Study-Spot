import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isAdminUser } from '@/lib/auth/roles';

interface BookingHistoryRow {
  id: string;
  booking_type: 'solo' | 'group';
  approved_members_count: number;
  start_time: string;
  end_time: string;
  status: 'pending_approval' | 'reserved' | 'in_use' | 'completed' | 'canceled' | 'expired';
  tickets_used: number;
  was_extended: boolean;
}

export default async function SpotHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/login?redirect=/admin/dashboard/my-posted-spots/${id}/history`);
  }

  if (!isAdminUser(user)) {
    redirect('/dashboard');
  }

  const { data: spotData } = await supabase
    .from('spots')
    .select('id, title, admin_owner_id')
    .eq('id', id)
    .single();

  if (!spotData || spotData.admin_owner_id !== user.id) {
    redirect('/admin/dashboard/my-posted-spots');
  }

  const { data: bookingRows } = await supabase
    .from('bookings')
    .select(
      'id, booking_type, approved_members_count, start_time, end_time, status, tickets_used, was_extended'
    )
    .eq('spot_id', id)
    .order('start_time', { ascending: false });

  const history = (bookingRows ?? []) as BookingHistoryRow[];
  const activeUsers = history
    .filter((entry) => entry.status === 'in_use')
    .reduce(
      (sum, entry) => sum + (entry.booking_type === 'group' ? entry.approved_members_count + 1 : 1),
      0
    );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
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
            Spot History
          </li>
        </ol>
      </nav>

      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Spot History</h1>
        <p className="mt-2 text-sm text-muted-foreground">{spotData.title}</p>
      </div>

      <Link
        href="/admin/dashboard/my-posted-spots"
        className="mb-4 inline-flex text-sm text-muted-foreground hover:text-foreground"
      >
        &larr; My Posted Spots
      </Link>

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Total Bookings</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{history.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Active Users</p>
          <p className="mt-1 text-2xl font-semibold text-foreground">{activeUsers}</p>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/40 text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Start</th>
                <th className="px-4 py-3 font-medium">End</th>
                <th className="px-4 py-3 font-medium">Participants</th>
                <th className="px-4 py-3 font-medium">Tickets Used</th>
                <th className="px-4 py-3 font-medium">Extended</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-muted-foreground" colSpan={7}>
                    No booking history yet for this spot.
                  </td>
                </tr>
              ) : (
                history.map((entry) => (
                  <tr key={entry.id} className="border-t border-border">
                    <td className="px-4 py-3 capitalize">{entry.booking_type}</td>
                    <td className="px-4 py-3">{entry.status.replace('_', ' ')}</td>
                    <td className="px-4 py-3">{new Date(entry.start_time).toLocaleString()}</td>
                    <td className="px-4 py-3">{new Date(entry.end_time).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {entry.booking_type === 'group' ? entry.approved_members_count + 1 : 1}
                    </td>
                    <td className="px-4 py-3">{entry.tickets_used}</td>
                    <td className="px-4 py-3">{entry.was_extended ? 'Yes' : 'No'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
