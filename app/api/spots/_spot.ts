import type { Spot } from '@/types';

export interface SpotRow {
  id: string;
  admin_owner_id: string;
  title: string;
  location: string;
  capacity: number;
  spot_type: string;
  experience_features: string[];
  restrictions: string[];
  extension_allowed: boolean;
  extension_ticket_cost: number;
  open_from: string;
  open_until: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export function toSpot(row: SpotRow): Spot {
  return {
    id: row.id,
    adminOwnerId: row.admin_owner_id,
    title: row.title,
    location: row.location,
    capacity: row.capacity,
    spotType: row.spot_type as Spot['spotType'],
    experienceFeatures: row.experience_features,
    restrictions: row.restrictions,
    extensionAllowed: row.extension_allowed,
    extensionTicketCost: row.extension_ticket_cost,
    openFrom: row.open_from,
    openUntil: row.open_until,
    status: row.status as Spot['status'],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
