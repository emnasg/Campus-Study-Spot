import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import PostSpotForm from './PostSpotForm';

/**
 * PostSpotForm Component
 *
 * A comprehensive form for admins to create new study spots.
 * Supports draft and publish workflows, media uploads, and validation.
 */
const meta: Meta<typeof PostSpotForm> = {
  title: 'Admin/PostSpotForm',
  component: PostSpotForm,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default form state with all sections visible
 */
export const Default: Story = {};

/**
 * Form with errors displayed
 */
export const WithValidationErrors: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Shows the form with validation errors when fields are invalid.',
      },
    },
  },
};

/**
 * Form with premium spot type selected
 */
export const PremiumSpot: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Shows the form with premium spot type, which displays the experience features section.',
      },
    },
  },
};
