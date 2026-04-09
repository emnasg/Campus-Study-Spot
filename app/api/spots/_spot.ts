import type { Spot, SpotMedia } from '@/types';

export interface SpotRow {
  id: string;
  admin_owner_id: string;
  created_by: string;
  updated_by: string;
  title: string;
  location: string;
  capacity: number;
  spot_type: string;
  experience_features: string[];
  restrictions: string[];
  allowed_booking_mode: string;
  default_booking_hours: number;
  max_booking_hours: number;
  extension_allowed: boolean;
  extension_ticket_cost: number;
  open_from: string;
  open_until: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface SpotMediaRow {
  id: string;
  spot_id: string;
  storage_path: string;
  signed_url?: string;
  video_thumbnail_url?: string | null;
  media_provider?: 'supabase' | 'cloudinary';
  cloudinary_public_id?: string | null;
  optimized_variants?: SpotMedia['optimizedVariants'];
  media_type: string;
  is_default_media?: boolean;
  display_order: number;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
}

export function toSpotMedia(row: SpotMediaRow): SpotMedia {
  return {
    id: row.id,
    spotId: row.spot_id,
    storagePath: row.storage_path,
    signedUrl: row.signed_url,
    videoThumbnailUrl: row.video_thumbnail_url ?? null,
    provider: row.media_provider ?? 'supabase',
    cloudinaryPublicId: row.cloudinary_public_id ?? null,
    optimizedVariants: row.optimized_variants ?? null,
    mediaType: row.media_type as SpotMedia['mediaType'],
    isDefaultMedia: row.is_default_media ?? false,
    displayOrder: row.display_order,
    uploadedBy: row.uploaded_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  };
}

export function toSpot(row: SpotRow, mediaRows?: SpotMediaRow[]): Spot {
  return {
    id: row.id,
    adminOwnerId: row.admin_owner_id,
    createdBy: row.created_by,
    updatedBy: row.updated_by,
    title: row.title,
    location: row.location,
    capacity: row.capacity,
    spotType: row.spot_type as Spot['spotType'],
    experienceFeatures: row.experience_features,
    restrictions: row.restrictions,
    allowedBookingMode: row.allowed_booking_mode as Spot['allowedBookingMode'],
    defaultBookingHours: row.default_booking_hours,
    maxBookingHours: row.max_booking_hours,
    extensionAllowed: row.extension_allowed,
    extensionTicketCost: row.extension_ticket_cost,
    openFrom: row.open_from,
    openUntil: row.open_until,
    status: row.status as Spot['status'],
    media: (mediaRows || []).map(toSpotMedia),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
