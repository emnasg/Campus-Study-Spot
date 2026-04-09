import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import MyBookingsPanel from './MyBookingsPanel';

const meta = {
  title: 'Dashboard/MyBookingsPanel',
  component: MyBookingsPanel,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Live mode: <MyBookingsPanel />\n2. Empty preview: <MyBookingsPanel scenario="empty" />',
      },
    },
  },
  argTypes: {
    scenario: {
      options: ['live', 'loading', 'empty', 'error'],
      control: { type: 'select' },
      description: 'Preview state for Storybook without calling real APIs.',
    },
  },
  args: {
    scenario: 'empty',
  },
} satisfies Meta<typeof MyBookingsPanel>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const LiveApiMode: Story = {
  args: {
    scenario: 'live',
  },
};

export const Loading: Story = {
  args: {
    scenario: 'loading',
  },
};

export const Error: Story = {
  args: {
    scenario: 'error',
  },
};
