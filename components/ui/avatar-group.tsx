import * as React from 'react';

import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from './avatar';

export interface AvatarGroupItem {
  id: string;
  label: string;
  src?: string;
}

export interface AvatarGroupProps {
  items: AvatarGroupItem[];
  maxVisible?: number;
  size?: 'sm' | 'md';
  className?: string;
}

function getInitials(label: string): string {
  const normalized = label.trim();
  if (!normalized) {
    return '?';
  }

  const parts = normalized.split(/\s+/).slice(0, 2);
  const initials = parts.map((part) => part.charAt(0).toUpperCase()).join('');

  return initials || normalized.slice(0, 2).toUpperCase();
}

/**
 * Grouped avatar stack for compact participant display.
 */
export function AvatarGroup({
  items,
  maxVisible = 3,
  size = 'sm',
  className,
}: AvatarGroupProps): React.ReactElement {
  const visible = items.slice(0, maxVisible);
  const overflow = Math.max(items.length - visible.length, 0);
  const sizeClass = size === 'md' ? 'h-8 w-8 text-xs' : 'h-7 w-7 text-[10px]';

  return (
    <div className={cn('flex -space-x-2', className)} aria-label="Participant avatars">
      {visible.map((item) => (
        <Avatar
          key={item.id}
          className={cn('border border-background bg-primary/10 text-primary', sizeClass)}
        >
          {item.src ? <AvatarImage src={item.src} alt={item.label} /> : null}
          <AvatarFallback>{getInitials(item.label)}</AvatarFallback>
        </Avatar>
      ))}
      {overflow > 0 ? (
        <Avatar
          className={cn('border border-background bg-muted text-muted-foreground', sizeClass)}
        >
          <AvatarFallback>+{overflow}</AvatarFallback>
        </Avatar>
      ) : null}
    </div>
  );
}
