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
          'Usage examples:\n\n1. Live mode: <MyBookingsPanel />\n2. Prefilled spot: <MyBookingsPanel selectedSpotId="..." />\n3. Empty preview: <MyBookingsPanel scenario="empty" />',
      },
    },
  },
  argTypes: {
    selectedSpotId: {
      control: { type: 'text' },
      description: 'Optional spot UUID used to prefill the create booking form.',
    },
    scenario: {
      options: ['live', 'loading', 'empty', 'error'],
      control: { type: 'select' },
      description: 'Preview state for Storybook without calling real APIs.',
    },
  },
  args: {
    selectedSpotId: '',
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

export const PrefilledSpot: Story = {
  args: {
    selectedSpotId: '11111111-1111-4111-8111-111111111111',
    scenario: 'empty',
  },
};
