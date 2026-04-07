'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';

type FieldErrors = Record<'name' | 'email' | 'password' | 'confirmPassword', string | null>;

export default function SignupForm() {
  const router = useRouter();
  const { showToast } = useToast();

  // Form data state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });

  // Error and status states
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Field-level validation state
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({
    name: null,
    email: null,
    password: null,
    confirmPassword: null,
  });
  const [touched, setTouched] = useState<
    Record<'name' | 'email' | 'password' | 'confirmPassword', boolean>
  >({
    name: false,
    email: false,
    password: false,
    confirmPassword: false,
  });

  // Validation functions
  const validateName = (name: string): string | null => {
    if (!name) return 'Full name is required';
    if (name.length < 2) return 'Full name must be at least 2 characters';
    return null;
  };

  const validateEmail = (email: string): string | null => {
    if (!email) return 'Email is required';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return 'Please enter a valid email address';
    return null;
  };

  const validatePassword = (password: string): string | null => {
    if (!password) return 'Password is required';
    if (password.length < 8) return 'Password must be at least 8 characters';
    return null;
  };

  const validateConfirmPassword = (confirmPassword: string): string | null => {
    if (!confirmPassword) return 'Please confirm your password';
    if (confirmPassword !== formData.password) return 'Passwords do not match';
    return null;
  };

  // Handle blur events to show field errors
  const handleBlur = (field: 'name' | 'email' | 'password' | 'confirmPassword') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    let error: string | null = null;
    if (field === 'name') error = validateName(formData.name);
    else if (field === 'email') error = validateEmail(formData.email);
    else if (field === 'password') error = validatePassword(formData.password);
    else if (field === 'confirmPassword') error = validateConfirmPassword(formData.confirmPassword);
    setFieldErrors((prev) => ({ ...prev, [field]: error }));
  };

  // Validate all fields before submit
  const validateFormOnSubmit = (): boolean => {
    const nameError = validateName(formData.name);
    const emailError = validateEmail(formData.email);
    const passwordError = validatePassword(formData.password);
    const confirmPasswordError = validateConfirmPassword(formData.confirmPassword);
    setFieldErrors({
      name: nameError,
      email: emailError,
      password: passwordError,
      confirmPassword: confirmPasswordError,
    });
    setTouched({ name: true, email: true, password: true, confirmPassword: true });
    return !nameError && !emailError && !passwordError && !confirmPasswordError;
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
      const { data, error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            full_name: formData.name,
          },
          emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/confirm?next=/pricing`,
        },
      });

      if (error) {
        console.error('Signup error:', error);
        setErrorMessage('Signup failed. Please try again later.');
        setStatusMessage('Signup failed. Please review your details and try again.');
        return;
      }

      // Email confirmation required — session is null until the user verifies.
      if (!data.session) {
        setStatusMessage('Account created. Check your email to verify.');
        const encodedEmail = encodeURIComponent(formData.email);
        router.push(`/check-email?type=signup&email=${encodedEmail}`);
        return;
      }

      setStatusMessage('Signup successful. Redirecting to pricing.');
      showToast({
        variant: 'success',
        title: 'Account created',
        description: 'Choose your plan to continue.',
      });
      router.push('/pricing');
      router.refresh();
    } catch (error) {
      console.error('Unexpected signup error:', error);
      setErrorMessage('Signup failed. Please try again later.');
      setStatusMessage('Signup failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-foreground">Create your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Get started with Campus Study Spot Finder today
          </p>
        </div>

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
            <label htmlFor="name" className="block text-sm font-medium text-foreground">
              Full name
            </label>
            <input
              type="text"
              id="name"
              name="name"
              autoComplete="name"
              required
              disabled={isSubmitting}
              value={formData.name}
              onChange={(e) => {
                const nextName = e.target.value;
                setFormData({ ...formData, name: nextName });
                if (touched.name) {
                  setFieldErrors({ ...fieldErrors, name: validateName(nextName) });
                }
              }}
              onBlur={() => handleBlur('name')}
              aria-invalid={touched.name && fieldErrors.name ? 'true' : 'false'}
              aria-describedby={fieldErrors.name ? 'name-error' : undefined}
              className={`mt-2 block w-full rounded-lg border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 ${
                touched.name && fieldErrors.name
                  ? 'border-destructive bg-background focus:border-destructive focus:ring-destructive'
                  : 'border-border bg-background focus:border-primary focus:ring-primary'
              }`}
              placeholder="Jane Doe"
            />
            {touched.name && fieldErrors.name && (
              <p id="name-error" className="mt-1 text-sm text-destructive">
                {fieldErrors.name}
              </p>
            )}
          </div>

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
            <label htmlFor="password" className="block text-sm font-medium text-foreground">
              Password
            </label>
            <input
              type="password"
              id="password"
              name="password"
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              value={formData.password}
              onChange={(e) => {
                const nextPassword = e.target.value;
                setFormData({ ...formData, password: nextPassword });
                const nextFieldErrors = { ...fieldErrors };
                if (touched.password) {
                  nextFieldErrors.password = validatePassword(nextPassword);
                }
                if (touched.confirmPassword) {
                  nextFieldErrors.confirmPassword = !formData.confirmPassword
                    ? 'Please confirm your password'
                    : formData.confirmPassword !== nextPassword
                      ? 'Passwords do not match'
                      : null;
                }
                setFieldErrors(nextFieldErrors);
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

          <div>
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-foreground">
              Confirm password
            </label>
            <input
              type="password"
              id="confirmPassword"
              name="confirmPassword"
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              value={formData.confirmPassword}
              onChange={(e) => {
                const nextConfirmPassword = e.target.value;
                setFormData({ ...formData, confirmPassword: nextConfirmPassword });
                if (touched.confirmPassword) {
                  setFieldErrors({
                    ...fieldErrors,
                    confirmPassword: !nextConfirmPassword
                      ? 'Please confirm your password'
                      : nextConfirmPassword !== formData.password
                        ? 'Passwords do not match'
                        : null,
                  });
                }
              }}
              onBlur={() => handleBlur('confirmPassword')}
              aria-invalid={
                touched.confirmPassword && fieldErrors.confirmPassword ? 'true' : 'false'
              }
              aria-describedby={fieldErrors.confirmPassword ? 'confirmPassword-error' : undefined}
              className={`mt-2 block w-full rounded-lg border px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 ${
                touched.confirmPassword && fieldErrors.confirmPassword
                  ? 'border-destructive bg-background focus:border-destructive focus:ring-destructive'
                  : 'border-border bg-background focus:border-primary focus:ring-primary'
              }`}
              placeholder="••••••••"
            />
            {touched.confirmPassword && fieldErrors.confirmPassword && (
              <p id="confirmPassword-error" className="mt-1 text-sm text-destructive">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting || Object.values(fieldErrors).some((e) => e !== null)}
            className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            {isSubmitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-primary hover:text-primary/90">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
