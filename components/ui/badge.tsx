import type { HTMLAttributes, ReactElement } from 'react';

import { cn } from '@/lib/utils';

type BadgeVariant = 'default' | 'secondary' | 'outline';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-primary/12 text-primary',
  secondary: 'bg-muted text-foreground',
  outline: 'border border-border bg-background text-foreground',
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps): ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide',
        variantClasses[variant],
        className
      )}
      {...props}
    />
  );
}
