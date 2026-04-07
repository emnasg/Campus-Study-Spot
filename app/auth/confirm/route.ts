import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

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
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });

    if (!error) {
      // Recovery tokens always land on the reset-password form.
      // All other types (email confirmation, invite, etc.) honour the `next` param.
      const destination = type === 'recovery' ? '/reset-password' : next;
      return NextResponse.redirect(new URL(destination, request.url));
    }
  }

  // Invalid or expired token — send the user back with a clear error signal.
  return NextResponse.redirect(new URL('/login?error=invalid_link', request.url));
}
