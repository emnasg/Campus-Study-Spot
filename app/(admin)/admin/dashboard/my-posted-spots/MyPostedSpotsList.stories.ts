import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import MyPostedSpotsList from './MyPostedSpotsList';

/**
 * MyPostedSpotsList Component
 *
 * Displays a list of all spots posted by the authenticated admin.
 * Allows for editing, deleting, and viewing spot details with status badges.
 */
const meta: Meta<typeof MyPostedSpotsList> = {
  title: 'Admin/MyPostedSpotsList',
  component: MyPostedSpotsList,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default loading state
 */
export const Loading: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Shows the loading skeleton while fetching spots.',
      },
    },
  },
};

/**
 * Empty state when no spots exist
 */
export const Empty: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Shows when the admin has not posted any spots yet.',
      },
    },
  },
};

/**
 * List with multiple spots of different statuses
 */
export const WithSpots: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Shows a list of spots with various statuses and details.',
      },
    },
  },
};
