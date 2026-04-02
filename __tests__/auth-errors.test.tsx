// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginForm from '@/app/(auth)/login/LoginForm';
import SignupForm from '@/app/(auth)/signup/SignupForm';
import { ToastProvider } from '@/components/ui/toast';

const mockPush = vi.fn();
const mockRefresh = vi.fn();
let mockSignInWithPassword = vi.fn();
let mockSignUp = vi.fn();
let mockSearchParams = new URLSearchParams();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
  useSearchParams: () => mockSearchParams,
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: mockSignUp,
    },
  }),
}));

describe('LoginForm error scenarios', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    mockSignInWithPassword.mockReset();
    mockSearchParams = new URLSearchParams();
    vi.clearAllMocks();
  });

  describe('validation errors', () => {
    it('shows email required error when field is touched', async () => {
      const user = userEvent.setup();
      mockSignInWithPassword.mockResolvedValue({ error: null });

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const emailInput = screen.getByLabelText('Email address');
      await user.click(emailInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Email is required')).toBeInTheDocument();
      });
    });

    it('shows invalid email format error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const emailInput = screen.getByLabelText('Email address');
      await user.type(emailInput, 'not-an-email');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
      });
    });

    it('shows password required error when field is touched', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const passwordInput = screen.getByLabelText('Password');
      await user.click(passwordInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Password is required')).toBeInTheDocument();
      });
    });

    it('disables submit button when validation errors exist', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const submitButton = screen.getByRole('button', { name: 'Log in' });
      expect(submitButton).not.toBeDisabled();

      const emailInput = screen.getByLabelText('Email address');
      await user.type(emailInput, 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(submitButton).toBeDisabled();
      });
    });

    it('clears validation error when field is corrected', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const emailInput = screen.getByLabelText('Email address');
      await user.type(emailInput, 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
      });

      // Clear and type correct email
      await user.clear(emailInput);
      await user.type(emailInput, 'valid@example.com');

      await waitFor(() => {
        expect(screen.queryByText('Please enter a valid email address')).not.toBeInTheDocument();
      });
    });
  });

  describe('server errors', () => {
    it('shows error message on wrong password', async () => {
      const user = userEvent.setup();
      mockSignInWithPassword.mockResolvedValue({
        error: new Error('Invalid login credentials'),
      });

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      await user.type(screen.getByLabelText('Email address'), 'student@example.com');
      await user.type(screen.getByLabelText('Password'), 'wrong-password');
      await user.click(screen.getByRole('button', { name: 'Log in' }));

      await waitFor(() => {
        expect(
          screen.getByText('Invalid email or password. Please try again.')
        ).toBeInTheDocument();
      });
    });

    it('shows error message on network failure', async () => {
      const user = userEvent.setup();
      mockSignInWithPassword.mockRejectedValue(new Error('Network error'));

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      await user.type(screen.getByLabelText('Email address'), 'student@example.com');
      await user.type(screen.getByLabelText('Password'), 'password123');
      await user.click(screen.getByRole('button', { name: 'Log in' }));

      await waitFor(() => {
        expect(
          screen.getByText('An error occurred while attempting to log you in. Please try again.')
        ).toBeInTheDocument();
      });
    });

    it('disables submit button while submission is in progress', async () => {
      const originalFetch = globalThis.fetch;
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ subscription: null }),
      } as Response);

      vi.stubGlobal('fetch', fetchMock);

      try {
        const user = userEvent.setup();
        mockSignInWithPassword.mockImplementation(
          () => new Promise((resolve) => setTimeout(() => resolve({ error: null }), 500))
        );

        render(
          <ToastProvider>
            <LoginForm />
          </ToastProvider>
        );

        await user.type(screen.getByLabelText('Email address'), 'student@example.com');
        await user.type(screen.getByLabelText('Password'), 'password123');
        const submitButton = screen.getByRole('button', { name: 'Log in' });

        await user.click(submitButton);
        expect(submitButton).toBeDisabled();
        expect(submitButton).toHaveTextContent('Logging in...');
      } finally {
        if (originalFetch) {
          vi.stubGlobal('fetch', originalFetch);
        } else {
          vi.unstubAllGlobals();
        }
      }
    });
  });

  describe('field error attributes', () => {
    it('sets aria-invalid on field with error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const emailInput = screen.getByLabelText('Email address') as HTMLInputElement;
      expect(emailInput.getAttribute('aria-invalid')).toBe('false');

      await user.type(emailInput, 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(emailInput.getAttribute('aria-invalid')).toBe('true');
      });
    });

    it('provides aria-describedby linking to error message', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <LoginForm />
        </ToastProvider>
      );

      const emailInput = screen.getByLabelText('Email address');
      expect(emailInput.getAttribute('aria-describedby')).toBeNull();

      await user.type(emailInput, 'invalid-email');
      await user.tab();

      await waitFor(() => {
        expect(emailInput.getAttribute('aria-describedby')).toBe('email-error');
      });
    });
  });
});

