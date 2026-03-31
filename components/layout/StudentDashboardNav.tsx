'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { studentDashboardNavItems } from '@/lib/navigation/student-dashboard';

/**
 * Props for rendering the student dashboard top-level navigation.
 */
export interface StudentDashboardNavProps {
  /**
   * Optional className for outer container styling.
   */
  className?: string;
  /**
   * Optional pathname override for Storybook and tests.
   */
  currentPathname?: string;
}

export default function StudentDashboardNav({
  className,
  currentPathname,
}: StudentDashboardNavProps): React.ReactElement {
  const pathname = usePathname();
  const activePathname = currentPathname ?? pathname;

  return (
    <nav aria-label="Student dashboard" className={className}>
      <ul className="grid gap-2 md:grid-cols-4 md:gap-3">
        {studentDashboardNavItems.map((item) => {
          const isActive = activePathname === item.href;

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 w-full items-center justify-center rounded-lg border px-4 py-2 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  isActive
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-background text-foreground hover:bg-muted'
                )}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
