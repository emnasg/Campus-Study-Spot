import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import type { Spot } from '@/types';
import { createClient } from '@/lib/supabase/server';

const createSpotSchema = z
  .object({
    title: z.string().min(1),
    location: z.string().min(1),
    capacity: z.coerce.number().int().positive(),
    spotType: z.enum(['standard', 'premium']),
    experienceFeatures: z.array(z.string()).default([]),
    restrictions: z.array(z.string()).default([]),
    extensionAllowed: z.boolean(),
    extensionTicketCost: z.coerce.number().int().nonnegative(),
    openFrom: z.string().time(),
    openUntil: z.string().time(),
  })
  .superRefine((data, ctx) => {
    // Enforce open_from < open_until at the request-validation layer
    if (data.openFrom >= data.openUntil) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['openFrom'],
        message: 'Opening time must be earlier than closing time.',
      });
    }

    // Enforce relationship between extensionAllowed and extensionTicketCost
    if (data.extensionAllowed) {
      if (data.extensionTicketCost <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'Extension ticket cost must be a positive integer when extensions are allowed.',
        });
      }
    } else {
      if (data.extensionTicketCost > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['extensionTicketCost'],
          message: 'Extension ticket cost must be 0 when extensions are not allowed.',
        });
      }
    }
  });
function normalizeTimeFilterValue(value: string | null | undefined): string | null {
  if (!value) return null;
  // Try to parse HH:MM or HH:MM:SS format
  const match = value.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const second = match[3] ? parseInt(match[3], 10) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

function normalizeRestrictionFilterValues(values: string[]): string[] {
  return [...new Set(values.filter((v) => v.trim()))];
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Extract query filters
    const { searchParams } = new URL(request.url);
    const spotType = searchParams.get('spotType');
    const status = searchParams.get('status');
    const timeParam = searchParams.get('time');
    const restrictionParams = searchParams.getAll('restriction');

    // Normalize filters
    const selectedTime = normalizeTimeFilterValue(timeParam);
    const restrictions = normalizeRestrictionFilterValues(restrictionParams);

    // Build query
    let query = supabase.from('spots').select('*');

    if (spotType) {
      query = query.eq('spot_type', spotType);
    }
    if (status) {
      query = query.eq('status', status);
    }
    if (selectedTime) {
      query = query.lte('open_from', selectedTime).gte('open_until', selectedTime);
    }
    if (restrictions.length > 0) {
      query = query.overlaps('restrictions', restrictions);
    }

    query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    return NextResponse.json(data as Spot[]);
  } catch (err) {
    console.error('Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user is admin (has role 'admin' in auth metadata)
    const isAdmin = user.user_metadata?.role === 'admin';
    if (!isAdmin) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();

    // Validate input
    const validation = createSpotSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: 'Validation error',
          issues: validation.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
        { status: 400 }
      );
    }

    const {
      title,
      location,
      capacity,
      spotType,
      experienceFeatures,
      restrictions,
      extensionAllowed,
      extensionTicketCost,
      openFrom,
      openUntil,
    } = validation.data;

    // Validate time format
    if (!/^\d{2}:\d{2}(:\d{2})?$/.test(openFrom) || !/^\d{2}:\d{2}(:\d{2})?$/.test(openUntil)) {
      return NextResponse.json(
        { error: 'Invalid time format for openFrom or openUntil' },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from('spots')
      .insert([
        {
          admin_owner_id: user.id,
          title,
          location,
          capacity,
          spot_type: spotType,
          experience_features: experienceFeatures,
          restrictions,
          extension_allowed: extensionAllowed,
          extension_ticket_cost: extensionTicketCost,
          open_from: openFrom,
          open_until: openUntil,
          status: 'pending_approval',
        },
      ])
      .select()
      .single();

    if (error) {
      if (error.code === '42501') {
        console.error('POST /api/spots denied by RLS policy', error);
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      console.error('Database error:', error);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    return NextResponse.json(data as Spot, { status: 201 });
  } catch (err) {
    console.error('Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
