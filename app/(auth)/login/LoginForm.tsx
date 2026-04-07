'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { getSafeInternalRedirectPath } from '@/lib/navigation/safe-redirect';
import { createClient } from '@/lib/supabase/client';

type FieldErrors = Record<'email' | 'password', string | null>;

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const reason = searchParams.get('reason');
  const urlError = searchParams.get('error');
  const rawRedirectTo = searchParams.get('redirect');
  const redirectTo = getSafeInternalRedirectPath(rawRedirectTo, '/dashboard');
  const redirectLabel = getSafeInternalRedirectPath(rawRedirectTo, '');

  // Form data state
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  // Error and status states
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Field-level validation state
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({
    email: null,
    password: null,
  });
  const [touched, setTouched] = useState<Record<'email' | 'password', boolean>>({
    email: false,
    password: false,
  });

  // Validation functions
  const validateEmail = (email: string): string | null => {
    if (!email) return 'Email is required';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return 'Please enter a valid email address';
    return null;
  };

  const validatePassword = (password: string): string | null => {
    if (!password) return 'Password is required';
    return null;
  };

  // Handle blur events to show field errors
  const handleBlur = (field: 'email' | 'password') => {
    setTouched((prevTouched) => ({ ...prevTouched, [field]: true }));
    if (field === 'email') {
      setFieldErrors((prevFieldErrors) => ({
        ...prevFieldErrors,
        email: validateEmail(formData.email),
      }));
    } else if (field === 'password') {
      setFieldErrors((prevFieldErrors) => ({
        ...prevFieldErrors,
        password: validatePassword(formData.password),
      }));
    }
  };

  // Validate all fields before submit
  const validateFormOnSubmit = (): boolean => {
    const emailError = validateEmail(formData.email);
    const passwordError = validatePassword(formData.password);
    setFieldErrors({ email: emailError, password: passwordError });
    setTouched({ email: true, password: true });
    return !emailError && !passwordError;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (!validateFormOnSubmit()) {
      return;
    }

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

        {urlError === 'invalid_link' && (
          <div className="mt-6 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            This link is invalid or has expired.{' '}
            <Link href="/forgot-password" className="underline underline-offset-4">
              Request a new one
            </Link>
            .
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
              onChange={(e) => {
                const nextEmail = e.target.value;
                setFormData({ ...formData, email: nextEmail });
                if (touched.email) {
                  setFieldErrors({ ...fieldErrors, email: validateEmail(nextEmail) });
                }
              }}
              onBlur={() => handleBlur('email')}
              aria-invalid={touched.email && fieldErrors.email ? 'true' : 'false'}
              aria-describedby={fieldErrors.email ? 'email-error' : undefined}
              className={`mt-2 block w-full rounded-lg border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 ${
                touched.email && fieldErrors.email
                  ? 'border-destructive bg-background focus:border-destructive focus:ring-destructive'
                  : 'border-border bg-background focus:border-primary focus:ring-primary'
              }`}
              placeholder="you@example.com"
            />
            {touched.email && fieldErrors.email && (
              <p id="email-error" className="mt-1 text-sm text-destructive">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-foreground">
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-sm font-medium text-primary hover:text-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              id="password"
              name="password"
              autoComplete="current-password"
              required
              disabled={isSubmitting}
              value={formData.password}
              onChange={(e) => {
                const nextPassword = e.target.value;
                setFormData({ ...formData, password: nextPassword });
                if (touched.password) {
                  setFieldErrors({ ...fieldErrors, password: validatePassword(nextPassword) });
                }
              }}
              onBlur={() => handleBlur('password')}
              aria-invalid={touched.password && fieldErrors.password ? 'true' : 'false'}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              className={`mt-2 block w-full rounded-lg border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 ${
                touched.password && fieldErrors.password
                  ? 'border-destructive bg-background focus:border-destructive focus:ring-destructive'
                  : 'border-border bg-background focus:border-primary focus:ring-primary'
              }`}
              placeholder="••••••••"
            />
            {touched.password && fieldErrors.password && (
              <p id="password-error" className="mt-1 text-sm text-destructive">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || Object.values(fieldErrors).some((e) => e !== null)}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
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
