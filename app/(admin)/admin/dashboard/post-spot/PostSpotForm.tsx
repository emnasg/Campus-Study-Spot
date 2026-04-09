'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import type { ApiError, ApiResponse, Spot, SpotBookingMode, SpotMedia } from '@/types';

interface FormErrors {
  title?: string;
  location?: string;
  capacity?: string;
  spotType?: string;
  allowedBookingMode?: string;
  defaultBookingHours?: string;
  maxBookingHours?: string;
  openFrom?: string;
  openUntil?: string;
  extensionTicketCost?: string;
  media?: string;
  general?: string;
}

interface FormState {
  title: string;
  location: string;
  capacity: string;
  spotType: 'standard' | 'premium';
  allowedBookingMode: SpotBookingMode;
  defaultBookingHours: string;
  maxBookingHours: string;
  experienceFeatures: string[];
  restrictions: string[];
  extensionAllowed: boolean;
  extensionTicketCost: string;
  openFrom: string;
  openUntil: string;
  mediaFiles: File[];
}

interface PostSpotFormProps {
  mode?: 'create' | 'edit';
  spotId?: string;
}

export default function PostSpotForm({ mode = 'create', spotId }: PostSpotFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [formState, setFormState] = useState<FormState>({
    title: '',
    location: '',
    capacity: '',
    spotType: 'standard',
    allowedBookingMode: 'both',
    defaultBookingHours: '1',
    maxBookingHours: '2',
    experienceFeatures: [],
    restrictions: [],
    extensionAllowed: false,
    extensionTicketCost: '',
    openFrom: '09:00',
    openUntil: '21:00',
    mediaFiles: [],
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [_touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingSpot, setIsLoadingSpot] = useState(mode === 'edit');
  const [mediaPreviewUrls, setMediaPreviewUrls] = useState<string[]>([]);
  const [existingMedia, setExistingMedia] = useState<SpotMedia[]>([]);
  const [mediaToDeleteIds, setMediaToDeleteIds] = useState<string[]>([]);
  const [featureInput, setFeatureInput] = useState('');
  const [restrictionInput, setRestrictionInput] = useState('');

  const readErrorMessage = useCallback(
    async (response: Response, fallbackMessage: string): Promise<string> => {
      const rawBody = await response.text();

      if (!rawBody) {
        return fallbackMessage;
      }

      try {
        const parsed = JSON.parse(rawBody) as Partial<ApiError>;
        return parsed.message || parsed.error || fallbackMessage;
      } catch {
        return `${fallbackMessage} (status ${response.status})`;
      }
    },
    []
  );

  const validateForm = useCallback(
    (state: FormState, isPublishing: boolean, mediaCount: number): FormErrors => {
      const newErrors: FormErrors = {};

      // Basic validations
      if (!state.title.trim()) newErrors.title = 'Title is required';
      if (!state.location.trim()) newErrors.location = 'Location is required';
      if (!state.capacity || parseInt(state.capacity, 10) <= 0)
        newErrors.capacity = 'Capacity must be a positive number';
      if (!state.defaultBookingHours || parseInt(state.defaultBookingHours, 10) <= 0)
        newErrors.defaultBookingHours = 'Default booking hours must be greater than 0';
      if (!state.maxBookingHours || parseInt(state.maxBookingHours, 10) <= 0)
        newErrors.maxBookingHours = 'Max booking hours must be greater than 0';
      if (!state.openFrom) newErrors.openFrom = 'Opening time is required';
      if (!state.openUntil) newErrors.openUntil = 'Closing time is required';

      if (
        state.defaultBookingHours &&
        state.maxBookingHours &&
        parseInt(state.defaultBookingHours, 10) > parseInt(state.maxBookingHours, 10)
      ) {
        newErrors.defaultBookingHours =
          'Default booking hours must be less than or equal to max booking hours';
      }

      // Time validation
      if (state.openFrom && state.openUntil && state.openFrom >= state.openUntil) {
        newErrors.openFrom = 'Opening time must be earlier than closing time';
      }

      // Extension cost validation
      if (state.extensionAllowed) {
        if (!state.extensionTicketCost || parseInt(state.extensionTicketCost, 10) <= 0) {
          newErrors.extensionTicketCost = 'Cost must be positive when extensions are allowed';
        }
      }

      // Media required for publishing
      if (isPublishing && mediaCount === 0) {
        newErrors.media = 'At least one media file is required to publish';
      }

      return newErrors;
    },
    []
  );

  useEffect(() => {
    if (mode !== 'edit' || !spotId) {
      setIsLoadingSpot(false);
      return;
    }

    let isCancelled = false;

    const loadSpot = async () => {
      setIsLoadingSpot(true);

      try {
        const response = await fetch(`/api/spots/${spotId}`);
        if (!response.ok) {
          throw new Error('Failed to load spot details');
        }

        const payload = (await response.json()) as ApiResponse<Spot>;
        const spot = payload.data;

        if (isCancelled) {
          return;
        }

        setFormState((prev) => ({
          ...prev,
          title: spot.title,
          location: spot.location,
          capacity: String(spot.capacity),
          spotType: spot.spotType,
          allowedBookingMode: spot.allowedBookingMode,
          defaultBookingHours: String(spot.defaultBookingHours),
          maxBookingHours: String(spot.maxBookingHours),
          experienceFeatures: spot.experienceFeatures,
          restrictions: spot.restrictions,
          extensionAllowed: spot.extensionAllowed,
          extensionTicketCost: String(spot.extensionTicketCost),
          openFrom: spot.openFrom,
          openUntil: spot.openUntil,
        }));
        setExistingMedia(spot.media || []);
      } catch (err) {
        console.error('Failed to load spot for editing:', err);
        setErrors({ general: 'Failed to load spot details for editing' });
        showToast({
          variant: 'error',
          title: 'Error',
          description: 'Failed to load spot details for editing',
        });
      } finally {
        if (!isCancelled) {
          setIsLoadingSpot(false);
        }
      }
    };

    void loadSpot();

    return () => {
      isCancelled = true;
    };
  }, [mode, spotId, showToast]);

  useEffect(() => {
    return () => {
      mediaPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [mediaPreviewUrls]);

  const handleFieldChange = useCallback(
    (field: keyof FormState, value: unknown) => {
      setFormState((prev) => ({
        ...prev,
        [field]: value,
      }));
      // Clear error when user starts typing
      if (errors[field]) {
        setErrors((prev) => ({
          ...prev,
          [field]: undefined,
        }));
      }
    },
    [errors]
  );

  const handleBlur = (field: string) => {
    setTouched((prev) => ({
      ...prev,
      [field]: true,
    }));
  };

  const addTag = (tag: string, type: 'feature' | 'restriction') => {
    const trimmedTag = tag.trim();
    if (!trimmedTag) return;

    if (type === 'feature') {
      if (!formState.experienceFeatures.includes(trimmedTag)) {
        handleFieldChange('experienceFeatures', [...formState.experienceFeatures, trimmedTag]);
      }
      setFeatureInput('');
    } else {
      if (!formState.restrictions.includes(trimmedTag)) {
        handleFieldChange('restrictions', [...formState.restrictions, trimmedTag]);
      }
      setRestrictionInput('');
    }
  };

  const removeTag = (tag: string, type: 'feature' | 'restriction') => {
    if (type === 'feature') {
      handleFieldChange(
        'experienceFeatures',
        formState.experienceFeatures.filter((t) => t !== tag)
      );
    } else {
      handleFieldChange(
        'restrictions',
        formState.restrictions.filter((t) => t !== tag)
      );
    }
  };

  const handleMediaSelect = (files: FileList | null) => {
    if (!files) return;

    const newFiles = Array.from(files);
    const newMediaFiles = [...formState.mediaFiles, ...newFiles];

    handleFieldChange('mediaFiles', newMediaFiles);

    // Generate preview URLs
    const newPreviewUrls = newFiles.map((file) => URL.createObjectURL(file));
    setMediaPreviewUrls((prev) => [...prev, ...newPreviewUrls]);

    // Clear error
    if (errors.media) {
      setErrors((prev) => ({
        ...prev,
        media: undefined,
      }));
    }
  };

  const removeMedia = (index: number) => {
    // Revoke preview URL to free memory
    URL.revokeObjectURL(mediaPreviewUrls[index]);

    const newMediaFiles = formState.mediaFiles.filter((_, i) => i !== index);
    const newPreviewUrls = mediaPreviewUrls.filter((_, i) => i !== index);

    handleFieldChange('mediaFiles', newMediaFiles);
    setMediaPreviewUrls(newPreviewUrls);
  };

  const removeExistingMedia = (mediaId: string) => {
    setExistingMedia((prev) => prev.filter((media) => media.id !== mediaId));
    setMediaToDeleteIds((prev) => (prev.includes(mediaId) ? prev : [...prev, mediaId]));
  };

  const setDefaultExistingMedia = useCallback(
    async (mediaId: string): Promise<void> => {
      if (!spotId) {
        return;
      }

      try {
        const response = await fetch(`/api/spots/${spotId}/media/${mediaId}/set-default`, {
          method: 'POST',
        });

        if (!response.ok) {
          const message = await readErrorMessage(response, 'Failed to update default media');
          showToast({
            variant: 'error',
            title: 'Error',
            description: message,
          });
          return;
        }

        setExistingMedia((current) =>
          current.map((media) => ({
            ...media,
            isDefaultMedia: media.id === mediaId,
          }))
        );

        showToast({
          variant: 'success',
          title: 'Default media updated',
          description: 'This media will be used first in spot previews.',
        });
      } catch {
        showToast({
          variant: 'error',
          title: 'Error',
          description: 'Failed to update default media',
        });
      }
    },
    [readErrorMessage, showToast, spotId]
  );

  const submitForm = async (status: 'draft' | 'available') => {
    const isPublishing = status === 'available';
    const mediaCount = existingMedia.length + formState.mediaFiles.length;
    const formErrors = validateForm(formState, isPublishing, mediaCount);

    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      showToast({
        variant: 'error',
        title: 'Validation Error',
        description: Object.values(formErrors)[0],
      });
      return;
    }

    setIsSubmitting(true);

    try {
      if (mode === 'edit') {
        if (!spotId) {
          throw new Error('Missing spotId for edit mode');
        }

        const updatePayload: Record<string, unknown> = {
          title: formState.title,
          location: formState.location,
          capacity: parseInt(formState.capacity, 10),
          spotType: formState.spotType,
          allowedBookingMode: formState.allowedBookingMode,
          defaultBookingHours: parseInt(formState.defaultBookingHours, 10),
          maxBookingHours: parseInt(formState.maxBookingHours, 10),
          experienceFeatures: formState.experienceFeatures,
          restrictions: formState.restrictions,
          extensionAllowed: formState.extensionAllowed,
          extensionTicketCost: formState.extensionAllowed
            ? parseInt(formState.extensionTicketCost, 10)
            : 0,
          openFrom: formState.openFrom,
          openUntil: formState.openUntil,
        };

        if (isPublishing) {
          updatePayload.status = 'available';
        }

        const updateResponse = await fetch(`/api/spots/${spotId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatePayload),
        });

        if (!updateResponse.ok) {
          const message = await readErrorMessage(updateResponse, 'Failed to update spot');
          setErrors({ general: message });
          showToast({
            variant: 'error',
            title: 'Error',
            description: message,
          });
          return;
        }

        for (const mediaId of mediaToDeleteIds) {
          const deleteResponse = await fetch(`/api/spots/${spotId}/media/${mediaId}`, {
            method: 'DELETE',
          });

          if (!deleteResponse.ok) {
            const message = await readErrorMessage(
              deleteResponse,
              'Failed to delete selected media'
            );
            setErrors({ general: message });
            showToast({
              variant: 'error',
              title: 'Error',
              description: message,
            });
            return;
          }
        }

        const startingDisplayOrder = existingMedia.length;
        for (let i = 0; i < formState.mediaFiles.length; i++) {
          const file = formState.mediaFiles[i];
          const formData = new FormData();
          formData.append('file', file);
          formData.append('displayOrder', (startingDisplayOrder + i).toString());

          const mediaResponse = await fetch(`/api/spots/${spotId}/media`, {
            method: 'POST',
            body: formData,
          });

          if (!mediaResponse.ok) {
            const message = await readErrorMessage(
              mediaResponse,
              `Failed to upload media file ${i + 1}`
            );
            setErrors({ general: message });
            showToast({
              variant: 'error',
              title: 'Error',
              description: message,
            });
            return;
          }
        }

        showToast({
          variant: 'success',
          title: 'Success',
          description: isPublishing
            ? 'Spot updated and now available for booking'
            : 'Spot updated successfully',
        });

        router.push('/admin/dashboard/my-posted-spots');
        return;
      }

      // Step 1: Create the spot
      const spotResponse = await fetch('/api/spots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formState.title,
          location: formState.location,
          capacity: parseInt(formState.capacity, 10),
          spotType: formState.spotType,
          allowedBookingMode: formState.allowedBookingMode,
          defaultBookingHours: parseInt(formState.defaultBookingHours, 10),
          maxBookingHours: parseInt(formState.maxBookingHours, 10),
          experienceFeatures: formState.experienceFeatures,
          restrictions: formState.restrictions,
          extensionAllowed: formState.extensionAllowed,
          extensionTicketCost: formState.extensionAllowed
            ? parseInt(formState.extensionTicketCost, 10)
            : 0,
          openFrom: formState.openFrom,
          openUntil: formState.openUntil,
        }),
      });

      if (!spotResponse.ok) {
        const message = await readErrorMessage(spotResponse, 'Failed to create spot');
        setErrors({ general: message });
        showToast({
          variant: 'error',
          title: 'Error',
          description: message,
        });
        setIsSubmitting(false);
        return;
      }

      const spotPayload = (await spotResponse.json()) as ApiResponse<Spot>;
      const spot = spotPayload.data;

      // Step 2: Upload media files if publishing
      if (isPublishing && formState.mediaFiles.length > 0) {
        for (let i = 0; i < formState.mediaFiles.length; i++) {
          const file = formState.mediaFiles[i];
          const formData = new FormData();
          formData.append('file', file);
          formData.append('displayOrder', i.toString());

          const mediaResponse = await fetch(`/api/spots/${spot.id}/media`, {
            method: 'POST',
            body: formData,
          });

          if (!mediaResponse.ok) {
            console.error(`Failed to upload media file ${i + 1}`);
            // Continue uploading remaining files even if one fails
          }
        }
      }

      // Step 3: Publish spot if needed
      if (isPublishing) {
        const publishResponse = await fetch(`/api/spots/${spot.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'available' }),
        });

        if (!publishResponse.ok) {
          console.error('Failed to publish spot');
        }
      }

      showToast({
        variant: 'success',
        title: 'Success',
        description: isPublishing ? 'Spot is now available for booking' : 'Spot saved as draft',
      });

      // Redirect to My Posted Spots
      router.push('/admin/dashboard/my-posted-spots');
    } catch (err) {
      console.error('Form submission error:', err);
      setErrors({ general: 'An unexpected error occurred' });
      showToast({
        variant: 'error',
        title: 'Error',
        description: 'An unexpected error occurred',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoadingSpot) {
    return (
      <div className="space-y-6">
        {[0, 1, 2].map((section) => (
          <Card key={section}>
            <CardHeader>
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-72" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-2/3" />
            </CardContent>
          </Card>
        ))}

        <div className="flex gap-4">
          <Skeleton className="h-10 w-32" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Basic Info Section */}
      <Card>
        <CardHeader>
          <CardTitle>Basic Information</CardTitle>
          <CardDescription>Name, location, and capacity of your study spot</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label htmlFor="title" className="block text-sm font-medium text-foreground">
              Spot Name
            </label>
            <input
              id="title"
              type="text"
              value={formState.title}
              onChange={(e) => handleFieldChange('title', e.target.value)}
              onBlur={() => handleBlur('title')}
              placeholder="e.g., Quiet Study Room A"
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? 'title-error' : undefined}
            />
            {errors.title && (
              <p id="title-error" className="mt-1 text-sm text-destructive">
                {errors.title}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="location" className="block text-sm font-medium text-foreground">
              Location
            </label>
            <input
              id="location"
              type="text"
              value={formState.location}
              onChange={(e) => handleFieldChange('location', e.target.value)}
              onBlur={() => handleBlur('location')}
              placeholder="e.g., Building A, 2nd Floor"
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
              aria-invalid={!!errors.location}
              aria-describedby={errors.location ? 'location-error' : undefined}
            />
            {errors.location && (
              <p id="location-error" className="mt-1 text-sm text-destructive">
                {errors.location}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="capacity" className="block text-sm font-medium text-foreground">
              Capacity
            </label>
            <input
              id="capacity"
              type="number"
              min="1"
              value={formState.capacity}
              onChange={(e) => handleFieldChange('capacity', e.target.value)}
              onBlur={() => handleBlur('capacity')}
              placeholder="e.g., 4"
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
              aria-invalid={!!errors.capacity}
              aria-describedby={errors.capacity ? 'capacity-error' : undefined}
            />
            {errors.capacity && (
              <p id="capacity-error" className="mt-1 text-sm text-destructive">
                {errors.capacity}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Spot Type Section */}
      <Card>
        <CardHeader>
          <CardTitle>Spot Type</CardTitle>
          <CardDescription>Standard or Premium study spot</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-4">
            {(['standard', 'premium'] as const).map((type) => (
              <label key={type} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="spotType"
                  value={type}
                  checked={formState.spotType === type}
                  onChange={() => handleFieldChange('spotType', type)}
                  className="h-4 w-4"
                />
                <span className="text-sm font-medium capitalize">{type}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Booking Policy Section */}
      <Card>
        <CardHeader>
          <CardTitle>Booking Policy</CardTitle>
          <CardDescription>
            Configure whether this spot allows solo, group, or both booking modes and set initial
            duration limits.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label
              htmlFor="allowedBookingMode"
              className="block text-sm font-medium text-foreground"
            >
              Allowed Booking Mode
            </label>
            <select
              id="allowedBookingMode"
              value={formState.allowedBookingMode}
              onChange={(e) =>
                handleFieldChange('allowedBookingMode', e.target.value as SpotBookingMode)
              }
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="solo">Solo only</option>
              <option value="group">Group only</option>
              <option value="both">Solo and Group</option>
            </select>
            {errors.allowedBookingMode && (
              <p className="mt-1 text-sm text-destructive">{errors.allowedBookingMode}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="defaultBookingHours"
                className="block text-sm font-medium text-foreground"
              >
                Default Booking Hours
              </label>
              <input
                id="defaultBookingHours"
                type="number"
                min="1"
                step="1"
                value={formState.defaultBookingHours}
                onChange={(e) => handleFieldChange('defaultBookingHours', e.target.value)}
                className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                aria-invalid={!!errors.defaultBookingHours}
                aria-describedby={
                  errors.defaultBookingHours ? 'defaultBookingHours-error' : undefined
                }
              />
              {errors.defaultBookingHours && (
                <p id="defaultBookingHours-error" className="mt-1 text-sm text-destructive">
                  {errors.defaultBookingHours}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="maxBookingHours"
                className="block text-sm font-medium text-foreground"
              >
                Max Booking Hours
              </label>
              <input
                id="maxBookingHours"
                type="number"
                min="1"
                step="1"
                value={formState.maxBookingHours}
                onChange={(e) => handleFieldChange('maxBookingHours', e.target.value)}
                className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                aria-invalid={!!errors.maxBookingHours}
                aria-describedby={errors.maxBookingHours ? 'maxBookingHours-error' : undefined}
              />
              {errors.maxBookingHours && (
                <p id="maxBookingHours-error" className="mt-1 text-sm text-destructive">
                  {errors.maxBookingHours}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Open Window Section */}
      <Card>
        <CardHeader>
          <CardTitle>Operating Hours</CardTitle>
          <CardDescription>When this spot is available for booking</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="openFrom" className="block text-sm font-medium text-foreground">
                Opens At
              </label>
              <input
                id="openFrom"
                type="time"
                value={formState.openFrom}
                onChange={(e) => handleFieldChange('openFrom', e.target.value)}
                onBlur={() => handleBlur('openFrom')}
                className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                aria-invalid={!!errors.openFrom}
                aria-describedby={errors.openFrom ? 'openFrom-error' : undefined}
              />
              {errors.openFrom && (
                <p id="openFrom-error" className="mt-1 text-sm text-destructive">
                  {errors.openFrom}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="openUntil" className="block text-sm font-medium text-foreground">
                Closes At
              </label>
              <input
                id="openUntil"
                type="time"
                value={formState.openUntil}
                onChange={(e) => handleFieldChange('openUntil', e.target.value)}
                onBlur={() => handleBlur('openUntil')}
                className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                aria-invalid={!!errors.openUntil}
                aria-describedby={errors.openUntil ? 'openUntil-error' : undefined}
              />
              {errors.openUntil && (
                <p id="openUntil-error" className="mt-1 text-sm text-destructive">
                  {errors.openUntil}
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Restrictions & Features Section */}
      <Card>
        <CardHeader>
          <CardTitle>Restrictions & Features</CardTitle>
          <CardDescription>Add tags to describe your spot</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Restrictions */}
          <div>
            <label htmlFor="restrictions" className="block text-sm font-medium text-foreground">
              Restrictions
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="restrictions"
                type="text"
                value={restrictionInput}
                onChange={(e) => setRestrictionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(restrictionInput, 'restriction');
                  }
                }}
                placeholder="e.g., No eating"
                className="block flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
              />
              <Button
                type="button"
                onClick={() => addTag(restrictionInput, 'restriction')}
                variant="outline"
              >
                Add
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {formState.restrictions.map((tag) => (
                <Badge key={tag} variant="secondary" className="cursor-pointer">
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag, 'restriction')}
                    className="ml-1 inline text-xs"
                  >
                    ×
                  </button>
                </Badge>
              ))}
            </div>
          </div>

          {/* Experience Features (only for premium) */}
          {formState.spotType === 'premium' && (
            <div>
              <label htmlFor="features" className="block text-sm font-medium text-foreground">
                Premium Experience Features
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="features"
                  type="text"
                  value={featureInput}
                  onChange={(e) => setFeatureInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addTag(featureInput, 'feature');
                    }
                  }}
                  placeholder="e.g., Free coffee, Neck pillow"
                  className="block flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button
                  type="button"
                  onClick={() => addTag(featureInput, 'feature')}
                  variant="outline"
                >
                  Add
                </Button>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {formState.experienceFeatures.map((tag) => (
                  <Badge key={tag} variant="default" className="cursor-pointer">
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag, 'feature')}
                      className="ml-1 inline text-xs"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Extension Settings Section */}
      <Card>
        <CardHeader>
          <CardTitle>Booking Extensions</CardTitle>
          <CardDescription>Allow students to extend their bookings using tickets</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formState.extensionAllowed}
              onChange={(e) => handleFieldChange('extensionAllowed', e.target.checked)}
              className="h-4 w-4"
            />
            <span className="text-sm font-medium">Allow extensions</span>
          </label>

          {formState.extensionAllowed && (
            <div>
              <label
                htmlFor="extensionTicketCost"
                className="block text-sm font-medium text-foreground"
              >
                Extension Ticket Cost
              </label>
              <input
                id="extensionTicketCost"
                type="number"
                min="1"
                value={formState.extensionTicketCost}
                onChange={(e) => handleFieldChange('extensionTicketCost', e.target.value)}
                onBlur={() => handleBlur('extensionTicketCost')}
                placeholder="e.g., 5"
                className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
                aria-invalid={!!errors.extensionTicketCost}
                aria-describedby={
                  errors.extensionTicketCost ? 'extensionTicketCost-error' : undefined
                }
              />
              {errors.extensionTicketCost && (
                <p id="extensionTicketCost-error" className="mt-1 text-sm text-destructive">
                  {errors.extensionTicketCost}
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Media Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Media</CardTitle>
          <CardDescription>
            Add images or videos. Required to publish (optional for draft).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border-2 border-dashed border-input p-6 text-center">
            <label htmlFor="media-upload" className="cursor-pointer">
              <span className="sr-only">Upload spot media files</span>
              <div className="text-sm text-muted-foreground">
                <p className="font-medium">Click to upload or drag and drop</p>
                <p className="text-xs">JPG, PNG, WebP, MP4, WebM (max 50 MB each)</p>
              </div>
              <input
                id="media-upload"
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                onChange={(e) => handleMediaSelect(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {errors.media && <p className="text-sm text-destructive">{errors.media}</p>}

          {/* Existing Media */}
          {existingMedia.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-foreground">Existing media</p>
              <div className="space-y-2">
                {existingMedia
                  .toSorted(
                    (left, right) => Number(right.isDefaultMedia) - Number(left.isDefaultMedia)
                  )
                  .map((media, index) => (
                    <div
                      key={media.id}
                      className="flex items-center justify-between rounded-md border border-border px-3 py-2"
                    >
                      <div>
                        <p className="text-sm text-foreground">
                          {media.mediaType === 'image' ? 'Image' : 'Video'} {index + 1}{' '}
                          {media.isDefaultMedia ? '• Default' : ''}
                        </p>
                        <p className="text-xs text-muted-foreground">{media.storagePath}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {!media.isDefaultMedia ? (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void setDefaultExistingMedia(media.id)}
                          >
                            Set Default
                          </Button>
                        ) : null}
                        <Button
                          type="button"
                          variant="outline"
                          className="border-destructive text-destructive hover:bg-destructive/10"
                          onClick={() => removeExistingMedia(media.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* New Media Previews */}
          {mediaPreviewUrls.length > 0 && (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {mediaPreviewUrls.map((url, index) => (
                <div key={url} className="relative">
                  {formState.mediaFiles[index].type.startsWith('image') ? (
                    <Image
                      src={url}
                      alt={`Preview ${index + 1}`}
                      width={320}
                      height={128}
                      unoptimized
                      className="h-32 w-full rounded-md object-cover"
                    />
                  ) : (
                    <video
                      src={url}
                      className="h-32 w-full rounded-md object-cover"
                      aria-label={`Video preview ${index + 1}`}
                      controls
                    >
                      <track kind="captions" label="No captions available" />
                    </video>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(index)}
                    className="absolute right-1 top-1 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="text-xs text-muted-foreground">
            {mediaPreviewUrls.length} file{mediaPreviewUrls.length !== 1 ? 's' : ''} selected
          </div>
        </CardContent>
      </Card>

      {/* Error Message */}
      {errors.general && (
        <div className="rounded-md bg-destructive/10 p-4 text-sm text-destructive">
          {errors.general}
        </div>
      )}

      {/* Form Actions */}
      <div className="flex gap-4">
        <Button
          type="button"
          onClick={() => submitForm('draft')}
          disabled={isSubmitting}
          variant="outline"
        >
          {isSubmitting ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Save Draft'}
        </Button>
        <Button type="button" onClick={() => submitForm('available')} disabled={isSubmitting}>
          {isSubmitting ? 'Publishing...' : mode === 'edit' ? 'Save + Publish' : 'Publish'}
        </Button>
      </div>
    </div>
  );
}
