import type { User } from '@supabase/supabase-js';

// =============================================================================
// ROLE TYPES
// =============================================================================
// Added to centralize the app's RBAC role values in one place so route guards,
// API routes, and UI logic stay consistent.
export type AppRole = 'user' | 'admin';

// =============================================================================
// ROLE EXTRACTION HELPER
// =============================================================================
// Added to safely read role data from Supabase auth metadata. This prevents
// each caller from duplicating ad-hoc parsing and accidentally accepting
// unsupported role values.
export function getUserRole(user: User): AppRole | null {
  const appRole = typeof user.app_metadata?.role === 'string' ? user.app_metadata.role : null;
  const userRole = typeof user.user_metadata?.role === 'string' ? user.user_metadata.role : null;
  const resolvedRole = appRole ?? userRole;

  if (resolvedRole === 'admin' || resolvedRole === 'user') {
    return resolvedRole;
  }

  return null;
}

// =============================================================================
// ADMIN GUARD HELPER
// =============================================================================
// Added to keep all admin checks routed through the same helper, making RBAC
// behavior predictable across proxy, server actions, and API handlers.
export function isAdminUser(user: User) {
  return getUserRole(user) === 'admin';
}
