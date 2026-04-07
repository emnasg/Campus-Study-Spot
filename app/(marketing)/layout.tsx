import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

const ADMIN_VIEW_MODE_KEY = 'campus-admin-view-mode';

export default async function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const cookieStore = await cookies();
  const isAdminViewingAsStudent = cookieStore.get(ADMIN_VIEW_MODE_KEY)?.value === 'student';

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && isAdminUser(user) && !isAdminViewingAsStudent) {
    redirect('/admin/dashboard');
  }

  return <>{children}</>;
}
