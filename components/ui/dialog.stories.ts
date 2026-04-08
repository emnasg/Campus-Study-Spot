import { createElement } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Button } from './button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';

const meta = {
  title: 'UI/Dialog',
  component: Dialog,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Wrap dialog content with Dialog and DialogContent.\n2. Use DialogTrigger for open actions.\n3. Use DialogClose for explicit close actions in footer buttons.',
      },
    },
  },
  argTypes: {
    title: {
      control: 'text',
      description: 'Dialog title text.',
    },
    description: {
      control: 'text',
      description: 'Dialog supporting description text.',
    },
    triggerLabel: {
      control: 'text',
      description: 'Trigger button label.',
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<{ title: string; description: string; triggerLabel: string }>;

export const Default: Story = {
  args: {
    title: 'Welcome to Premium',
    description: 'You now have access to premium study spaces and amenities.',
    triggerLabel: 'Open Dialog',
  },
  render: ({ title, description, triggerLabel }) =>
    createElement(
      'div',
      { className: 'flex min-h-60 items-center justify-center bg-background p-8' },
      createElement(
        Dialog,
        null,
        createElement(DialogTrigger, { asChild: true }, createElement(Button, null, triggerLabel)),
        createElement(
          DialogContent,
          null,
          createElement(
            DialogHeader,
            null,
            createElement(DialogTitle, null, title),
            createElement(DialogDescription, null, description)
          ),
          createElement(
            DialogFooter,
            null,
            createElement(
              DialogClose,
              { asChild: true },
              createElement(Button, { variant: 'secondary' }, 'Close')
            )
          )
        )
      )
    ),
};

export const LongContent: Story = {
  args: {
    title: 'Review your updated plan benefits',
    description:
      'Premium gives you higher extension limits, premium spot access, and improved availability insights.',
    triggerLabel: 'Open Benefits Dialog',
  },
  render: ({ title, description, triggerLabel }) =>
    createElement(
      'div',
      { className: 'min-h-60 bg-background p-8' },
      createElement(
        Dialog,
        { defaultOpen: true },
        createElement(DialogTrigger, { asChild: true }, createElement(Button, null, triggerLabel)),
        createElement(
          DialogContent,
          null,
          createElement(
            DialogHeader,
            null,
            createElement(DialogTitle, null, title),
            createElement(DialogDescription, null, description)
          ),
          createElement(
            'p',
            { className: 'mt-4 text-sm text-foreground' },
            'You can keep browsing while this modal is open or close it to continue in the dashboard flow.'
          ),
          createElement(
            DialogFooter,
            null,
            createElement(DialogClose, { asChild: true }, createElement(Button, null, 'Continue'))
          )
        )
      )
    ),
};
