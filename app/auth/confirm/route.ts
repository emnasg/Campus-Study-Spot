import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';

/**
 * Auth confirm route — exchanges a token_hash from a Supabase email link for a session.
 *
 * Required Supabase email template configuration (Auth → Email Templates in dashboard):
 *
 * Confirm signup template:
 *   <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next={{ .RedirectTo }}">
 *     Confirm your email
 *   </a>
 *
 * Reset password template:
 *   <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">
 *     Reset your password
 *   </a>
 *
 * Query params:
 *   token_hash — the one-time hash from the email link (PKCE-protected, single use)
 *   type       — the OTP type: 'email' | 'recovery' | 'invite' | etc.
 *   next       — path to redirect to after successful verification (defaults to /dashboard)
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const next = searchParams.get('next') ?? '/dashboard';

  if (tokenHash && type) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (!error) {
      // Application-level safety net: idempotently provision profile and ticket
      // balance rows in case the database trigger (handle_new_user) did not fire
      // (e.g. cold-start race, trigger deployment lag, or transient DB error).
      //
      // Both upserts use ON CONFLICT … DO NOTHING so duplicate calls are safe.
      // The service client is required because student_ticket_balances has an
      // admin-only RLS insert policy; this route is trusted server-only code
      // with scope strictly limited to these two idempotent upserts.
      //
      // Failures here are non-fatal: the user is already authenticated and the
      // redirect must proceed regardless.
      if (data.user) {
        const serviceClient = createServiceClient();
        try {
          const { error: profileError } = await serviceClient
            .from('profiles')
            .insert({
              id: data.user.id,
              email: data.user.email ?? '',
              full_name: (data.user.user_metadata?.full_name as string | undefined) ?? '',
            })
            .select()
            .limit(0);

          if (profileError && profileError.code !== '23505') {
            console.error('[auth/confirm] profile upsert failed:', profileError);
          }

          const { error: balanceError } = await serviceClient
            .from('student_ticket_balances')
            .insert({ student_id: data.user.id, tickets_remaining: 0 })
            .select()
            .limit(0);

          if (balanceError && balanceError.code !== '23505') {
            console.error('[auth/confirm] ticket balance upsert failed:', balanceError);
          }
        } catch (provisioningError) {
          console.error('[auth/confirm] provisioning threw unexpectedly:', provisioningError);
        }
      }

      // Recovery tokens always land on the reset-password form.
      // All other types (email confirmation, invite, etc.) honour the `next` param.
      const destination = type === 'recovery' ? '/reset-password' : next;
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  // Invalid or expired token — send the user back with a clear error signal.
  return NextResponse.redirect(new URL('/login?error=invalid_link', request.url));
}
