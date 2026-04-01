import { redirect } from 'next/navigation';
import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

export default async function StudentDashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login?reason=auth_required');
  }

  if (isAdminUser(user)) {
    redirect('/admin/dashboard');
  }

  return (
    <div className="px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">{children}</div>
    </div>
  );
}
