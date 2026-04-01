import { describe, expect, it } from 'vitest';

import { getSafeInternalRedirectPath } from '@/lib/navigation/safe-redirect';

describe('getSafeInternalRedirectPath', () => {
  it('keeps safe internal absolute paths', () => {
    expect(getSafeInternalRedirectPath('/dashboard')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('/dashboard/spots/spot-1')).toBe('/dashboard/spots/spot-1');
    expect(getSafeInternalRedirectPath('/profile?checkout=success')).toBe(
      '/profile?checkout=success'
    );
  });

  it('falls back for null or empty values', () => {
    expect(getSafeInternalRedirectPath(null)).toBe('/dashboard');
    expect(getSafeInternalRedirectPath(undefined)).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('   ')).toBe('/dashboard');
  });

  it('rejects external or protocol-relative targets', () => {
    expect(getSafeInternalRedirectPath('https://attacker.example')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('http://attacker.example')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('//attacker.example')).toBe('/dashboard');
  });

  it('rejects non-absolute paths', () => {
    expect(getSafeInternalRedirectPath('dashboard')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('../admin')).toBe('/dashboard');
  });

  it('rejects malicious encoded payloads', () => {
    expect(getSafeInternalRedirectPath('%2F%2Fattacker.example')).toBe('/dashboard');
    expect(getSafeInternalRedirectPath('%252F%252Fattacker.example')).toBe('/dashboard');
  });

  it('rejects control characters', () => {
    expect(getSafeInternalRedirectPath('/dashboard\n/admin')).toBe('/dashboard');
  });

  it('supports a custom fallback', () => {
    expect(getSafeInternalRedirectPath(null, '/profile')).toBe('/profile');
    expect(getSafeInternalRedirectPath('https://attacker.example', '/profile')).toBe('/profile');
  });
});
