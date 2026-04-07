import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import ForgotPasswordForm from './ForgotPasswordForm';

const meta = {
  title: 'Auth/ForgotPasswordForm',
  component: ForgotPasswordForm,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Email input form that triggers a Supabase password reset email.\n\n' +
          'Usage:\n\n' +
          '1. Linked from `/login` via the "Forgot password?" link.\n' +
          '2. On submit, calls `supabase.auth.resetPasswordForEmail` with a redirect to `/auth/confirm?next=/reset-password`.\n' +
          '3. On success, transitions to an inline confirmation state without a page navigation.\n' +
          '4. The user can go back to the form from the confirmation state via "Send again".',
      },
    },
  },
  argTypes: {
    defaultSent: {
      control: 'boolean',
      description: 'Preview the post-submission confirmation state (Storybook use only).',
    },
  },
} satisfies Meta<typeof ForgotPasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    defaultSent: false,
  },
};

export const SentConfirmation: Story = {
  args: {
    defaultSent: true,
  },
};
