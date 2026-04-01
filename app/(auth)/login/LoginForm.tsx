'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { getSafeInternalRedirectPath } from '@/lib/navigation/safe-redirect';
import { createClient } from '@/lib/supabase/client';

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const reason = searchParams.get('reason');
  const rawRedirectTo = searchParams.get('redirect');
  const redirectTo = getSafeInternalRedirectPath(rawRedirectTo, '/dashboard');
  const redirectLabel = getSafeInternalRedirectPath(rawRedirectTo, '');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSubmitting(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });

      if (error) {
        console.error('Login error:', error);
        setErrorMessage('Invalid email or password. Please try again.');
        setStatusMessage('Login failed. Please try again.');
        return;
      }

      setStatusMessage('Login successful. Checking subscription...');

      const start = Date.now();
      let subscriptionPlan: string | null = null;

      while (Date.now() - start < 2000) {
        try {
          const res = await fetch('/api/subscriptions');
          const data = await res.json();
          if (data?.data && ['free', 'premium'].includes(data.data.plan)) {
            subscriptionPlan = data.data.plan;
            break;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 200));
      }

      if (!subscriptionPlan) {
        showToast({
          variant: 'success',
          title: 'Welcome back',
          description: 'Choose your plan to continue.',
        });
        router.push('/pricing');
      } else {
        setStatusMessage('Login successful.');
        showToast({
          variant: 'success',
          title: 'Welcome back',
          description: `You're now logged in.`,
        });
        router.push(redirectTo);
      }

      router.refresh();
    } catch (error) {
      console.error('Unexpected login error:', error);
      setErrorMessage('An error occurred while attempting to log you in. Please try again.');
      setStatusMessage('Login failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground">Welcome back</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Log in to your Campus Study Spot Finder account
          </p>
        </div>

        {reason === 'auth_required' && (
          <div className="mt-6 rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-info">
            You need to log in to access {redirectLabel || 'this page'}.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <p aria-live="polite" className="sr-only">
            {statusMessage ?? ''}
          </p>

          {errorMessage ? (
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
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
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="mt-2 block w-full rounded-lg border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {isSubmitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="font-medium text-primary hover:text-primary/90">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
