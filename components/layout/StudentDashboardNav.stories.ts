import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import StudentDashboardNav from './StudentDashboardNav';

const meta = {
  title: 'Layout/StudentDashboardNav',
  component: StudentDashboardNav,
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Default route highlight: <StudentDashboardNav />\n2. Custom active route: <StudentDashboardNav currentPathname="/dashboard/my-bookings" />',
      },
    },
  },
  argTypes: {
    className: {
      control: { type: 'text' },
      description: 'Optional class name for the container.',
    },
    currentPathname: {
      control: { type: 'text' },
      description: 'Optional pathname override for previews and tests.',
    },
  },
  args: {
    className: '',
    currentPathname: '/dashboard',
  },
} satisfies Meta<typeof StudentDashboardNav>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const MyBookingsActive: Story = {
  args: {
    currentPathname: '/dashboard/my-bookings',
  },
};

export const PlanAndTicketsActive: Story = {
  args: {
    currentPathname: '/dashboard/plan-and-tickets',
  },
};
