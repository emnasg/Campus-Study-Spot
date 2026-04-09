// =============================================================================
// SHARED TYPE DEFINITIONS
// =============================================================================
// Place your shared TypeScript types and interfaces in this file.
// Types that are used across multiple components or pages belong here.
//
// STUDENT: Add your own types as you build features. For example:
//   - User type for your auth system
//   - Product/Item types for your core data
//   - API response types
//
// Types specific to a single component can stay in that component's file.
// =============================================================================

/**
 * Example type — demonstrates the pattern for defining shared types.
 * STUDENT: Replace this with your actual application types.
 */
export interface ExampleItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

export type SpotType = 'standard' | 'premium';
export type SpotBookingMode = 'solo' | 'group' | 'both';
export type SpotStatus =
  | 'draft'
  | 'available'
  | 'pending_approval'
  | 'reserved'
  | 'in_use'
  | 'maintenance';

export type SpotMediaType = 'image' | 'video';
export type SpotMediaProvider = 'supabase' | 'cloudinary';

export interface SpotImageVariantSet {
  webp: string;
  avif: string;
}

export interface SpotImageVariants {
  thumb: SpotImageVariantSet;
  card: SpotImageVariantSet;
  full: SpotImageVariantSet;
}

export interface SpotMedia {
  id: string;
  spotId: string;
  storagePath: string;
  signedUrl?: string;
  videoThumbnailUrl: string | null;
  provider: SpotMediaProvider;
  cloudinaryPublicId: string | null;
  optimizedVariants: SpotImageVariants | null;
  mediaType: SpotMediaType;
  isDefaultMedia: boolean;
  displayOrder: number;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  updatedBy: string | null;
}

export interface Spot {
  id: string;
  adminOwnerId: string;
  createdBy: string;
  updatedBy: string;
  title: string;
  location: string;
  capacity: number;
  spotType: SpotType;
  experienceFeatures: string[];
  restrictions: string[];
  allowedBookingMode: SpotBookingMode;
  defaultBookingHours: number;
  maxBookingHours: number;
  extensionAllowed: boolean;
  extensionTicketCost: number;
  openFrom: string;
  openUntil: string;
  status: SpotStatus;
  media: SpotMedia[];
  createdAt: string;
  updatedAt: string;
  description?: string; // Optional description field for Spot
}

export interface SpotHistoryEntry {
  id: string;
  bookingType: BookingType;
  status: BookingStatus;
  startTime: string;
  endTime: string;
  approvedMembersCount: number;
  totalParticipants: number;
  ticketsUsed: number;
  wasExtended: boolean;
  createdAt: string;
}

export interface SpotHistorySummary {
  spotId: string;
  totalBookings: number;
  activeUsers: number;
  history: SpotHistoryEntry[];
}

export interface SpotMineSummaryItem {
  spot: Spot;
  mediaCount: number;
  totalBookings: number;
  activeUsers: number;
}

export type BookingType = 'solo' | 'group';
export type BookingStatus =
  | 'pending_approval'
  | 'reserved'
  | 'in_use'
  | 'completed'
  | 'canceled'
  | 'expired';

export interface Booking {
  id: string;
  spotId: string;
  studentId: string;
  bookingType: BookingType;
  captainId: string | null;
  approvedMembersCount: number;
  approvalDeadline: string | null;
  startTime: string;
  endTime: string;
  wasExtended: boolean;
  ticketsUsed: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export type InviteStatus = 'pending' | 'approved' | 'declined';

export const GROUP_BOOKING_STATE_MODEL = {
  invited: 'pending',
  approved: 'approved',
  pending: 'pending_approval',
  finalized: 'reserved',
} as const;

export const bookingStatusLabelMap: Record<BookingStatus, string> = {
  pending_approval: 'Pending Approval',
  reserved: 'Reserved',
  in_use: 'In Use',
  completed: 'Completed',
  canceled: 'Canceled',
  expired: 'Expired',
};

export const inviteStatusLabelMap: Record<InviteStatus, string> = {
  pending: 'Invited',
  approved: 'Approved',
  declined: 'Declined',
};

export interface BookingMember {
  bookingId: string;
  memberId: string;
  inviteStatus: InviteStatus;
  approvedAt: string | null;
  createdAt: string;
}

export type SubscriptionPlan = 'free' | 'premium';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete';

export interface Subscription {
  id: string;
  studentId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  providerCustomerId: string | null;
  providerSubscriptionId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketBundle {
  id: string;
  bundleName: string;
  ticketsInBundle: number;
  platformPriceCents: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StudentTicketBalance {
  studentId: string;
  ticketsRemaining: number;
  createdAt: string;
  updatedAt: string;
}

export type TicketTransactionType =
  | 'purchase'
  | 'booking_extension'
  | 'admin_adjustment'
  | 'refund';

export interface TicketTransaction {
  id: string;
  studentId: string;
  ticketBundleId: string | null;
  bookingId: string | null;
  transactionType: TicketTransactionType;
  ticketsDelta: number;
  balanceAfter: number;
  note: string | null;
  createdAt: string;
}

/**
 * Standard API response wrapper.
 * Use this pattern to keep your API responses consistent.
 */
export interface ApiResponse<T> {
  data: T;
  message?: string;
}

/**
 * Standard API error response.
 */
export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
  fieldErrors?: Record<string, string[] | undefined>;
}
