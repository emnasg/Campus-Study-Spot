// =============================================================================
// CREATE FREE SUBSCRIPTION API ROUTE
// =============================================================================
// POST /api/subscriptions/free — Creates a Free subscription for the authenticated user
// =============================================================================

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user already has a subscription
    const { data: existing } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('student_id', user.id)
      .eq('status', 'active')
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ error: 'Subscription already exists' }, { status: 400 });
    }

    // Create Free subscription
    const { error: insertError } = await supabase.from('subscriptions').insert([
      {
        student_id: user.id,
        plan: 'free',
        status: 'active',
      },
    ]);
    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
