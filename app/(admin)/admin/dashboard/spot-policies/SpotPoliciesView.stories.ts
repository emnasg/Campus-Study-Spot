import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import SpotPoliciesView from './SpotPoliciesView';

/**
 * SpotPoliciesView Component
 *
 * Scaffolding UI for managing spot policies (restrictions and premium features).
 * Full backend implementation coming in future iteration.
 */
const meta: Meta<typeof SpotPoliciesView> = {
  title: 'Admin/SpotPoliciesView',
  component: SpotPoliciesView,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Default scaffolding view
 */
export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Shows the placeholder UI for spot policies management. Full implementation coming soon.',
      },
    },
  },
};
