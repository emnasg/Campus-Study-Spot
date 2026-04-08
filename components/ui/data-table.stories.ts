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

const meta = {
  title: 'UI/DataTable',
  component: DataTable,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Use sortable headers with aria-sort for accessibility.\n2. Toggle column visibility from the Columns menu.\n3. Provide a stable tableId to persist visibility preferences in localStorage.',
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
