import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { AvatarGroup } from './avatar-group';

const meta = {
  title: 'UI/AvatarGroup',
  component: AvatarGroup,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Basic stack: <AvatarGroup items={items} />\n2. Custom size: <AvatarGroup items={items} size="md" />\n3. Overflow cap: <AvatarGroup items={items} maxVisible={2} />',
      },
    },
  },
  argTypes: {
    items: {
      control: { type: 'object' },
      description: 'Participant records used for avatar and fallback initials.',
    },
    maxVisible: {
      control: { type: 'number' },
      description: 'Maximum avatars shown before rendering overflow count.',
    },
    size: {
      control: { type: 'radio' },
      options: ['sm', 'md'],
      description: 'Avatar size in the stack.',
    },
  },
  args: {
    items: [
      { id: 'you', label: 'You' },
      { id: 'member-1', label: 'Alex Kim' },
      { id: 'member-2', label: 'Jo Lee' },
      { id: 'member-3', label: 'Chris Wu' },
    ],
    maxVisible: 3,
    size: 'sm',
  },
} satisfies Meta<typeof AvatarGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Medium: Story = {
  args: {
    size: 'md',
  },
};

export const Overflow: Story = {
  args: {
    maxVisible: 2,
  },
};
