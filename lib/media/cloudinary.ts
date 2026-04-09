import 'server-only';

import { v2 as cloudinary } from 'cloudinary';
import { Readable } from 'node:stream';
import type { SpotImageVariants } from '@/types';

type CloudinaryResourceType = 'image' | 'video';

const IMAGE_VARIANT_SIZES = {
  thumb: 320,
  card: 640,
  full: 1280,
} as const;

let configured = false;

function ensureConfigured(): void {
  if (configured) {
    return;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  configured = true;
}

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
    process.env.CLOUDINARY_API_KEY &&
    process.env.CLOUDINARY_API_SECRET
  );
}

function buildVariantUrl(publicId: string, width: number, format: 'webp' | 'avif'): string {
  ensureConfigured();

  return cloudinary.url(publicId, {
    secure: true,
    resource_type: 'image',
    transformation: [{ width, crop: 'limit' }],
    format,
  });
}

export function buildCloudinaryVideoUrl(publicId: string): string {
  ensureConfigured();

  return cloudinary.url(publicId, {
    secure: true,
    resource_type: 'video',
    format: 'mp4',
  });
}

export function buildCloudinaryVideoThumbnailUrl(publicId: string): string {
  ensureConfigured();

  return cloudinary.url(publicId, {
    secure: true,
    resource_type: 'video',
    format: 'jpg',
    transformation: [{ start_offset: 1, width: IMAGE_VARIANT_SIZES.card, crop: 'limit' }],
  });
}

export function buildImageVariantUrls(publicId: string): SpotImageVariants {
  return {
    thumb: {
      webp: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.thumb, 'webp'),
      avif: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.thumb, 'avif'),
    },
    card: {
      webp: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.card, 'webp'),
      avif: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.card, 'avif'),
    },
    full: {
      webp: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.full, 'webp'),
      avif: buildVariantUrl(publicId, IMAGE_VARIANT_SIZES.full, 'avif'),
    },
  };
}

export async function uploadImageToCloudinary(params: {
  buffer: Buffer;
  spotId: string;
  originalFilename: string;
}): Promise<{ publicId: string; secureUrl: string; variants: SpotImageVariants }> {
  ensureConfigured();

  const baseName = params.originalFilename.replace(/\.[^.]+$/, '') || 'spot-media';
  const publicId = `${params.spotId}/${crypto.randomUUID()}-${baseName}`;

  const uploadResult = await new Promise<{ public_id: string; secure_url: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'image',
          folder: 'spot-media',
          public_id: publicId,
          overwrite: false,
          eager_async: false,
          eager: [
            { width: IMAGE_VARIANT_SIZES.thumb, crop: 'limit', format: 'webp' },
            { width: IMAGE_VARIANT_SIZES.thumb, crop: 'limit', format: 'avif' },
            { width: IMAGE_VARIANT_SIZES.card, crop: 'limit', format: 'webp' },
            { width: IMAGE_VARIANT_SIZES.card, crop: 'limit', format: 'avif' },
            { width: IMAGE_VARIANT_SIZES.full, crop: 'limit', format: 'webp' },
            { width: IMAGE_VARIANT_SIZES.full, crop: 'limit', format: 'avif' },
          ],
        },
        (error, result) => {
          if (error || !result) {
            reject(error || new Error('Cloudinary upload failed'));
            return;
          }

          resolve({
            public_id: result.public_id,
            secure_url: result.secure_url,
          });
        }
      );

      Readable.from(params.buffer).pipe(stream);
    }
  );

  const variants = buildImageVariantUrls(uploadResult.public_id);

  return {
    publicId: uploadResult.public_id,
    secureUrl: uploadResult.secure_url,
    variants,
  };
}

export async function uploadVideoToCloudinary(params: {
  buffer: Buffer;
  spotId: string;
  originalFilename: string;
}): Promise<{ publicId: string; secureUrl: string; thumbnailUrl: string }> {
  ensureConfigured();

  const baseName = params.originalFilename.replace(/\.[^.]+$/, '') || 'spot-video';
  const publicId = `${params.spotId}/${crypto.randomUUID()}-${baseName}`;

  const uploadResult = await new Promise<{ public_id: string; secure_url: string }>(
    (resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'video',
          folder: 'spot-media',
          public_id: publicId,
          overwrite: false,
        },
        (error, result) => {
          if (error || !result) {
            reject(error || new Error('Cloudinary video upload failed'));
            return;
          }

          resolve({
            public_id: result.public_id,
            secure_url: result.secure_url,
          });
        }
      );

      Readable.from(params.buffer).pipe(stream);
    }
  );

  return {
    publicId: uploadResult.public_id,
    secureUrl: uploadResult.secure_url,
    thumbnailUrl: buildCloudinaryVideoThumbnailUrl(uploadResult.public_id),
  };
}

export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: CloudinaryResourceType = 'image'
): Promise<void> {
  ensureConfigured();
  await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });
}

export async function deleteCloudinaryImage(publicId: string): Promise<void> {
  await deleteCloudinaryAsset(publicId, 'image');
}
