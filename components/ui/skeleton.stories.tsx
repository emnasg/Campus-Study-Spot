import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Skeleton } from './skeleton';

const meta = {
  title: 'UI/Skeleton',
  component: Skeleton,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Match loaded layout shape to prevent jumps.\n2. Use mixed widths for realistic content rhythm.\n3. Prefer grouped skeleton blocks over spinner-only loading for content regions.',
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Utility classes defining skeleton size and shape.',
    },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    className: 'h-4 w-48',
  },
};

export const CardLayout: Story = {
  render: () => (
    <div className="max-w-xl space-y-3 rounded-xl border border-border p-5">
      <Skeleton className="h-6 w-2/5" />
      <Skeleton className="h-4 w-3/4" />
      <div className="pt-2">
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  ),
};

export const ListRows: Story = {
  render: () => (
    <div className="max-w-2xl space-y-2">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-14 w-full" />
    </div>
  ),
};
