import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';

/**
 * Creates a Supabase client with the service-role key.
 *
 * IMPORTANT: This client bypasses all Row Level Security policies.
 * Only use it in trusted server-only contexts:
 *   - Webhook handlers (Stripe, etc.) that are already signature-verified
 *   - Background jobs / cron routes
 *   - Never expose this client to the browser or pass it through user-facing code
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY to be set in the server environment.
 */
export function createServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error(
      'Missing required environment variable "NEXT_PUBLIC_SUPABASE_URL". ' +
        'Set it in .env.local for local development.'
    );
  }

  if (!serviceRoleKey) {
    throw new Error(
      'Missing required environment variable "SUPABASE_SERVICE_ROLE_KEY". ' +
        'Set it in .env.local for local development. ' +
        'Never expose this key to the browser or commit it to version control.'
    );
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      // Disable automatic session persistence — this client runs server-side only
      // and does not manage user sessions.
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}
