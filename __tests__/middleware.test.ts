import { describe, it, expect } from 'vitest';
import { proxy as middleware } from '../proxy';

function mockRequest(path: string, cookies: Record<string, string> = {}) {
  // Use a plain object and cast as any to satisfy NextRequest type for testing
  return {
    nextUrl: { pathname: path, search: '', href: `http://localhost${path}` },
    cookies: {
      get: (name: string) => (cookies[name] ? { value: cookies[name] } : undefined),
      getAll: () => Object.entries(cookies).map(([name, value]) => ({ name, value })),
    },
    url: `http://localhost${path}`,
  } as any;
}

function isNextResponseNext(res: any) {
  // NextResponse.next() returns a Response with status 200 and x-middleware-next header
  return res && res.status === 200 && res.headers.get('x-middleware-next') === '1';
}

describe('middleware route protection', () => {
  it('allows access to unprotected routes', async () => {
    const req = mockRequest('/');
    const res = await middleware(req);
    expect(isNextResponseNext(res)).toBe(true);
  });

  it('redirects unauthenticated users from /dashboard', async () => {
    const req = mockRequest('/dashboard');
    const res = await middleware(req);
    expect(res.headers.get('location')).toContain('/login');
  });

  it('redirects unauthenticated users from /profile', async () => {
    const req = mockRequest('/profile');
    const res = await middleware(req);
    expect(res.headers.get('location')).toContain('/login');
  });

  it('redirects unauthenticated users from /admin/dashboard', async () => {
    const req = mockRequest('/admin/dashboard');
    const res = await middleware(req);
    expect(res.headers.get('location')).toContain('/login');
  });

  it('allows authenticated user to /dashboard', async () => {
    const req = mockRequest('/dashboard', { 'sb-access-token': 'token' });
    const res = await middleware(req);
    expect(isNextResponseNext(res)).toBe(true);
  });

  it('allows authenticated user with Supabase auth cookie to /dashboard', async () => {
    const req = mockRequest('/dashboard', { 'sb-project-ref-auth-token': 'token' });
    const res = await middleware(req);
    expect(isNextResponseNext(res)).toBe(true);
  });

  it('allows authenticated user to /profile', async () => {
    const req = mockRequest('/profile', { 'sb-access-token': 'token' });
    const res = await middleware(req);
    expect(isNextResponseNext(res)).toBe(true);
  });

  it('redirects non-admin user from /admin/dashboard', async () => {
    const req = mockRequest('/admin/dashboard', { 'sb-access-token': 'token', 'sb-role': 'user' });
    const res = await middleware(req);
    expect(res.headers.get('location')).toContain('/dashboard');
    expect(res.headers.get('location')).toContain('reason=admin_required');
  });

  it('allows admin user to /admin/dashboard', async () => {
    const req = mockRequest('/admin/dashboard', { 'sb-access-token': 'token', 'sb-role': 'admin' });
    const res = await middleware(req);
    expect(isNextResponseNext(res)).toBe(true);
  });

  it('includes auth_required reason when redirecting unauthenticated users to login', async () => {
    const req = mockRequest('/dashboard');
    const res = await middleware(req);
    expect(res.headers.get('location')).toContain('/login');
    expect(res.headers.get('location')).toContain('reason=auth_required');
  });

  it('preserves redirect parameter when redirecting to login', async () => {
    const req = mockRequest('/dashboard');
    const res = await middleware(req);
    const location = res.headers.get('location');
    expect(location).toContain('redirect=%2Fdashboard');
  });

  it('includes admin_required reason when redirecting non-admin from admin route', async () => {
    const req = mockRequest('/admin/dashboard', { 'sb-access-token': 'token', 'sb-role': 'user' });
    const res = await middleware(req);
    const location = res.headers.get('location');
    expect(location).toContain('reason=admin_required');
  });
});
