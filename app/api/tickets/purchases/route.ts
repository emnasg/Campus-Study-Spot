// =============================================================================
// TICKET PURCHASES API ROUTE
// =============================================================================
// Endpoints:
//   POST /api/tickets/purchases  — Purchase a ticket bundle and add to balance
//
// Purchase flow:
//   1. Validate the ticket bundle exists and is active.
//   2. Create a ticket transaction record.
//   3. Update (or create) the student's ticket balance.
//
// Note: Payment processing (Stripe, etc.) would be handled upstream in a
// real implementation. This endpoint assumes payment has been successful.
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { StudentTicketBalance, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';
import { z } from 'zod';

const purchaseTicketsSchema = z.object({
  bundleId: z.string().uuid('bundleId must be a valid UUID'),
});

interface TicketBundleRow {
  id: string;
  bundle_name: string;
  tickets_in_bundle: number;
  platform_price_cents: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface StudentTicketBalanceRow {
  student_id: string;
  tickets_remaining: number;
  created_at: string;
  updated_at: string;
}

function toStudentTicketBalance(row: StudentTicketBalanceRow): StudentTicketBalance {
  return {
    studentId: row.student_id,
    ticketsRemaining: row.tickets_remaining,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * POST /api/tickets/purchases
 * Purchases a ticket bundle and adds tickets to the student's balance.
 * Assumes payment has already been processed successfully.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to purchase tickets',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    // Parse request body
    let payload;
    try {
      payload = await request.json();
    } catch {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Invalid request body',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Validate request body
    const validation = purchaseTicketsSchema.safeParse(payload);
    if (!validation.success) {
      const fieldErrors: Record<string, string[]> = {};
      validation.error.issues.forEach((err) => {
        const path = err.path.join('.');
        if (!fieldErrors[path]) fieldErrors[path] = [];
        fieldErrors[path].push(err.message);
      });

      const errorResponse: ApiError = {
        error: 'Validation Error',
        message: 'Invalid purchase request',
        statusCode: 400,
        fieldErrors,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const { bundleId } = validation.data;

    // Step 1: Fetch and validate the ticket bundle
    const { data: bundleData, error: bundleError } = await supabase
      .from('ticket_bundles')
      .select('*')
      .eq('id', bundleId)
      .maybeSingle();

    if (bundleError) {
      if (isRlsPolicyDenied(bundleError)) {
        logRlsPolicyDenied('POST /api/tickets/purchases (bundle lookup)', bundleError);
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

    if (!bundle.is_active) {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'This ticket bundle is no longer available for purchase',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    // Step 2: Get current ticket balance
    const { data: balanceData, error: balanceError } = await supabase
      .from('student_ticket_balances')
      .select('*')
      .eq('student_id', user.id)
      .maybeSingle();

    if (balanceError) {
      if (isRlsPolicyDenied(balanceError)) {
        logRlsPolicyDenied('POST /api/tickets/purchases (balance lookup)', balanceError);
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
    const newBalance = currentBalance + bundle.tickets_in_bundle;

    // Step 3: Update (or create) ticket balance
    const { error: updateBalanceError } = await supabase.from('student_ticket_balances').upsert({
      student_id: user.id,
      tickets_remaining: newBalance,
      updated_at: new Date().toISOString(),
    });

    if (updateBalanceError) {
      if (isRlsPolicyDenied(updateBalanceError)) {
        logRlsPolicyDenied('POST /api/tickets/purchases (balance update)', updateBalanceError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance update blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw updateBalanceError;
    }

    // Step 4: Record the transaction
    const { error: transactionError } = await supabase.from('ticket_transactions').insert({
      student_id: user.id,
      ticket_bundle_id: bundleId,
      booking_id: null,
      transaction_type: 'purchase',
      tickets_delta: bundle.tickets_in_bundle,
      balance_after: newBalance,
      note: `Purchased ${bundle.bundle_name}: ${bundle.tickets_in_bundle} tickets`,
    });

    if (transactionError) {
      if (isRlsPolicyDenied(transactionError)) {
        logRlsPolicyDenied('POST /api/tickets/purchases (transaction creation)', transactionError);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Transaction recording blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw transactionError;
    }

    // Step 5: Return the updated balance
    const updatedBalance: StudentTicketBalance = {
      studentId: user.id,
      ticketsRemaining: newBalance,
      createdAt: balanceData?.created_at ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const response: ApiResponse<StudentTicketBalance> = {
      data: updatedBalance,
      message: 'Ticket purchase successful',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('POST /api/tickets/purchases error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to process ticket purchase',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
