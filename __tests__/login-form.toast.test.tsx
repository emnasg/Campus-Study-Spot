// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import LoginForm from '@/app/(auth)/login/LoginForm';
import { ToastProvider } from '@/components/ui/toast';

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockSignInWithPassword = vi.fn();
let mockSearchParams = new URLSearchParams('redirect=%2Fdashboard%2Fspots%2Fspot-1');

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
    },
  }),
}));

describe('LoginForm toast feedback', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockRefresh.mockReset();
    mockSignInWithPassword.mockReset();
    mockSearchParams = new URLSearchParams('redirect=%2Fdashboard%2Fspots%2Fspot-1');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        json: async () => ({ data: { plan: 'premium' } }),
      })
    );
  });

  it('shows a success toast before redirecting after login', async () => {
    const user = userEvent.setup();
    mockSignInWithPassword.mockResolvedValue({ error: null });

    render(
      <ToastProvider>
        <LoginForm />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText('Email address'), 'student@example.com');
    await user.type(screen.getByLabelText('Password'), 'super-secret-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(mockSignInWithPassword).toHaveBeenCalledWith({
        email: 'student@example.com',
        password: 'super-secret-password',
      });
    });

    const successToast = await screen.findByRole('status');
    expect(successToast).toHaveTextContent("You're now logged in.");
    expect(mockPush).toHaveBeenCalledWith('/dashboard/spots/spot-1');
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('falls back to dashboard when redirect query contains an external URL', async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams('redirect=https%3A%2F%2Fattacker.example');
    mockSignInWithPassword.mockResolvedValue({ error: null });

    render(
      <ToastProvider>
        <LoginForm />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText('Email address'), 'student@example.com');
    await user.type(screen.getByLabelText('Password'), 'super-secret-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('falls back to dashboard when redirect query is protocol-relative', async () => {
    const user = userEvent.setup();
    mockSearchParams = new URLSearchParams('redirect=%2F%2Fattacker.example');
    mockSignInWithPassword.mockResolvedValue({ error: null });

    render(
      <ToastProvider>
        <LoginForm />
      </ToastProvider>
    );

    await user.type(screen.getByLabelText('Email address'), 'student@example.com');
    await user.type(screen.getByLabelText('Password'), 'super-secret-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/dashboard');
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
});
