// =============================================================================
// MIDDLEWARE FOR ROUTE PROTECTION
// =============================================================================
// This middleware protects /dashboard, /profile, and /admin/dashboard routes.
// - Redirects unauthenticated users to /login
// - Only allows users with the 'admin' role to access /admin/dashboard
//
// See /docs/admin-guide.md and /UX/information-architecture.md for rationale.
// =============================================================================

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const protectedRoutes = ['/dashboard', '/profile', '/admin/dashboard'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only run for protected routes
  if (!protectedRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Get Supabase session from cookies
  const supabaseToken = request.cookies.get('sb-access-token')?.value;
  if (!supabaseToken) {
    // Not authenticated
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // For /admin/dashboard, check for admin role
  if (pathname.startsWith('/admin/dashboard')) {
    // NOTE: This is a placeholder. You must implement a secure server-side check
    // for the user's role in your API/server components as well.
    // Here, we only check a cookie for demonstration; do not rely on this alone.
    const role = request.cookies.get('sb-role')?.value;
    if (role !== 'admin') {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/profile/:path*', '/admin/dashboard/:path*'],
};
