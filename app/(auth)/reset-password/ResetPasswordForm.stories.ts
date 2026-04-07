import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import ResetPasswordForm from './ResetPasswordForm';

const meta = {
  title: 'Auth/ResetPasswordForm',
  component: ResetPasswordForm,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'New password form shown after a user clicks a valid recovery link in their inbox.\n\n' +
          'Usage:\n\n' +
          '1. User reaches this page via `/auth/confirm?token_hash=…&type=recovery`, which exchanges the token and sets a recovery session.\n' +
          '2. The parent `ResetPasswordPage` server component guards against unauthenticated access.\n' +
          '3. On submit, calls `supabase.auth.updateUser({ password })` and redirects to `/login` on success.\n' +
          '4. Expired or invalid sessions surface an inline error with a link to `/forgot-password`.',
      },
    },
  },
} satisfies Meta<typeof ResetPasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
