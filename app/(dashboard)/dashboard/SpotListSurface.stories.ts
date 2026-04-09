import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import type { Spot } from '@/types';

import SpotListSurface from './SpotListSurface';

const sampleSpots: Spot[] = [
  {
    id: 'spot-1',
    adminOwnerId: 'admin-1',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
    title: 'Library Quiet Wing',
    location: 'Main Library - Level 2',
    capacity: 4,
    spotType: 'standard',
    experienceFeatures: ['quiet', 'whiteboard'],
    restrictions: ['students_only'],
    allowedBookingMode: 'both',
    defaultBookingHours: 1,
    maxBookingHours: 2,
    extensionAllowed: true,
    extensionTicketCost: 2,
    openFrom: '08:00:00',
    openUntil: '22:00:00',
    status: 'available',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    media: [
      {
        id: 'media-spot-1',
        spotId: 'spot-1',
        storagePath: 'spots/spot-1/hero.jpg',
        signedUrl:
          'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=900&q=80',
        provider: 'supabase',
        cloudinaryPublicId: null,
        optimizedVariants: null,
        videoThumbnailUrl: null,
        isDefaultMedia: false,
        mediaType: 'image',
        displayOrder: 1,
        uploadedBy: 'admin-1',
        createdAt: '2026-03-01T00:00:00.000Z',
        updatedAt: '2026-03-01T00:00:00.000Z',
        updatedBy: null,
      },
    ],
  },
  {
    id: 'spot-2',
    adminOwnerId: 'admin-1',
    createdBy: 'admin-1',
    updatedBy: 'admin-1',
    title: 'Innovation Lab Pod A',
    location: 'Engineering Building - Room 114',
    capacity: 6,
    spotType: 'premium',
    experienceFeatures: ['dual_monitors', 'ergonomic_chairs'],
    restrictions: ['premium_only', 'equipment_orientation_required'],
    allowedBookingMode: 'group',
    defaultBookingHours: 1,
    maxBookingHours: 3,
    extensionAllowed: true,
    extensionTicketCost: 3,
    openFrom: '09:00:00',
    openUntil: '18:00:00',
    status: 'pending_approval',
    createdAt: '2026-03-01T00:00:00.000Z',
    updatedAt: '2026-03-01T00:00:00.000Z',
    media: [],
  },
];

const meta = {
  title: 'Dashboard/SpotListSurface',
  component: SpotListSurface,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Live mode (API): <SpotListSurface />\n2. State preview: <SpotListSurface scenario="loading" />\n3. Curated data: <SpotListSurface scenario="success" spots={spots} />',
      },
    },
  },
  argTypes: {
    scenario: {
      options: ['live', 'loading', 'success', 'empty', 'error'],
      control: { type: 'select' },
      description:
        'Controls whether the component fetches live data or renders a predefined state.',
    },
    spots: {
      control: { type: 'object' },
      description: 'Spots rendered in the success scenario.',
    },
    errorMessage: {
      control: { type: 'text' },
      description: 'Error copy shown in the error scenario.',
    },
  },
  args: {
    scenario: 'success',
    spots: sampleSpots,
    errorMessage: 'Unable to reach the spots service. Check your connection and try again.',
  },
} satisfies Meta<typeof SpotListSurface>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  args: {
    scenario: 'loading',
  },
};

export const Empty: Story = {
  args: {
    scenario: 'empty',
  },
};

export const Error: Story = {
  args: {
    scenario: 'error',
  },
};

export const LiveApiMode: Story = {
  args: {
    scenario: 'live',
  },
};
