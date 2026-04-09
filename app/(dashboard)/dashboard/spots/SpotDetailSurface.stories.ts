import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { createElement } from 'react';
import SpotDetailSurface from './SpotDetailSurface';
import { ToastProvider } from '@/components/ui/toast';
import type { Spot, SpotMedia } from '@/types';

const spotMediaBase: Omit<
  SpotMedia,
  'id' | 'storagePath' | 'signedUrl' | 'mediaType' | 'displayOrder'
> = {
  spotId: '11111111-1111-1111-1111-111111111111',
  provider: 'cloudinary',
  cloudinaryPublicId: 'sample',
  optimizedVariants: {
    thumb: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_320/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_320/sample.jpg',
    },
    card: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_640/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_640/sample.jpg',
    },
    full: {
      webp: 'https://res.cloudinary.com/demo/image/upload/f_webp,w_1280/sample.jpg',
      avif: 'https://res.cloudinary.com/demo/image/upload/f_avif,w_1280/sample.jpg',
    },
  },
  uploadedBy: '22222222-2222-2222-2222-222222222222',
  videoThumbnailUrl: null,
  isDefaultMedia: false,
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  updatedBy: null,
};

const spotMedia: SpotMedia[] = [
  {
    ...spotMediaBase,
    id: 'media-1',
    storagePath: 'spots/11111111-1111-1111-1111-111111111111/media-1.jpg',
    signedUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    mediaType: 'image',
    displayOrder: 1,
  },
  {
    ...spotMediaBase,
    id: 'media-2',
    storagePath: 'spots/11111111-1111-1111-1111-111111111111/media-2.jpg',
    signedUrl:
      'https://res.cloudinary.com/demo/image/upload/samples/landscapes/girl-urban-view.jpg',
    mediaType: 'image',
    displayOrder: 2,
  },
  {
    ...spotMediaBase,
    id: 'media-3',
    storagePath: 'spots/11111111-1111-1111-1111-111111111111/media-3.mp4',
    signedUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    optimizedVariants: null,
    mediaType: 'video',
    displayOrder: 3,
  },
];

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
  allowedBookingMode: 'both',
  defaultBookingHours: 1,
  maxBookingHours: 2,
  extensionAllowed: false,
  extensionTicketCost: 0,
  openFrom: '08:00:00',
  openUntil: '22:00:00',
  status: 'available',
  createdAt: '2026-03-26T12:00:00.000Z',
  updatedAt: '2026-03-26T12:00:00.000Z',
  media: spotMedia,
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
  decorators: [(Story) => createElement(ToastProvider, null, createElement(Story))],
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
    viewerPlan: {
      control: { type: 'radio' },
      options: [null, 'free', 'premium'],
      description: 'Optional viewer plan override for modal booking gate states.',
    },
  },
  args: {
    spotId: standardSpot.id,
    scenario: 'success',
    spot: standardSpot,
    viewerPlan: 'premium',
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
 * Spot detail with mixed media preview including videos.
 */
export const MixedMediaShowcase: Story = {
  args: {
    spotId: '55555555-5555-5555-5555-555555555555',
    scenario: 'success',
    spot: {
      ...standardSpot,
      id: '55555555-5555-5555-5555-555555555555',
      title: 'Innovation Study Bay',
      media: spotMedia,
    },
  },
};

/**
 * Premium spot view where a free-plan student can open booking and gets upgrade gating.
 */
export const PremiumSpotFreePlanGate: Story = {
  args: {
    spotId: '44444444-4444-4444-4444-444444444444',
    scenario: 'success',
    spot: {
      ...premiumSpot,
      id: '44444444-4444-4444-4444-444444444444',
      status: 'available',
    },
    viewerPlan: 'free',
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
