// =============================================================================
// SET SUBSCRIPTION COOKIE API ROUTE
// =============================================================================
// POST /api/set-subscription-cookie — Sets the has-subscription cookie server-side
//
// Purpose: After a successful Stripe checkout payment, the client calls this
// endpoint to set a cookie that protects the user from being redirected to the
// pricing page while the Stripe webhook processes and creates the subscription
// in the database. The cookie is cleared once refreshSubscription() confirms
// the subscription in the database.
// =============================================================================

import { NextResponse } from 'next/server';

export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set('has-subscription', 'true', {
    path: '/',
    maxAge: 60 * 5, // 5 minutes - gives webhook time to process and user time to navigate
    sameSite: 'lax',
    httpOnly: false, // must be false so browser JS can also read it if needed
    secure: process.env.NODE_ENV === 'production',
  });

  // Log for debugging
  if (process.env.NODE_ENV === 'development') {
    console.log('[SET-SUBSCRIPTION-COOKIE] Setting has-subscription cookie for 5 minutes');
  }

  return response;
}
