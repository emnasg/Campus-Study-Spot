import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import SpotMediaGallery from '@/app/(dashboard)/dashboard/spots/SpotMediaGallery';
import type { SpotMedia } from '@/types';

const mediaBase: Omit<
  SpotMedia,
  'id' | 'storagePath' | 'signedUrl' | 'mediaType' | 'displayOrder'
> = {
  spotId: 'spot-1',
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
  uploadedBy: 'user-1',
  videoThumbnailUrl: null,
  isDefaultMedia: false,
  createdAt: '2026-04-09T10:00:00.000Z',
  updatedAt: '2026-04-09T10:00:00.000Z',
  updatedBy: null,
};

const sampleMedia: SpotMedia[] = [
  {
    ...mediaBase,
    id: 'media-1',
    storagePath: 'spots/spot-1/media-1.jpg',
    signedUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
    mediaType: 'image',
    displayOrder: 1,
  },
  {
    ...mediaBase,
    id: 'media-2',
    storagePath: 'spots/spot-1/media-2.jpg',
    signedUrl:
      'https://res.cloudinary.com/demo/image/upload/samples/landscapes/girl-urban-view.jpg',
    mediaType: 'image',
    displayOrder: 2,
  },
  {
    ...mediaBase,
    id: 'media-3',
    storagePath: 'spots/spot-1/media-3.mp4',
    signedUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    optimizedVariants: null,
    mediaType: 'video',
    displayOrder: 3,
  },
];

const meta: Meta<typeof SpotMediaGallery> = {
  title: 'Dashboard/Spots/SpotMediaGallery',
  component: SpotMediaGallery,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Mixed media: <SpotMediaGallery media={media} spotTitle="Library Quiet Pod" />\n2. Empty state: pass an empty media array to show the upload placeholder.',
      },
    },
  },
  argTypes: {
    spotTitle: {
      control: { type: 'text' },
      description: 'Spot name used in accessible labels.',
    },
    media: {
      control: { type: 'object' },
      description: 'Ordered media entries for image and video rendering.',
    },
  },
  args: {
    spotTitle: 'Library Quiet Pod',
    media: sampleMedia,
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ImageOnly: Story = {
  args: {
    media: sampleMedia.filter((item) => item.mediaType === 'image'),
  },
};

export const Empty: Story = {
  args: {
    media: [],
  },
};
