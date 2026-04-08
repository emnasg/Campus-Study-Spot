'use client';

import { useEffect, useMemo, useState } from 'react';

import { cn } from '@/lib/utils';

type SortableColumn = 'name' | 'email' | 'role' | 'plan' | 'joined';
type SortDirection = 'asc' | 'desc';

type VisibilityMap = Record<SortableColumn, boolean>;

const DEFAULT_VISIBILITY: VisibilityMap = {
  name: true,
  email: true,
  role: true,
  plan: true,
  joined: true,
};

const COLUMN_LABELS: Record<SortableColumn, string> = {
  name: 'Name',
  email: 'Email',
  role: 'Role',
  plan: 'Plan',
  joined: 'Joined',
};

export interface AdminUserTableRow {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'user';
  plan: 'Free' | 'Premium';
  joined: string;
  isCurrentUser: boolean;
}

export interface DataTableProps {
  tableId: string;
  rows: AdminUserTableRow[];
  emptyLabel?: string;
  updateUserRoleAction?: (formData: FormData) => Promise<void>;
}

function RoleBadge({ role }: { role: AdminUserTableRow['role'] }): React.ReactElement {
  return (
    <span
      className={cn(
        'rounded-full px-2 py-1 text-xs font-medium',
        role === 'admin' ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
      )}
    >
      {role}
    </span>
  );
}

function toSortValue(row: AdminUserTableRow, column: SortableColumn): string {
  switch (column) {
    case 'name':
      return row.name;
    case 'email':
      return row.email;
    case 'role':
      return row.role;
    case 'plan':
      return row.plan;
    case 'joined':
      return row.joined;
    default:
      return '';
  }
}

function safeParseVisibility(rawValue: string | null): VisibilityMap {
  if (!rawValue) return DEFAULT_VISIBILITY;

  try {
    const parsed = JSON.parse(rawValue) as Partial<VisibilityMap>;

    return {
      name: parsed.name ?? DEFAULT_VISIBILITY.name,
      email: parsed.email ?? DEFAULT_VISIBILITY.email,
      role: parsed.role ?? DEFAULT_VISIBILITY.role,
      plan: parsed.plan ?? DEFAULT_VISIBILITY.plan,
      joined: parsed.joined ?? DEFAULT_VISIBILITY.joined,
    };
  } catch {
    return DEFAULT_VISIBILITY;
  }
}

