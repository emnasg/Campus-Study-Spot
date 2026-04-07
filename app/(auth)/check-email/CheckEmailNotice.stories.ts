import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import CheckEmailNotice from './CheckEmailNotice';

const meta = {
  title: 'Auth/CheckEmailNotice',
  component: CheckEmailNotice,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          'Post-action notice that tells the user to check their inbox.\n\n' +
          'Usage:\n\n' +
          '1. After signup when email confirmation is required — shows a resend option.\n' +
          '2. After forgot-password submission — no resend option (handled by navigating back to the forgot-password form).\n' +
          'The `type` prop controls copy and whether the resend button is visible.',
      },
    },
  },
  argTypes: {
    type: {
      control: 'select',
      options: ['signup', 'recovery'],
      description: 'The auth action type that triggered this screen.',
    },
    email: {
      control: 'text',
      description: 'The email address the link was sent to. Displayed and used for resend.',
    },
  },
} satisfies Meta<typeof CheckEmailNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    type: 'signup',
    email: 'student@university.edu',
  },
};

export const NoEmail: Story = {
  args: {
    type: 'signup',
    email: undefined,
  },
};

export const PasswordReset: Story = {
  args: {
    type: 'recovery',
    email: 'student@university.edu',
  },
};
