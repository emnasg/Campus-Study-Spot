'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

interface ForgotPasswordFormProps {
  /** @internal Used in Storybook to preview the post-submission confirmation state. */
  defaultSent?: boolean;
}

export default function ForgotPasswordForm({ defaultSent = false }: ForgotPasswordFormProps) {
  const searchParams = useSearchParams();
  const urlError = searchParams.get('error');

  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(defaultSent);
  const [sentToEmail, setSentToEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const getUrlErrorMessage = (): string | null => {
    if (urlError === 'expired')
      return 'Your reset link has expired. Enter your email to get a new one.';
    if (urlError === 'invalid_link')
      return 'This link is invalid. Enter your email to request a new one.';
    return null;
  };

  const isValidEmail = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage('Sending reset link…');
    setIsSubmitting(true);

    const normalizedEmail = email.trim().toLowerCase();

    if (!isValidEmail(normalizedEmail)) {
      setErrorMessage('Please enter a valid email address.');
      setStatusMessage('Reset link failed. Please check your email format.');
      setIsSubmitting(false);
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/reset-password`,
      });

      if (error) {
        console.error('Password reset error:', error);
        const lowerMessage = error.message.toLowerCase();
        if (lowerMessage.includes('email address') && lowerMessage.includes('invalid')) {
          setErrorMessage(
            'That email address was rejected. Use a real inbox address (not placeholders like example.com).'
          );
        } else {
          setErrorMessage('Failed to send reset link. Please try again.');
        }
        setStatusMessage('Reset link failed. Please try again.');
        return;
      }

      setSentToEmail(normalizedEmail);
      setIsSent(true);
      setStatusMessage(`Reset link sent to ${normalizedEmail}.`);
    } catch (err) {
      console.error('Unexpected password reset error:', err);
      setErrorMessage('An unexpected error occurred. Please try again.');
      setStatusMessage('Reset link failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSent) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md">
          <p aria-live="polite" className="sr-only">
            {statusMessage ?? ''}
          </p>

          <div className="text-center">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Check your inbox</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              We sent a password reset link to{' '}
              <span className="font-medium text-foreground">{sentToEmail || email}</span>.
            </p>
          </div>

          <div className="mt-8 rounded-lg border border-border bg-muted/50 px-6 py-5 text-sm text-muted-foreground space-y-2">
            <p>Click the link in the email to choose a new password.</p>
            <p>The link expires in 24 hours. Check your spam folder if you don&apos;t see it.</p>
          </div>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Didn&apos;t get it?{' '}
            <button
              type="button"
              onClick={() => {
                setIsSent(false);
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className="font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Send again
            </button>
          </p>

          <p className="mt-4 text-center text-sm text-muted-foreground">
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

  const urlErrorMessage = getUrlErrorMessage();

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Forgot your password?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a reset link.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <p aria-live="polite" className="sr-only">
            {statusMessage ?? ''}
          </p>

          {urlErrorMessage ? (
            <div className="rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-info">
              {urlErrorMessage}
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {errorMessage}
            </div>
          ) : null}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-foreground">
              Email address
            </label>
            <input
              type="email"
              id="email"
              name="email"
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="you@example.com"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
          >
            {isSubmitting ? 'Sending…' : 'Send reset link'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Remember your password?{' '}
          <Link
            href="/login"
            className="font-medium text-primary hover:text-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
