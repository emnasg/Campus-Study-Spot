import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

const meta = {
  title: 'UI/Tabs',
  component: Tabs,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Basic tabs: <Tabs defaultValue="active">...</Tabs>\n2. Controlled tabs: <Tabs value={tab} onValueChange={setTab}>...</Tabs>',
      },
    },
  },
  argTypes: {
    defaultValue: {
      control: { type: 'text' },
      description: 'Default selected tab value for uncontrolled usage.',
    },
  },
  args: {
    defaultValue: 'active',
  },
  render: (args) => (
    <Tabs defaultValue={args.defaultValue} className="w-full max-w-xl">
      <TabsList>
        <TabsTrigger value="active">Active</TabsTrigger>
        <TabsTrigger value="history">History</TabsTrigger>
      </TabsList>
      <TabsContent value="active" className="rounded-md border border-border p-4">
        Active booking rows appear here.
      </TabsContent>
      <TabsContent value="history" className="rounded-md border border-border p-4">
        Historical booking rows appear here.
      </TabsContent>
    </Tabs>
  ),
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
