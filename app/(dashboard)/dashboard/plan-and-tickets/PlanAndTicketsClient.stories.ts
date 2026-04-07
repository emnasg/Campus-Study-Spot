import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import PlanAndTicketsClient from './PlanAndTicketsClient';

const meta = {
  title: 'Dashboard/PlanAndTicketsClient',
  component: PlanAndTicketsClient,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Shows the student plan status, current ticket balance, and checkout actions for ticket bundles.',
      },
    },
  },
} satisfies Meta<typeof PlanAndTicketsClient>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