export function DataTable({
  tableId,
  rows,
  emptyLabel = 'No rows found.',
  updateUserRoleAction,
}: DataTableProps): React.ReactElement {
  const [sortColumn, setSortColumn] = useState<SortableColumn>('joined');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const storageKey = `data-table:${tableId}:visible-columns`;

  const [columnVisibility, setColumnVisibility] = useState<VisibilityMap>(() => {
    if (typeof window === 'undefined') return DEFAULT_VISIBILITY;
    return safeParseVisibility(window.localStorage.getItem(storageKey));
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(storageKey, JSON.stringify(columnVisibility));
  }, [columnVisibility, storageKey]);

  const sortedRows = useMemo(() => {
    const nextRows = [...rows];

    nextRows.sort((left, right) => {
      const leftValue = toSortValue(left, sortColumn);
      const rightValue = toSortValue(right, sortColumn);
      const comparison = leftValue.localeCompare(rightValue, undefined, { numeric: true });

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return nextRows;
  }, [rows, sortColumn, sortDirection]);

  const toggleSort = (column: SortableColumn): void => {
    setSortColumn((currentColumn) => {
      if (currentColumn === column) {
        setSortDirection((currentDirection) => (currentDirection === 'asc' ? 'desc' : 'asc'));
        return currentColumn;
      }

      setSortDirection('asc');
      return column;
    });
  };

  const setColumnVisible = (column: SortableColumn, isVisible: boolean): void => {
    setColumnVisibility((previous) => ({
      ...previous,
      [column]: isVisible,
    }));
  };

  const ariaSortFor = (column: SortableColumn): 'none' | 'ascending' | 'descending' => {
    if (sortColumn !== column) return 'none';
    return sortDirection === 'asc' ? 'ascending' : 'descending';
  };

  const visibleColumns = (Object.keys(COLUMN_LABELS) as SortableColumn[]).filter(
    (column) => columnVisibility[column]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <details className="group relative w-full sm:w-auto">
          <summary className="w-full cursor-pointer rounded-md border border-border px-3 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:w-auto">
            Columns
          </summary>
          <div className="absolute left-0 right-0 z-10 mt-2 rounded-lg border border-border bg-background p-3 shadow-lg sm:left-auto sm:right-0 sm:w-56">
            <ul className="space-y-2 text-sm">
              {(Object.keys(COLUMN_LABELS) as SortableColumn[]).map((column) => (
                <li key={column}>
                  <label className="flex items-center gap-2 text-foreground">
                    <input
                      type="checkbox"
                      checked={columnVisibility[column]}
                      onChange={(event) => setColumnVisible(column, event.target.checked)}
                      className="h-4 w-4"
                    />
                    <span>{COLUMN_LABELS[column]}</span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        </details>
      </div>

      <div data-testid="data-table-mobile-cards" className="space-y-3 md:hidden">
        {sortedRows.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            {emptyLabel}
          </p>
        ) : (
          sortedRows.map((row) => {
            const nextRole: 'admin' | 'user' = row.role === 'admin' ? 'user' : 'admin';

            return (
              <article key={row.id} className="rounded-lg border border-border bg-muted/20 p-4">
                <dl className="space-y-2 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Name</dt>
                    <dd className="max-w-[70%] text-right font-medium text-foreground">
                      <span className="line-clamp-2">{row.name}</span>
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Email</dt>
                    <dd className="max-w-[70%] text-right text-foreground">
                      <span className="break-all">{row.email}</span>
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Role</dt>
                    <dd>
                      <RoleBadge role={row.role} />
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Plan</dt>
                    <dd className="text-foreground">{row.plan}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted-foreground">Joined</dt>
                    <dd className="text-foreground">{row.joined}</dd>
                  </div>
                </dl>

                <div className="mt-4">
                  {row.isCurrentUser ? (
                    <span className="inline-flex rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                      Current user
                    </span>
                  ) : updateUserRoleAction ? (
                    <form action={updateUserRoleAction}>
                      <input type="hidden" name="userId" value={row.id} />
                      <input type="hidden" name="role" value={nextRole} />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                      >
                        {row.role === 'admin' ? 'Demote to user' : 'Promote to admin'}
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-muted-foreground"
                    >
                      Actions unavailable
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      <div data-testid="data-table-desktop" className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              {visibleColumns.map((column) => (
                <th
                  key={column}
                  className="pb-3 font-medium text-muted-foreground"
                  aria-sort={ariaSortFor(column)}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(column)}
                    className="inline-flex items-center gap-1 rounded px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    {COLUMN_LABELS[column]}
                    <span aria-hidden="true" className="text-xs text-muted-foreground">
                      {sortColumn === column ? (sortDirection === 'asc' ? '▲' : '▼') : '↕'}
                    </span>
                  </button>
                </th>
              ))}
              <th className="pb-3 font-medium text-muted-foreground">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedRows.length === 0 ? (
              <tr>
                <td className="py-4 text-muted-foreground" colSpan={visibleColumns.length + 1}>
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              sortedRows.map((row, index) => {
                const nextRole: 'admin' | 'user' = row.role === 'admin' ? 'user' : 'admin';
                const rowClass = index === sortedRows.length - 1 ? '' : 'border-b border-border';

                return (
                  <tr key={row.id} className={rowClass}>
                    {visibleColumns.includes('name') && (
                      <td className="py-3 text-foreground">{row.name}</td>
                    )}
                    {visibleColumns.includes('email') && (
                      <td className="max-w-xs py-3 text-muted-foreground">
                        <span className="block truncate">{row.email}</span>
                      </td>
                    )}
                    {visibleColumns.includes('role') && (
                      <td className="py-3">
                        <RoleBadge role={row.role} />
                      </td>
                    )}
                    {visibleColumns.includes('plan') && (
                      <td className="py-3 text-muted-foreground">{row.plan}</td>
                    )}
                    {visibleColumns.includes('joined') && (
                      <td className="py-3 text-muted-foreground">{row.joined}</td>
                    )}
                    <td className="py-3">
                      {row.isCurrentUser ? (
                        <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                          Current user
                        </span>
                      ) : updateUserRoleAction ? (
                        <form action={updateUserRoleAction}>
                          <input type="hidden" name="userId" value={row.id} />
                          <input type="hidden" name="role" value={nextRole} />
                          <button
                            type="submit"
                            className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                          >
                            {row.role === 'admin' ? 'Demote to user' : 'Promote to admin'}
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground"
                        >
                          Actions unavailable
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
