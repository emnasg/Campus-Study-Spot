import { createElement } from 'react';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { ToastViewport, type ToastRecord } from './toast';

const sampleToasts: ToastRecord[] = [
  {
    id: 'toast-success',
    variant: 'success',
    title: 'Logged in',
    description: 'Opening your dashboard now.',
    duration: 5000,
  },
  {
    id: 'toast-info',
    variant: 'info',
    title: 'Route updated',
    description: 'Filters changed to show premium spots only.',
    duration: 5000,
  },
];

const meta = {
  title: 'UI/ToastViewport',
  component: ToastViewport,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. App shell: wrap the root layout with <ToastProvider>.\n2. Publish a toast: const { showToast } = useToast();\n3. Queue variants: success and info auto-dismiss, warning and error stay until dismissed.',
      },
    },
  },
  argTypes: {
    toasts: {
      control: { type: 'object' },
      description: 'Queue items rendered in the fixed toast viewport.',
    },
    onDismiss: {
      action: 'dismissed',
      description: 'Called when a toast close action is triggered.',
    },
  },
  args: {
    onDismiss: () => undefined,
    toasts: sampleToasts,
  },
  render: (args) =>
    createElement(
      'div',
      { className: 'min-h-screen bg-background' },
      createElement(ToastViewport, args)
    ),
} satisfies Meta<typeof ToastViewport>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WarningAndError: Story = {
  args: {
    toasts: [
      {
        id: 'toast-warning',
        variant: 'warning',
        title: 'Admin access required',
        description: 'You were moved to the student dashboard.',
        duration: null,
      },
      {
        id: 'toast-error',
        variant: 'error',
        title: 'Login failed',
        description: 'Check your email and password, then try again.',
        duration: null,
      },
    ],
  },
};

export const SingleInfoToast: Story = {
  args: {
    toasts: [
      {
        id: 'toast-info-single',
        variant: 'info',
        title: 'Spot details refreshed',
        description: 'Availability is current as of just now.',
        duration: 5000,
      },
    ],
  },
};
