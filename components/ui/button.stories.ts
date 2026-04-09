import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Button } from './button';

const meta = {
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Use default for primary actions in forms and cards.\n2. Use secondary or outline for lower-emphasis actions.\n3. Keep button copy action-oriented and concise.',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'outline', 'ghost'],
      description: 'Visual style variant for button intent.',
    },
    size: {
      control: 'select',
      options: ['default', 'sm', 'lg'],
      description: 'Size preset for spacing and typography.',
    },
    disabled: {
      control: 'boolean',
      description: 'Disables interaction and applies muted styles.',
    },
    children: {
      control: 'text',
      description: 'Button label text.',
    },
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    variant: 'default',
    size: 'default',
    children: 'Confirm Booking',
  },
};

export const OutlineSmall: Story = {
  args: {
    variant: 'outline',
    size: 'sm',
    children: 'View Details',
  },
};

export const Disabled: Story = {
  args: {
    variant: 'secondary',
    size: 'default',
    disabled: true,
    children: 'Saving...',
  },
};
