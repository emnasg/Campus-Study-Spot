'use client';

import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from '@/components/ui/carousel';
import { cn } from '@/lib/utils';
import type { SpotMedia } from '@/types';

interface GalleryItem {
  id: string;
  src: string;
  posterSrc: string | null;
  isDefault: boolean;
  type: 'image' | 'video';
}

export interface SpotMediaGalleryProps {
  media: SpotMedia[];
  spotTitle: string;
}

const getImageSource = (mediaItem: SpotMedia): string | null =>
  mediaItem.optimizedVariants?.full.webp ??
  mediaItem.optimizedVariants?.full.avif ??
  mediaItem.optimizedVariants?.card.webp ??
  mediaItem.optimizedVariants?.card.avif ??
  mediaItem.signedUrl ??
  null;

const getVideoSource = (mediaItem: SpotMedia): string | null => mediaItem.signedUrl ?? null;

const toGalleryItem = (mediaItem: SpotMedia): GalleryItem | null => {
  if (mediaItem.mediaType === 'image') {
    const source = getImageSource(mediaItem);
    if (!source) {
      return null;
    }

    return {
      id: mediaItem.id,
      src: source,
      posterSrc: null,
      isDefault: mediaItem.isDefaultMedia,
      type: 'image',
    };
  }

  const source = getVideoSource(mediaItem);
  if (!source) {
    return null;
  }

  return {
    id: mediaItem.id,
    src: source,
    posterSrc: mediaItem.videoThumbnailUrl,
    isDefault: mediaItem.isDefaultMedia,
    type: 'video',
  };
};

export default function SpotMediaGallery({ media, spotTitle }: SpotMediaGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();

  const galleryItems = useMemo(
    () =>
      media
        .toSorted((left, right) => {
          if (left.isDefaultMedia && !right.isDefaultMedia) {
            return -1;
          }

          if (!left.isDefaultMedia && right.isDefaultMedia) {
            return 1;
          }

          return left.displayOrder - right.displayOrder;
        })
        .map(toGalleryItem)
        .filter(Boolean) as GalleryItem[],
    [media]
  );

  useEffect(() => {
    if (!carouselApi || galleryItems.length === 0) {
      return;
    }

    const updateSelectedIndex = () => {
      setActiveIndex(carouselApi.selectedScrollSnap());
    };

    updateSelectedIndex();
    carouselApi.on('select', updateSelectedIndex);
    carouselApi.on('reInit', updateSelectedIndex);

    return () => {
      carouselApi.off('select', updateSelectedIndex);
      carouselApi.off('reInit', updateSelectedIndex);
    };
  }, [carouselApi, galleryItems.length]);

  if (galleryItems.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Spot Media</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex aspect-16/10 items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 p-6 sm:aspect-video">
            <p className="text-left text-sm text-muted-foreground">
              No media has been uploaded for this spot yet.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Spot Media</CardTitle>
          <Badge variant="secondary">
            {galleryItems.length} item{galleryItems.length > 1 ? 's' : ''}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Carousel setApi={setCarouselApi} opts={{ align: 'start' }}>
          <CarouselContent>
            {galleryItems.map((item, index) => (
              <CarouselItem key={item.id} data-testid={`spot-media-slide-${index}`}>
                <div className="overflow-hidden rounded-xl border border-border bg-muted/40">
                  {item.type === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.src}
                      alt={`${spotTitle} media ${index + 1}`}
                      className="aspect-16/10 h-full w-full object-cover sm:aspect-video"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      controls
                      muted
                      playsInline
                      preload="metadata"
                      poster={item.posterSrc ?? undefined}
                      className="aspect-16/10 h-full w-full bg-black object-cover sm:aspect-video"
                      aria-label={`${spotTitle} video ${index + 1}`}
                    >
                      <source src={item.src} />
                      <track kind="captions" src="" srcLang="en" label="English captions" />
                      Your browser does not support video playback.
                    </video>
                  )}
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {galleryItems.length > 1 ? (
            <>
              <CarouselPrevious />
              <CarouselNext />
            </>
          ) : null}
        </Carousel>

        {galleryItems.length > 1 ? (
          <div className="hidden grid-cols-4 gap-2 md:grid" aria-label="Media thumbnails">
            {galleryItems.map((item, index) => {
              const isActive = index === activeIndex;

              return (
                <button
                  key={`thumbnail-${item.id}`}
                  type="button"
                  onClick={() => {
                    carouselApi?.scrollTo(index);
                    setActiveIndex(index);
                  }}
                  className={cn(
                    'overflow-hidden rounded-lg border bg-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    isActive ? 'border-primary' : 'border-border hover:border-muted-foreground/40'
                  )}
                  aria-label={`Show media item ${index + 1}`}
                  aria-current={isActive}
                  data-testid={`spot-media-thumbnail-${index}`}
                >
                  {item.type === 'image' ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.src}
                      alt=""
                      className="aspect-video h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      src={item.src}
                      muted
                      playsInline
                      preload="metadata"
                      poster={item.posterSrc ?? undefined}
                      className="aspect-video h-full w-full object-cover"
                      aria-label={`${spotTitle} video thumbnail ${index + 1}`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
