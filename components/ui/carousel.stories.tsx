import type { Meta, StoryObj } from '@storybook/nextjs-vite';

import { Card, CardContent } from '@/components/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

const meta: Meta<typeof Carousel> = {
  title: 'UI/Carousel',
  component: Carousel,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'Usage examples:\n\n1. Basic carousel: <Carousel><CarouselContent><CarouselItem /></CarouselContent></Carousel>\n2. With controls: add <CarouselPrevious /> and <CarouselNext /> to navigate slides.',
      },
    },
  },
  argTypes: {
    orientation: {
      control: { type: 'radio' },
      options: ['horizontal', 'vertical'],
      description: 'Scroll orientation for carousel slides.',
    },
  },
  args: {
    orientation: 'horizontal',
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-80">
      <Carousel {...args}>
        <CarouselContent>
          {Array.from({ length: 4 }, (_, index) => (
            <CarouselItem key={`carousel-item-${index + 1}`}>
              <Card>
                <CardContent className="flex h-36 items-center justify-center text-2xl font-semibold">
                  Slide {index + 1}
                </CardContent>
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
};

export const Vertical: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => (
    <div className="h-80 w-80">
      <Carousel {...args} className="h-full">
        <CarouselContent className="h-full">
          {Array.from({ length: 4 }, (_, index) => (
            <CarouselItem key={`vertical-carousel-item-${index + 1}`} className="h-full">
              <Card className="h-full">
                <CardContent className="flex h-full items-center justify-center text-2xl font-semibold">
                  Slide {index + 1}
                </CardContent>
              </Card>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  ),
};
