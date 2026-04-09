import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import PostSpotForm from '../../../post-spot/PostSpotForm';

/**
 * Edit spot route presentation.
 *
 * Storybook cannot run the full async server route component directly,
 * so this story renders the route's client form in edit mode.
 */
const meta: Meta<typeof PostSpotForm> = {
  title: 'Admin/EditSpotPage',
  component: PostSpotForm,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Represents the admin edit flow UI used in /admin/dashboard/my-posted-spots/[id]/edit.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const EditMode: Story = {
  args: {
    mode: 'edit',
    spotId: '11111111-1111-1111-1111-111111111111',
  },
};
