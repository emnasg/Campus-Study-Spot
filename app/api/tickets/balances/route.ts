// =============================================================================
// TICKET BALANCES API ROUTE
// =============================================================================
// Endpoints:
//   GET  /api/tickets/balances  — Returns the authenticated student's ticket balance
//
// If no balance row exists yet, returns a zero-ticket synthetic balance
// rather than null, so the frontend always has a defined numeric value.
//
// See /docs/api-routes.md for the full API contract reference.
// =============================================================================

import { NextResponse } from 'next/server';
import type { StudentTicketBalance, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { isRlsPolicyDenied, logRlsPolicyDenied } from '@/lib/supabase/rls';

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
 * GET /api/tickets/balances
 * Returns the authenticated student's current ticket balance.
 * Returns 0 tickets when no balance row exists.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      const errorResponse: ApiError = {
        error: 'Unauthorized',
        message: 'You must be signed in to view your ticket balance',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase
      .from('student_ticket_balances')
      .select('*')
      .eq('student_id', user.id)
      .maybeSingle();

    if (error) {
      if (isRlsPolicyDenied(error)) {
        logRlsPolicyDenied('GET /api/tickets/balances', error);
        return NextResponse.json(
          {
            error: 'Forbidden',
            message: 'Ticket balance access blocked by policy',
            statusCode: 403,
          },
          { status: 403 }
        );
      }
      throw error;
    }

    const balance: StudentTicketBalance = data
      ? toStudentTicketBalance(data)
      : {
          studentId: user.id,
          ticketsRemaining: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    const response: ApiResponse<StudentTicketBalance> = {
      data: balance,
      message: 'Ticket balance retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('GET /api/tickets/balances error:', error);
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: 'Failed to retrieve ticket balance',
        statusCode: 500,
      },
      { status: 500 }
    );
  }
}
