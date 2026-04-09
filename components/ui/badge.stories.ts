import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Badge } from './badge';

const meta = {
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Display short status labels in list and detail surfaces.\n2. Keep text concise for readability.\n3. Match visual intensity to meaning with default, secondary, or outline variants.',
      },
    },
  },
  argTypes: {
    variant: {
      control: 'select',
      options: ['default', 'secondary', 'outline'],
      description: 'Visual style variant for the badge.',
    },
    children: {
      control: 'text',
      description: 'Badge label content.',
    },
  },
} satisfies Meta<typeof Badge>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    variant: 'default',
    children: 'Available',
  },
};

export const Secondary: Story = {
  args: {
    variant: 'secondary',
    children: 'Pending Approval',
  },
};

export const Outline: Story = {
  args: {
    variant: 'outline',
    children: 'Premium',
  },
};
