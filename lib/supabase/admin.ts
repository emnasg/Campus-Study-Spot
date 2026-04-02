import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

// =============================================================================
// SERVER-ONLY ENV VALIDATION
// =============================================================================
// Added to fail fast when privileged role-management code runs without the
// service-role key configured. This avoids silent runtime drift in RBAC.
function getRequiredServerEnv(name: 'SUPABASE_SERVICE_ROLE_KEY'): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}". This key is required in trusted server contexts for admin role management.`
    );
  }

  return value;
}

// =============================================================================
// PRIVILEGED SUPABASE ADMIN CLIENT
// =============================================================================
// Added so trusted server code can update auth app_metadata.role, which is
// what runtime guards use for admin authorization checks.
export function createAdminClient() {
  const { supabaseUrl } = getSupabasePublicConfig();
  const serviceRoleKey = getRequiredServerEnv('SUPABASE_SERVICE_ROLE_KEY');

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
