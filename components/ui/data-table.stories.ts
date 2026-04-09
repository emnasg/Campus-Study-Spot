import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { DataTable, type AdminUserTableRow } from './data-table';

const sampleRows: AdminUserTableRow[] = [
  {
    id: '1',
    name: 'Alex Reid',
    email: 'alex@example.com',
    role: 'admin',
    plan: 'Premium',
    joined: '2026-03-01',
    isCurrentUser: false,
  },
  {
    id: '2',
    name: 'Jordan Lee',
    email: 'jordan@example.com',
    role: 'user',
    plan: 'Free',
    joined: '2026-03-05',
    isCurrentUser: true,
  },
];

const mobileStressRows: AdminUserTableRow[] = [
  {
    id: '3',
    name: 'Patricia Montgomery-Santos',
    email: 'patricia.montgomery-santos.long.email.address+campus.admin@exampleuniversitydomain.ca',
    role: 'admin',
    plan: 'Premium',
    joined: '2026-01-12',
    isCurrentUser: false,
  },
  {
    id: '4',
    name: 'Kim',
    email: 'kim@example.com',
    role: 'user',
    plan: 'Free',
    joined: '2026-03-28',
    isCurrentUser: true,
  },
];

const meta = {
  title: 'UI/DataTable',
  component: DataTable,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Search users by name or email and open Filters for role/plan and column controls.\n2. Use sortable headers with aria-sort for accessibility.\n3. Toggle column visibility from the Filters panel.\n4. Navigate pages with Previous/Next controls.\n5. Confirm role promotions/demotions before submitting.',
      },
    },
  },
  argTypes: {
    tableId: {
      control: 'text',
      description: 'Stable localStorage key suffix used for column visibility persistence.',
    },
    rows: {
      control: { type: 'object' },
      description: 'User rows rendered by the table component.',
    },
    emptyLabel: {
      control: 'text',
      description: 'Message shown when no rows are available.',
    },
  },
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    tableId: 'storybook-admin-users',
    rows: sampleRows,
    emptyLabel: 'No users found.',
  },
};

export const EmptyState: Story = {
  args: {
    tableId: 'storybook-admin-users-empty',
    rows: [],
    emptyLabel: 'No users found.',
  },
};

export const MobileCards: Story = {
  args: {
    tableId: 'storybook-admin-users-mobile-cards',
    rows: mobileStressRows,
    emptyLabel: 'No users found.',
  },
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
    docs: {
      description: {
        story:
          'Mobile-focused scenario with long values to verify card readability, wrapping, and action control spacing on narrow screens.',
      },
    },
  },
};
