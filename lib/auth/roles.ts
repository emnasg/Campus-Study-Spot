import type { User } from '@supabase/supabase-js';

export function isAdminUser(user: User) {
  const appRole = typeof user.app_metadata?.role === 'string' ? user.app_metadata.role : null;

  return appRole === 'admin';
}
