// =============================================================================
// EXAMPLE API ROUTE
// =============================================================================
// Demonstrates the Next.js App Router API route pattern with both GET and POST
// handlers. Use this as a reference for creating your own API routes.
//
// Endpoints:
//   GET  /api/example  — Returns a list of example items
//   POST /api/example  — Creates a new example item
//
// Key patterns demonstrated:
//   - TypeScript request/response typing
//   - Try/catch error handling
//   - Proper HTTP status codes (200, 201, 400, 500)
//   - NextResponse.json() usage
//   - Request body parsing and validation
//
// See /docs/api-routes.md for detailed guidance on creating API routes.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import type { ExampleItem, ApiResponse, ApiError } from '@/types';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';

const createExampleItemSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  description: z.string().trim().min(1, 'Description is required'),
});

interface ExampleItemRow {
  id: string;
  title: string;
  description: string;
  created_at: string;
}

function toExampleItem(row: ExampleItemRow): ExampleItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    createdAt: row.created_at,
  };
}

/**
 * GET /api/example
 * Returns a list of example items.
 * Demonstrates the collection response pattern.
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
        message: 'You must be signed in to view items',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const { data, error } = await supabase
      .from('example_items')
      .select('id, title, description, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    const response: ApiResponse<ExampleItem[]> = {
      data: (data ?? []).map(toExampleItem),
      message: 'Items retrieved successfully',
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error('Error fetching items:', error);

    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to fetch items',
      statusCode: 500,
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}

/**
 * POST /api/example
 * Creates a new example item.
 * Demonstrates request body parsing, validation, and the created response pattern.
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
        message: 'You must be signed in to create an item',
        statusCode: 401,
      };
      return NextResponse.json(errorResponse, { status: 401 });
    }

    const body = await request.json().catch(() => null);

    if (!body || typeof body !== 'object') {
      const errorResponse: ApiError = {
        error: 'Bad Request',
        message: 'Request body must be valid JSON',
        statusCode: 400,
      };
      return NextResponse.json(errorResponse, { status: 400 });
    }

    const parsedBody = createExampleItemSchema.safeParse(body);

    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error: 'Bad Request',
          message: 'Validation failed',
          statusCode: 400,
          fieldErrors: parsedBody.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { title, description } = parsedBody.data;

    const { data, error } = await supabase
      .from('example_items')
      .insert({
        title,
        description,
        user_id: user.id,
      })
      .select('id, title, description, created_at')
      .single();

    if (error) {
      if (error.code === '42501') {
        const forbiddenResponse: ApiError = {
          error: 'Forbidden',
          message: 'You do not have permission to create this item',
          statusCode: 403,
        };
        return NextResponse.json(forbiddenResponse, { status: 403 });
      }

      throw error;
    }

    const response: ApiResponse<ExampleItem> = {
      data: toExampleItem(data as ExampleItemRow),
      message: 'Item created successfully',
    };

    // Return 201 Created for successful creation
    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error creating item:', error);

    const errorResponse: ApiError = {
      error: 'Internal Server Error',
      message: 'Failed to create item',
      statusCode: 500,
    };

    return NextResponse.json(errorResponse, { status: 500 });
  }
}
