import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import SpotDetailSurface from './SpotDetailSurface';
import type { Spot } from '@/types';

const standardSpot: Spot = {
  id: '11111111-1111-1111-1111-111111111111',
  adminOwnerId: '22222222-2222-2222-2222-222222222222',
  createdBy: '22222222-2222-2222-2222-222222222222',
  updatedBy: '22222222-2222-2222-2222-222222222222',
  title: 'Library Quiet Pod',
  location: 'Level 2, East Wing',
  capacity: 4,
  spotType: 'standard',
  experienceFeatures: [],
  restrictions: ['No food'],
  extensionAllowed: false,
  extensionTicketCost: 0,
  openFrom: '08:00:00',
  openUntil: '22:00:00',
  status: 'available',
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  media: [],
};

const premiumSpot: Spot = {
  ...standardSpot,
  id: '33333333-3333-3333-3333-333333333333',
  title: 'Innovation Lab Booth',
  spotType: 'premium',
  experienceFeatures: ['whiteboard', 'monitor', 'noise_cancelling_headset'],
  restrictions: ['faculty_priority_after_6pm', 'no_food'],
  extensionAllowed: true,
  extensionTicketCost: 2,
  status: 'reserved',
};

const meta: Meta<typeof SpotDetailSurface> = {
  title: 'Dashboard/Spots/SpotDetailSurface',
  component: SpotDetailSurface,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Default state: <SpotDetailSurface spotId="abc" scenario="success" spot={spot} />\n2. Error state: <SpotDetailSurface spotId="abc" scenario="error" errorMessage="Request failed" />',
      },
    },
  },
  argTypes: {
    spotId: {
      control: { type: 'text' },
      description: 'Spot UUID used for API lookup in live mode.',
    },
    scenario: {
      control: { type: 'radio' },
      options: ['live', 'loading', 'success', 'error', 'not-found'],
      description: 'Render mode for deterministic Storybook states.',
    },
    spot: {
      control: { type: 'object' },
      description: 'Spot data displayed when scenario is success.',
    },
    errorMessage: {
      control: { type: 'text' },
      description: 'Error message displayed when scenario is error.',
    },
  },
  args: {
    spotId: standardSpot.id,
    scenario: 'success',
    spot: standardSpot,
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default spot detail view for a standard study spot.
 */
export const Default: Story = {};

/**
 * Loading state while spot details are being fetched.
 */
export const Loading: Story = {
  args: { scenario: 'loading', spot: undefined },
};

/**
 * Spot detail showing a premium study spot with extension eligibility.
 */
export const PremiumSpot: Story = {
  args: {
    spotId: premiumSpot.id,
    scenario: 'success',
    spot: premiumSpot,
  },
};

/**
 * Not found state when the requested spot does not exist.
 */
export const NotFound: Story = {
  args: {
    scenario: 'not-found',
    spot: undefined,
  },
};

/**
 * Error state when loading spot details fails.
 */
export const LoadError: Story = {
  args: {
    scenario: 'error',
    spot: undefined,
    errorMessage: 'Unable to reach the server. Please try again.',
  },
};
