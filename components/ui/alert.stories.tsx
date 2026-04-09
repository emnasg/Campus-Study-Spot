import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Alert, AlertDescription, AlertTitle } from './alert';

const meta = {
  title: 'UI/Alert',
  component: Alert,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Use for recoverable warnings and inline feedback.\n2. Include a short title plus one action-oriented description line.\n3. Apply contextual border and text utilities per variant context.',
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Optional utility classes applied to the container.',
    },
  },
} satisfies Meta<typeof Alert>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Alert {...args}>
      <AlertTitle>Heads up</AlertTitle>
      <AlertDescription>Your booking request is pending member approval.</AlertDescription>
    </Alert>
  ),
};

export const ErrorState: Story = {
  render: (args) => (
    <Alert {...args} className="border-destructive/30 bg-destructive/10 text-destructive">
      <AlertTitle>Unable to save changes</AlertTitle>
      <AlertDescription>Check your connection and try again.</AlertDescription>
    </Alert>
  ),
};
