import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Avatar, AvatarFallback, AvatarImage } from './avatar';

const meta = {
  title: 'UI/Avatar',
  component: Avatar,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Render profile media with fallback initials.\n2. Keep avatar shape and clipping consistent across cards and tables.\n3. Use size utilities on Avatar root for compact and large variants.',
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Optional size and layout classes applied to the avatar root.',
    },
  },
} satisfies Meta<typeof Avatar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Avatar {...args}>
      <AvatarImage
        src="https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160&h=160&fit=crop"
        alt="Student avatar"
      />
      <AvatarFallback>SR</AvatarFallback>
    </Avatar>
  ),
};

export const FallbackOnly: Story = {
  render: (args) => (
    <Avatar {...args}>
      <AvatarFallback>JS</AvatarFallback>
    </Avatar>
  ),
};

export const Large: Story = {
  render: (args) => (
    <Avatar {...args} className="h-16 w-16">
      <AvatarImage
        src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop"
        alt="Admin avatar"
      />
      <AvatarFallback>AM</AvatarFallback>
    </Avatar>
  ),
};
