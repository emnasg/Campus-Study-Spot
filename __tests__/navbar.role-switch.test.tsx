// @vitest-environment jsdom

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Navbar from '@/components/layout/Navbar';

const mockPush = vi.fn();
const mockSignOut = vi.fn();
const mockUseAuth = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

vi.mock('@/components/layout/AuthProvider', () => ({
  useAuth: () => mockUseAuth(),
}));

function buildUser(role: 'admin' | 'user', email = 'user@campus.ca'): User {
  return {
    id: role === 'admin' ? 'admin-1' : 'user-1',
    aud: 'authenticated',
    email,
    app_metadata: { role },
    user_metadata: {},
    created_at: new Date().toISOString(),
  } as User;
}

describe('Navbar role switcher', () => {
  beforeEach(() => {
    mockPush.mockReset();
    mockSignOut.mockReset();
    mockUseAuth.mockReset();
    window.localStorage.clear();

    mockSignOut.mockResolvedValue(undefined);
  });

  it('shows admin links by default and offers View as Student', async () => {
    const userEventApi = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: buildUser('admin', 'admin@campus.ca'),
      loading: false,
      hasSubscription: true,
      subscriptionPlan: 'premium',
      signOut: mockSignOut,
    });

    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Post Spot' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Browse Spots' })).not.toBeInTheDocument();

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));

    expect(await screen.findByRole('menuitem', { name: 'View as Student' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Profile Settings' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Log out' })).toBeInTheDocument();
  });

  it('switches admin to student view mode and routes to student dashboard', async () => {
    const userEventApi = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: buildUser('admin', 'admin@campus.ca'),
      loading: false,
      hasSubscription: true,
      subscriptionPlan: 'premium',
      signOut: mockSignOut,
    });

    render(<Navbar />);

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));
    await userEventApi.click(await screen.findByRole('menuitem', { name: 'View as Student' }));

    expect(mockPush).toHaveBeenCalledWith('/dashboard');
    expect(window.localStorage.getItem('campus-admin-view-mode')).toBe('student');

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Browse Spots' })).toBeInTheDocument();
    });

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));
    expect(
      await screen.findByRole('menuitem', { name: 'Go to Admin Dashboard' })
    ).toBeInTheDocument();
  });

  it('restores admin mode when Go to Admin Dashboard is selected', async () => {
    const userEventApi = userEvent.setup();

    window.localStorage.setItem('campus-admin-view-mode', 'student');

    mockUseAuth.mockReturnValue({
      user: buildUser('admin', 'admin@campus.ca'),
      loading: false,
      hasSubscription: true,
      subscriptionPlan: 'premium',
      signOut: mockSignOut,
    });

    render(<Navbar />);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Browse Spots' })).toBeInTheDocument();
    });

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));
    await userEventApi.click(
      await screen.findByRole('menuitem', { name: 'Go to Admin Dashboard' })
    );

    expect(mockPush).toHaveBeenCalledWith('/admin/dashboard');
    expect(window.localStorage.getItem('campus-admin-view-mode')).toBe('admin');

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Post Spot' })).toBeInTheDocument();
    });
  });

  it('keeps role switch hidden for non-admin users', async () => {
    const userEventApi = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: buildUser('user', 'student@campus.ca'),
      loading: false,
      hasSubscription: true,
      subscriptionPlan: 'premium',
      signOut: mockSignOut,
    });

    render(<Navbar />);

    expect(screen.getByRole('link', { name: 'Browse Spots' })).toBeInTheDocument();

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));

    expect(await screen.findByRole('menuitem', { name: 'Profile Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'View as Student' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('menuitem', { name: 'Go to Admin Dashboard' })
    ).not.toBeInTheDocument();
  });

  it('allows admin viewing as student to open subscription-gated links', async () => {
    const userEventApi = userEvent.setup();

    mockUseAuth.mockReturnValue({
      user: buildUser('admin', 'admin@campus.ca'),
      loading: false,
      hasSubscription: false,
      subscriptionPlan: null,
      signOut: mockSignOut,
    });

    render(<Navbar />);

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));
    await userEventApi.click(await screen.findByRole('menuitem', { name: 'View as Student' }));

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Browse Spots' })).toBeInTheDocument();
    });

    mockPush.mockClear();

    await userEventApi.click(screen.getByRole('link', { name: 'Browse Spots' }));

    expect(mockPush).not.toHaveBeenCalledWith('/pricing?reason=subscription-required');
  });

  it('clears temporary mode on logout', async () => {
    const userEventApi = userEvent.setup();

    window.localStorage.setItem('campus-admin-view-mode', 'student');

    mockUseAuth.mockReturnValue({
      user: buildUser('admin', 'admin@campus.ca'),
      loading: false,
      hasSubscription: true,
      subscriptionPlan: 'premium',
      signOut: mockSignOut,
    });

    render(<Navbar />);

    await userEventApi.click(screen.getByRole('button', { name: 'Open account menu' }));
    await userEventApi.click(await screen.findByRole('menuitem', { name: 'Log out' }));

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });

    expect(window.localStorage.getItem('campus-admin-view-mode')).toBeNull();
  });
});
