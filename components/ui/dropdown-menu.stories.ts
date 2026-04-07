import { createElement } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';

const meta = {
  title: 'UI/DropdownMenu',
  component: DropdownMenu,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Wrap with DropdownMenu and DropdownMenuTrigger.\n2. Place account actions as DropdownMenuItem entries.\n3. Use separators to group actions like profile, role switch, and logout.',
      },
    },
  },
  argTypes: {
    triggerLabel: {
      control: 'text',
      description: 'Label shown on the trigger button.',
    },
    accountLabel: {
      control: 'text',
      description: 'User email or account label shown at top of menu.',
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<{ triggerLabel: string; accountLabel: string }>;

export const Default: Story = {
  args: {
    triggerLabel: 'Account',
    accountLabel: 'admin@campus.ca',
  },
  render: ({ triggerLabel, accountLabel }) =>
    createElement(
      'div',
      { className: 'flex min-h-40 items-center justify-center bg-background p-8' },
      createElement(
        DropdownMenu,
        null,
        createElement(
          DropdownMenuTrigger,
          {
            className:
              'rounded-lg bg-muted px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/80',
          },
          triggerLabel
        ),
        createElement(
          DropdownMenuContent,
          { align: 'end', className: 'w-64' },
          createElement(
            DropdownMenuLabel,
            { className: 'truncate px-2 py-1 text-xs text-muted-foreground' },
            accountLabel
          ),
          createElement(DropdownMenuSeparator, null),
          createElement(DropdownMenuItem, null, 'Profile Settings'),
          createElement(DropdownMenuItem, null, 'View as Student'),
          createElement(DropdownMenuSeparator, null),
          createElement(DropdownMenuItem, null, 'Log out')
        )
      )
    ),
};

export const AdminViewingAsStudent: Story = {
  args: {
    triggerLabel: 'Account',
    accountLabel: 'admin@campus.ca',
  },
  render: ({ triggerLabel, accountLabel }) =>
    createElement(
      'div',
      { className: 'flex min-h-40 items-center justify-center bg-background p-8' },
      createElement(
        DropdownMenu,
        null,
        createElement(
          DropdownMenuTrigger,
          {
            className:
              'rounded-lg bg-muted px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/80',
          },
          triggerLabel
        ),
        createElement(
          DropdownMenuContent,
          { align: 'end', className: 'w-64' },
          createElement(
            DropdownMenuLabel,
            { className: 'truncate px-2 py-1 text-xs text-muted-foreground' },
            accountLabel
          ),
          createElement(DropdownMenuSeparator, null),
          createElement(DropdownMenuItem, null, 'Profile Settings'),
          createElement(DropdownMenuItem, null, 'Go to Admin Dashboard'),
          createElement(DropdownMenuSeparator, null),
          createElement(DropdownMenuItem, null, 'Log out')
        )
      )
    ),
};