describe('SignupForm error scenarios', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    mockSignUp.mockReset();
    vi.clearAllMocks();
  });

  describe('validation errors', () => {
    it('shows name required error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      const nameInput = screen.getByLabelText('Full name');
      await user.click(nameInput);
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Full name is required')).toBeInTheDocument();
      });
    });

    it('shows name too short error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      const nameInput = screen.getByLabelText('Full name');
      await user.type(nameInput, 'J');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Full name must be at least 2 characters')).toBeInTheDocument();
      });
    });

    it('shows password too short error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      const passwordInput = screen.getByLabelText('Password');
      await user.type(passwordInput, 'short');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
      });
    });

    it('shows password mismatch error', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      const passwordInput = screen.getByLabelText('Password');
      const confirmInput = screen.getByLabelText('Confirm password');

      await user.type(passwordInput, 'ValidPassword123');
      await user.type(confirmInput, 'DifferentPassword123');
      await user.tab();

      await waitFor(() => {
        expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
      });
    });

    it('disables submit when validation errors exist', async () => {
      const user = userEvent.setup();

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      const submit = screen.getByRole('button', { name: 'Create account' });
      expect(submit).not.toBeDisabled();

      const passwordInput = screen.getByLabelText('Password');
      await user.type(passwordInput, 'short');
      await user.tab();

      await waitFor(() => {
        expect(submit).toBeDisabled();
      });
    });
  });

  describe('server errors', () => {
    it('shows error on duplicate email during signup', async () => {
      const user = userEvent.setup();
      mockSignUp.mockResolvedValue({
        error: new Error('User already exists'),
      });

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      await user.type(screen.getByLabelText('Full name'), 'Jane Doe');
      await user.type(screen.getByLabelText('Email address'), 'existing@example.com');
      await user.type(screen.getByLabelText('Password'), 'ValidPassword123');
      await user.type(screen.getByLabelText('Confirm password'), 'ValidPassword123');
      await user.click(screen.getByRole('button', { name: 'Create account' }));

      await waitFor(() => {
        expect(screen.getByText('Signup failed. Please try again later.')).toBeInTheDocument();
      });
    });

    it('shows error on network failure during signup', async () => {
      const user = userEvent.setup();
      mockSignUp.mockRejectedValue(new Error('Network error'));

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      await user.type(screen.getByLabelText('Full name'), 'Jane Doe');
      await user.type(screen.getByLabelText('Email address'), 'new@example.com');
      await user.type(screen.getByLabelText('Password'), 'ValidPassword123');
      await user.type(screen.getByLabelText('Confirm password'), 'ValidPassword123');
      await user.click(screen.getByRole('button', { name: 'Create account' }));

      await waitFor(() => {
        expect(screen.getByText('Signup failed. Please try again later.')).toBeInTheDocument();
      });
    });

    it('shows loading state on form submission', async () => {
      const user = userEvent.setup();
      mockSignUp.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve({ error: null }), 500))
      );

      render(
        <ToastProvider>
          <SignupForm />
        </ToastProvider>
      );

      await user.type(screen.getByLabelText('Full name'), 'Jane Doe');
      await user.type(screen.getByLabelText('Email address'), 'new@example.com');
      await user.type(screen.getByLabelText('Password'), 'ValidPassword123');
      await user.type(screen.getByLabelText('Confirm password'), 'ValidPassword123');

      const submitButton = screen.getByRole('button', { name: 'Create account' });
      await user.click(submitButton);

      expect(submitButton).toBeDisabled();
      expect(submitButton).toHaveTextContent('Creating account...');
    });
  });
});
