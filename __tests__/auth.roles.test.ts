import { describe, expect, it } from 'vitest';
import type { User } from '@supabase/supabase-js';
import { getUserRole, isAdminUser } from '@/lib/auth/roles';

function buildUser(partial: Partial<User>): User {
  return {
    id: partial.id ?? 'user-1',
    app_metadata: partial.app_metadata ?? {},
    user_metadata: partial.user_metadata ?? {},
    aud: partial.aud ?? 'authenticated',
    created_at: partial.created_at ?? new Date().toISOString(),
  } as User;
}

describe('auth role helpers', () => {
  it('prefers app metadata role when available', () => {
    const user = buildUser({
      app_metadata: { role: 'admin' },
      user_metadata: { role: 'user' },
    });

    expect(getUserRole(user)).toBe('admin');
    expect(isAdminUser(user)).toBe(true);
  });

  it('falls back to user metadata role when app metadata role is missing', () => {
    const user = buildUser({
      app_metadata: {},
      user_metadata: { role: 'admin' },
    });

    expect(getUserRole(user)).toBe('admin');
    expect(isAdminUser(user)).toBe(true);
  });

  it('returns null for unsupported role values', () => {
    const user = buildUser({
      app_metadata: { role: 'owner' },
      user_metadata: { role: 'moderator' },
    });

    expect(getUserRole(user)).toBeNull();
    expect(isAdminUser(user)).toBe(false);
  });
});
