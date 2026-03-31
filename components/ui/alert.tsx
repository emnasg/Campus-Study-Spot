import type { HTMLAttributes, ReactElement } from 'react';

import { cn } from '@/lib/utils';

export function Alert({ className, ...props }: HTMLAttributes<HTMLDivElement>): ReactElement {
  return (
    <div
      role="alert"
      className={cn('rounded-xl border border-border bg-background p-5 text-foreground', className)}
      {...props}
    />
  );
}

export function AlertTitle({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLHeadingElement>): ReactElement {
  return (
    <h3 className={cn('text-lg font-semibold', className)} {...props}>
      {children}
    </h3>
  );
}

export function AlertDescription({
  className,
  ...props
}: HTMLAttributes<HTMLParagraphElement>): ReactElement {
  return <p className={cn('mt-2 text-sm text-muted-foreground', className)} {...props} />;
}
