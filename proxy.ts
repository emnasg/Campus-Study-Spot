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

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isAdminUser } from '@/lib/auth/roles';
import { getSupabasePublicConfig } from '@/lib/supabase/config';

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

// SECTION: Safe redirect behavior with session cookie preservation.
// This helper ensures any Supabase-refreshed auth cookies are copied onto
// redirect responses so session state stays consistent after navigation.
function createRedirectResponse(url: URL, response: NextResponse) {
  // Create a redirect response that preserves any auth cookie updates made
  // during this proxy run (for example, refreshed Supabase session cookies).
  const redirectResponse = NextResponse.redirect(url);

  response.cookies.getAll().forEach(({ name, value, ...options }) => {
    redirectResponse.cookies.set(name, value, options);
  });

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isServerActionRequest = request.method === 'POST' && request.headers.has('next-action');

  // Server Actions use a special internal POST protocol. Redirecting or rewriting
  // these requests in proxy can cause "Invalid Server Actions request" errors.
  // Authorization is still enforced inside server actions themselves.
  // Keep this bypass narrow to avoid accidentally skipping auth checks for
  // regular protected-route form POSTs.
  if (isServerActionRequest) {
    return NextResponse.next();
  }

  // Read public Supabase project settings used by the SSR client.
  const { supabaseUrl, supabaseAnonKey } = getSupabasePublicConfig();

  // Create a mutable response so Supabase can write updated cookies.
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Build a Supabase server client that reads cookies from the incoming
  // request and writes refreshed cookies back onto the outgoing response.
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // Only run for protected routes
  if (!protectedRoutes.some((route) => pathname.startsWith(route))) {
    return NextResponse.next();
  }

  // Resolve the authenticated user from the Supabase session cookie.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // SECTION: Authentication gate for /dashboard, /profile, and /admin/dashboard.
  // Unauthenticated users are redirected to /login and the target path is
  // preserved so they can be returned after successful sign-in.
  // If no user is found, redirect to login and preserve the destination path
  // so the app can return the user after successful authentication.
  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return createRedirectResponse(loginUrl, response);
  }

  // SECTION: Role-based gate for /admin/dashboard.
  // Authenticated users must also have the admin role to access admin routes.
  // Admin-only guard: authenticated users without the admin role cannot
  // access /admin/dashboard and are redirected to the regular dashboard.
  if (pathname.startsWith('/admin/dashboard')) {
    if (!isAdminUser(user)) {
      return createRedirectResponse(new URL('/dashboard', request.url), response);
    }
  }

  // Auth and role checks passed; continue to the requested route.
  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/profile/:path*', '/admin/dashboard/:path*'],
};
