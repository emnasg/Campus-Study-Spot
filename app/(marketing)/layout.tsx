import { redirect } from 'next/navigation';
import { isAdminUser } from '@/lib/auth/roles';
import { createClient } from '@/lib/supabase/server';

export default async function MarketingLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): Promise<React.ReactElement> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user && isAdminUser(user)) {
    redirect('/admin/dashboard');
  }

  return <>{children}</>;
}
