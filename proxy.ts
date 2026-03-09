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

function createRedirectResponse(url: URL, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);

  response.cookies.getAll().forEach(({ name, value, ...options }) => {
    redirectResponse.cookies.set(name, value, options);
  });

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const { supabaseUrl, supabaseAnonKey } = getSupabasePublicConfig();

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isProtectedUserRoute = pathname.startsWith('/dashboard') || pathname.startsWith('/profile');
  const isAdminRoute = pathname.startsWith('/admin');

  if ((isProtectedUserRoute || isAdminRoute) && !user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return createRedirectResponse(loginUrl, response);
  }

  if (isAdminRoute && user && !isAdminUser(user)) {
    return createRedirectResponse(new URL('/dashboard', request.url), response);
  }

  return response;
}

export const config = {
  matcher: ['/dashboard/:path*', '/profile/:path*', '/admin/:path*'],
};
