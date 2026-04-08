import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import MyBookingsClient from './MyBookingsClient';
import { ToastProvider } from '@/components/ui/toast';
import type { Booking } from '@/types';

const demoBookings: Booking[] = [
  {
    id: 'booking-1',
    spotId: 'spot-101',
    studentId: 'student-1',
    bookingType: 'solo',
    captainId: null,
    approvedMembersCount: 0,
    approvalDeadline: null,
    startTime: '2026-04-15T13:00:00.000Z',
    endTime: '2026-04-15T14:00:00.000Z',
    wasExtended: false,
    ticketsUsed: 0,
    status: 'reserved',
    createdAt: '2026-04-10T12:00:00.000Z',
    updatedAt: '2026-04-10T12:00:00.000Z',
  },
  {
    id: 'booking-2',
    spotId: 'spot-222',
    studentId: 'student-1',
    bookingType: 'group',
    captainId: 'student-1',
    approvedMembersCount: 0,
    approvalDeadline: null,
    startTime: '2026-04-16T15:00:00.000Z',
    endTime: '2026-04-16T16:30:00.000Z',
    wasExtended: false,
    ticketsUsed: 0,
    status: 'pending_approval',
    createdAt: '2026-04-10T12:00:00.000Z',
    updatedAt: '2026-04-10T12:00:00.000Z',
  },
];

const meta = {
  title: 'Dashboard/MyBookingsClient',
  component: MyBookingsClient,
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <ToastProvider>
        <div className="max-w-3xl">
          <Story />
        </div>
      </ToastProvider>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          'My Bookings booking flow surface with date/time/type form and active bookings list states.',
      },
    },
  },
  argTypes: {
    selectedSpotId: {
      control: 'text',
      description: 'When provided, enables the booking form for the selected spot.',
    },
    scenario: {
      control: 'select',
      options: ['live', 'loading', 'error', 'empty', 'success'],
      description: 'Story scenario for deterministic rendering.',
    },
    scenarioErrorMessage: {
      control: 'text',
      description: 'Error message used in the error scenario.',
    },
  },
} satisfies Meta<typeof MyBookingsClient>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    selectedSpotId: '11111111-1111-1111-1111-111111111111',
    scenario: 'success',
    scenarioBookings: demoBookings,
  },
};

export const EmptyState: Story = {
  args: {
    selectedSpotId: '11111111-1111-1111-1111-111111111111',
    scenario: 'empty',
  },
};

export const ErrorState: Story = {
  args: {
    selectedSpotId: '11111111-1111-1111-1111-111111111111',
    scenario: 'error',
    scenarioErrorMessage: 'Unable to load bookings due to network issues.',
  },
};
