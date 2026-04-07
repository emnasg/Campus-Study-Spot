'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface CheckEmailNoticeProps {
  /** The auth action type that triggered this screen: 'signup' or 'recovery'. */
  type: string;
  /** The email address the verification link was sent to. */
  email?: string;
}

export default function CheckEmailNotice({ type, email }: CheckEmailNoticeProps) {
  const [isResending, setIsResending] = useState(false);
  const [resendState, setResendState] = useState<'idle' | 'sent' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const isSignup = type === 'signup';

  const handleResend = async () => {
    if (!email || isResending) return;

    setIsResending(true);
    setResendState('idle');
    setStatusMessage('Resending verification email…');

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/pricing`,
        },
      });

      if (error) {
        console.error('Resend error:', error);
        setResendState('error');
        setStatusMessage('Failed to resend verification email.');
        return;
      }

      setResendState('sent');
      setStatusMessage(`Verification email resent to ${email}.`);
    } catch (err) {
      console.error('Unexpected resend error:', err);
      setResendState('error');
      setStatusMessage('Failed to resend verification email.');
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <p aria-live="polite" className="sr-only">
          {statusMessage ?? ''}
        </p>

        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Check your inbox</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isSignup
              ? 'We sent a verification link to confirm your account.'
              : 'We sent a password reset link to your email.'}
          </p>
          {email ? <p className="mt-1 text-sm font-medium text-foreground">{email}</p> : null}
        </div>

        <div className="mt-8 rounded-lg border border-border bg-muted/50 px-6 py-5 text-sm text-muted-foreground space-y-2">
          <p>Click the link in the email to continue.</p>
          <p>The link expires in 24 hours. Check your spam folder if you don&apos;t see it.</p>
        </div>

        {isSignup && email ? (
          <div className="mt-6 text-center text-sm">
            {resendState === 'sent' ? (
              <p className="text-muted-foreground">
                Sent again to <span className="font-medium text-foreground">{email}</span>.
              </p>
            ) : resendState === 'error' ? (
              <p className="text-destructive">Failed to resend. Please try again.</p>
            ) : (
              <p className="text-muted-foreground">
                Didn&apos;t get it?{' '}
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending}
                  className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
                >
                  {isResending ? 'Sending…' : 'Resend verification email'}
                </button>
              </p>
            )}
          </div>
        ) : null}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          <Link
            href="/login"
            className="font-medium text-primary hover:text-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Back to log in
          </Link>
        </p>
      </div>
    </div>
  );
}
