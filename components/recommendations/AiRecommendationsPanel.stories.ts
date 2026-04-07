import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import AiRecommendationsPanel from './AiRecommendationsPanel';

const meta = {
  title: 'Recommendations/AiRecommendationsPanel',
  component: AiRecommendationsPanel,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Live mode: <AiRecommendationsPanel />\n2. Premium upsell state: <AiRecommendationsPanel scenario="upsell" />\n3. Success preview: <AiRecommendationsPanel scenario="success" />',
      },
    },
  },
  argTypes: {
    scenario: {
      options: ['live', 'loading', 'error', 'empty', 'success', 'upsell'],
      control: { type: 'select' },
      description: 'Selects runtime behavior or a static state for preview/testing.',
    },
    isPremiumUser: {
      control: { type: 'boolean' },
      description: 'Controls premium-gated live behavior.',
    },
    recommendations: {
      control: { type: 'object' },
      description: 'Optional recommendation rows for the success scenario.',
    },
  },
  args: {
    scenario: 'success',
    isPremiumUser: true,
  },
} satisfies Meta<typeof AiRecommendationsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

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

export const Empty: Story = {
  args: {
    scenario: 'empty',
  },
};

export const Upsell: Story = {
  args: {
    scenario: 'upsell',
  },
};

export const LiveMode: Story = {
  args: {
    scenario: 'live',
    isPremiumUser: true,
  },
};
