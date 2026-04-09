import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Badge } from './badge';
import { Button } from './button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';

const meta = {
  title: 'UI/Card',
  component: Card,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Use CardHeader for title and support copy.\n2. Place status chips and metadata in CardContent blocks.\n3. Keep action rows clear with one primary action and one secondary action.',
      },
    },
  },
  argTypes: {
    className: {
      control: 'text',
      description: 'Optional utility classes applied to the card root.',
    },
  },
} satisfies Meta<typeof Card>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Card {...args} className="max-w-xl">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Engineering Focus Nook</CardTitle>
            <CardDescription>Main Campus, Building B</CardDescription>
          </div>
          <Badge>Available</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">Capacity: 4 people</p>
        <div className="flex gap-2">
          <Button>Book Spot</Button>
          <Button variant="secondary">View Details</Button>
        </div>
      </CardContent>
    </Card>
  ),
};

export const QuietEmptyState: Story = {
  render: (args) => (
    <Card {...args} className="max-w-xl">
      <CardHeader>
        <CardTitle>No Active Bookings</CardTitle>
        <CardDescription>Reserve a study spot to see upcoming sessions here.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button>Browse Spots</Button>
      </CardContent>
    </Card>
  ),
};
