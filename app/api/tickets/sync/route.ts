import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import type { ApiError, ApiResponse, StudentTicketBalance } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2026-03-25.dahlia',
});

interface TicketBundleRow {
  id: string;
  bundle_name: string;
  tickets_in_bundle: number;
}

interface StudentTicketBalanceRow {
  student_id: string;
  tickets_remaining: number;
  created_at: string;
  updated_at: string;
}

interface TicketSyncResponse {
  synced: boolean;
  alreadyProcessed: boolean;
  bundleId: string;
  ticketsAdded: number;
  balance: StudentTicketBalance;
}

export async function POST(request: NextRequest) {
  try {
    const sessionId = request.nextUrl.searchParams.get('ticket_session_id');
    if (!sessionId) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Missing required query parameter: ticket_session_id',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to sync ticket purchases',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    // Ticket balance and transaction writes are admin-only by RLS policy.
    // We authenticate the requester above, then use the trusted service client
    // to perform scoped writes for that authenticated student id.
    const adminSupabase = createServiceClient();

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.mode !== 'payment' || session.payment_status !== 'paid') {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Ticket checkout session is not in a paid state',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const metadataStudentId = session.metadata?.student_id;
    const purchaseType = session.metadata?.purchase_type;
    const bundleId = session.metadata?.bundle_id;

    if (metadataStudentId !== user.id || purchaseType !== 'ticket_bundle' || !bundleId) {
      const errorResponse: ApiError = {
        error: 'Forbidden',
        message: 'Checkout session does not belong to the authenticated user',
        statusCode: 403,
      };
      return NextResponse.json(errorResponse, { status: 403 });
    }

    const idempotencyNote = `stripe_session:${sessionId}`;

    const { data: bundleData, error: bundleError } = await adminSupabase
      .from('ticket_bundles')
      .select('id, bundle_name, tickets_in_bundle')
      .eq('id', bundleId)
      .maybeSingle();

    if (bundleError) {
      if (isRlsPolicyDenied(bundleError)) {
        logRlsPolicyDenied('POST /api/tickets/sync (bundle lookup)', bundleError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket bundle access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw bundleError;
    }

    if (!bundleData) {
      const errorResponse: ApiError = {
        error: 'Not Found',
        message: 'Ticket bundle not found',
        statusCode: 404,
      };
      return NextResponse.json(errorResponse, { status: 404 });
    }

    const bundle = bundleData as TicketBundleRow;

    const { data: balanceData, error: balanceError } = await adminSupabase
      .from('student_ticket_balances')
      .select('*')
      .eq('student_id', user.id)
      .maybeSingle();

    if (balanceError) {
      if (isRlsPolicyDenied(balanceError)) {
        logRlsPolicyDenied('POST /api/tickets/sync (balance lookup)', balanceError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw balanceError;
    }

    const currentBalance = (balanceData as StudentTicketBalanceRow | null)?.tickets_remaining ?? 0;
    const createdAt =
      (balanceData as StudentTicketBalanceRow | null)?.created_at ?? new Date().toISOString();

    const newBalance = currentBalance + bundle.tickets_in_bundle;

    const { error: transactionError } = await adminSupabase.from('ticket_transactions').insert({
      student_id: user.id,
      ticket_bundle_id: bundle.id,
      booking_id: null,
      transaction_type: 'purchase',
      tickets_delta: bundle.tickets_in_bundle,
      balance_after: newBalance,
      note: idempotencyNote,
    });

    if (transactionError) {
      if (isRlsPolicyDenied(transactionError)) {
        logRlsPolicyDenied('POST /api/tickets/sync (transaction insert)', transactionError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Transaction recording blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }

      // Duplicate note means this Stripe session has already been synced.
      const transactionErrorMessage = (transactionError as { message?: string } | null)?.message;
      const isDuplicateSync =
        typeof transactionErrorMessage === 'string' &&
        (transactionErrorMessage.includes('duplicate key value') ||
          transactionErrorMessage.includes('uq_ticket_transactions_student_note_purchase_stripe'));

      if (isDuplicateSync) {
        const { data: existingTransaction } = await adminSupabase
          .from('ticket_transactions')
          .select('id, balance_after')
          .eq('student_id', user.id)
          .eq('transaction_type', 'purchase')
          .eq('note', idempotencyNote)
          .maybeSingle();

        const { data: currentBalanceRow } = await adminSupabase
          .from('student_ticket_balances')
          .select('tickets_remaining')
          .eq('student_id', user.id)
          .maybeSingle();

        const response: ApiResponse<TicketSyncResponse> = {
          data: {
            synced: true,
            alreadyProcessed: true,
            bundleId: bundle.id,
            ticketsAdded: 0,
            balance: {
              studentId: user.id,
              ticketsRemaining:
                currentBalanceRow?.tickets_remaining ??
                existingTransaction?.balance_after ??
                currentBalance,
              createdAt,
              updatedAt: new Date().toISOString(),
            },
          },
          message: 'Ticket purchase was already processed for this checkout session',
        };

        return NextResponse.json(response, { status: 200 });
      }

      throw transactionError;
    }

    const { error: upsertBalanceError } = await adminSupabase
      .from('student_ticket_balances')
      .upsert({
        student_id: user.id,
        tickets_remaining: newBalance,
        updated_at: new Date().toISOString(),
      });

    if (upsertBalanceError) {
      if (isRlsPolicyDenied(upsertBalanceError)) {
        logRlsPolicyDenied('POST /api/tickets/sync (balance update)', upsertBalanceError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance update blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw upsertBalanceError;
    }

    const response: ApiResponse<TicketSyncResponse> = {
      data: {
        synced: true,
        alreadyProcessed: false,
        bundleId: bundle.id,
        ticketsAdded: bundle.tickets_in_bundle,
        balance: {
          studentId: user.id,
          ticketsRemaining: newBalance,
          createdAt,
          updatedAt: new Date().toISOString(),
        },
      },
      message: 'Ticket purchase synced successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/tickets/sync error:', error);
    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to sync ticket purchase',
      statusCode: 500,
    };
    return NextResponse.json(errorResponse, { status: 500 });
  }
}
