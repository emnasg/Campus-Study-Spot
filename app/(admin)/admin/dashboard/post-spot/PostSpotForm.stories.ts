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
  argTypes: {
    mode: {
      control: { type: 'radio' },
      options: ['create', 'edit'],
      description: 'Controls whether the form runs in create or edit workflow.',
    },
    spotId: {
      control: { type: 'text' },
      description: 'Spot id used when mode is set to edit.',
    },
  },
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Admin form for creating or editing spot inventory entries with media upload support.',
      },
    },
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
  args: {
    mode: 'create',
  },
  parameters: {
    docs: {
      description: {
        story:
          'Shows the form with premium spot type, which displays the experience features section.',
      },
    },
  },
};

/**
 * Edit mode fetches the selected spot and allows updates.
 */
export const EditMode: Story = {
  args: {
    mode: 'edit',
    spotId: '11111111-1111-1111-1111-111111111111',
  },
  parameters: {
    docs: {
      description: {
        story: 'Displays the edit workflow used from My Posted Spots.',
      },
    },
  },
};
