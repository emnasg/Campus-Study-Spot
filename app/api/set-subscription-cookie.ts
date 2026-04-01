// =============================================================================
// SET SUBSCRIPTION COOKIE API ROUTE
// =============================================================================
// POST /api/set-subscription-cookie — Sets the has-subscription cookie server-side
// =============================================================================

import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set('has-subscription', 'true', {
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year
    sameSite: 'lax',
    httpOnly: false, // must be false so browser JS can also read it if needed
    secure: process.env.NODE_ENV === 'production',
  });
  return response;
}
