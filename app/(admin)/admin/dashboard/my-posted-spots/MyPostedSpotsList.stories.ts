import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import MyPostedSpotsList from './MyPostedSpotsList';
import type { SpotMineSummaryItem } from '@/types';

const sampleSummaries: SpotMineSummaryItem[] = [
  {
    spot: {
      id: 'spot-story-1',
      adminOwnerId: 'admin-1',
      createdBy: 'admin-1',
      updatedBy: 'admin-1',
      title: 'Library Focus Pod',
      location: 'Main Library, Level 2',
      capacity: 4,
      spotType: 'standard',
      experienceFeatures: ['quiet'],
      restrictions: ['students_only'],
      allowedBookingMode: 'both',
      defaultBookingHours: 1,
      maxBookingHours: 2,
      extensionAllowed: true,
      extensionTicketCost: 2,
      openFrom: '08:00:00',
      openUntil: '22:00:00',
      status: 'available',
      media: [],
      createdAt: '2026-04-01T12:00:00.000Z',
      updatedAt: '2026-04-01T12:00:00.000Z',
    },
    mediaCount: 0,
    totalBookings: 12,
    activeUsers: 3,
  },
  {
    spot: {
      id: 'spot-story-2',
      adminOwnerId: 'admin-1',
      createdBy: 'admin-1',
      updatedBy: 'admin-1',
      title: 'Engineering Collaboration Room',
      location: 'Building B, Floor 1',
      capacity: 8,
      spotType: 'premium',
      experienceFeatures: ['whiteboard', 'dual_monitors'],
      restrictions: ['premium_only'],
      allowedBookingMode: 'both',
      defaultBookingHours: 1,
      maxBookingHours: 3,
      extensionAllowed: true,
      extensionTicketCost: 3,
      openFrom: '09:00:00',
      openUntil: '20:00:00',
      status: 'reserved',
      media: [],
      createdAt: '2026-04-03T12:00:00.000Z',
      updatedAt: '2026-04-03T12:00:00.000Z',
    },
    mediaCount: 0,
    totalBookings: 8,
    activeUsers: 1,
  },
];

/**
 * MyPostedSpotsList Component
 *
 * Displays a list of all spots posted by the authenticated admin.
 * Allows for editing, deleting, and viewing spot details with status badges.
 */
const meta: Meta<typeof MyPostedSpotsList> = {
  title: 'Admin/MyPostedSpotsList',
  component: MyPostedSpotsList,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Admin surface for viewing posted spots with URL-synced query, status, and sort controls.',
      },
    },
  },
  argTypes: {
    scenario: {
      control: 'select',
      options: ['live', 'loading', 'error', 'empty', 'success'],
      description: 'Story rendering mode for deterministic states.',
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default loading state
 */
export const Loading: Story = {
  args: {
    scenario: 'loading',
  },
  parameters: {
    docs: {
      description: {
        story: 'Shows the loading skeleton while fetching spots.',
      },
    },
  },
};

/**
 * Empty state when no spots exist
 */
export const Empty: Story = {
  args: {
    scenario: 'empty',
  },
  parameters: {
    docs: {
      description: {
        story: 'Shows when the admin has not posted any spots yet.',
      },
    },
  },
};

/**
 * List with multiple spots of different statuses
 */
export const WithSpots: Story = {
  args: {
    scenario: 'success',
    scenarioSummaries: sampleSummaries,
  },
  parameters: {
    docs: {
      description: {
        story: 'Shows a list of spots with various statuses and details.',
      },
    },
  },
};

export const ErrorState: Story = {
  args: {
    scenario: 'error',
    scenarioErrorMessage: 'Failed to load your spots due to a network issue.',
  },
};
