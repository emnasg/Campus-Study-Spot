// =============================================================================
// PROXY STUB (formerly middleware.ts)
// =============================================================================
// Next.js 16 renamed middleware to proxy. The proxy runs before every matched
// request using the Node.js runtime and is the right place to implement route
// protection, authentication checks, role-based access control (RBAC), and
// redirects.
//
// Currently this file does nothing — it is intentionally left for your team
// to implement as part of your authentication and authorization work.
//
// STUDENT: When you have implemented authentication, this is where you would:
// - Check if a user is authenticated before allowing access to protected routes
// - Check if a user has the required role (e.g. 'admin') for admin-only routes
// - Redirect unauthenticated users to the login page
// - Redirect unauthorized users to an appropriate error or home page
//
// Important: Proxy alone is not sufficient for security — always validate
// permissions on the server side as well (in your API routes or Server Actions)
//
// Helpful resources:
// - Next.js Proxy: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
// - See /docs/admin-guide.md for context on protecting the admin route
// - Your chosen auth provider will have specific proxy/middleware examples
//   in their own documentation — refer to those when implementing
//
// The matcher config below shows which routes proxy would typically apply to.
// Update the matcher when you have auth implemented.
//
// export const config = {
//   matcher: [
//     '/admin/:path*',
//     '/dashboard/:path*',
//     '/profile/:path*',
//   ]
// }
// =============================================================================

import { NextResponse, type NextRequest } from 'next/server';

// =============================================================================
// PROXY FOR ROUTE PROTECTION (migrated from middleware.ts)
// =============================================================================
// This proxy protects /dashboard, /profile, and /admin/dashboard routes.
// - Redirects unauthenticated users to /login
// - Only allows users with the 'admin' role to access /admin/dashboard
//
// See /docs/admin-guide.md and /UX/information-architecture.md for rationale.
// =============================================================================

const protectedRoutes = ['/dashboard', '/profile', '/admin/dashboard'];

const hasSupabaseSessionCookie = (request: NextRequest): boolean => {
  const legacyToken = request.cookies.get('sb-access-token')?.value;
  if (legacyToken) {
    return true;
  }

  const authTokenPattern = /^sb-.*-auth-token(?:\.\d+)?$/;
  return request.cookies
    .getAll()
    .some((cookie) => authTokenPattern.test(cookie.name) && cookie.value.length > 0);
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only run for protected routes
  if (!protectedRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Detect Supabase session cookies. Support legacy sb-access-token and
  // current sb-<project-ref>-auth-token cookie names.
  if (!hasSupabaseSessionCookie(request)) {
    // Not authenticated
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    loginUrl.searchParams.set('reason', 'auth_required');
    return NextResponse.redirect(loginUrl);
  }

  // For /admin/dashboard, check for admin role
  if (pathname.startsWith('/admin/dashboard')) {
    // NOTE: This is a placeholder. You must implement a secure server-side check
    // for the user's role in your API/server components as well.
    // Here, we only check a cookie for demonstration; do not rely on this alone.
    const role = request.cookies.get('sb-role')?.value;
    if (role !== 'admin') {
      const dashboardUrl = new URL('/dashboard', request.url);
      dashboardUrl.searchParams.set('reason', 'admin_required');
      return NextResponse.redirect(dashboardUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/profile/:path*', '/admin/dashboard/:path*'],
};
