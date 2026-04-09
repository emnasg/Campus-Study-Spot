// @vitest-environment jsdom

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import SpotMediaGallery from '@/app/(dashboard)/dashboard/spots/SpotMediaGallery';
import type { SpotMedia } from '@/types';

const originalResizeObserver = globalThis.ResizeObserver;

class ResizeObserverMock {
  observe(): void {
    // no-op for carousel tests in jsdom
  }

  unobserve(): void {
    // no-op for carousel tests in jsdom
  }

  disconnect(): void {
    // no-op for carousel tests in jsdom
  }
}

beforeAll(() => {
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
});

afterAll(() => {
  globalThis.ResizeObserver = originalResizeObserver;
});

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

const mixedMedia: SpotMedia[] = [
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

describe('SpotMediaGallery', () => {
  it('shows empty placeholder when there is no media', () => {
    render(<SpotMediaGallery media={[]} spotTitle="Quiet Pod" />);

    expect(screen.getByText('No media has been uploaded for this spot yet.')).toBeInTheDocument();
  });

  it('renders mixed media slides with controls for multi-item gallery', () => {
    render(<SpotMediaGallery media={mixedMedia} spotTitle="Quiet Pod" />);

    expect(screen.getByText('Spot Media')).toBeInTheDocument();
    expect(screen.getByText('3 items')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /quiet pod media/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Previous slide' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next slide' })).toBeInTheDocument();
    expect(screen.getByLabelText('Quiet Pod video 3')).toBeInTheDocument();
  });

  it('updates active thumbnail selection when a thumbnail is clicked', async () => {
    const user = userEvent.setup();

    render(<SpotMediaGallery media={mixedMedia} spotTitle="Quiet Pod" />);

    const secondThumbnail = screen.getByTestId('spot-media-thumbnail-1');
    await user.click(secondThumbnail);

    expect(secondThumbnail).toHaveAttribute('aria-current', 'true');
  });
});
