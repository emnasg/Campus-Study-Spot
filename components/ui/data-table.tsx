'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type SortableColumn = 'name' | 'email' | 'role' | 'plan' | 'joined';
type SortDirection = 'asc' | 'desc';
type RoleFilter = 'all' | 'admin' | 'user';
type PlanFilter = 'all' | 'Free' | 'Premium';

type VisibilityMap = Record<SortableColumn, boolean>;
const PAGE_SIZE = 10;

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

interface RoleAssignmentControlProps {
  row: AdminUserTableRow;
  updateUserRoleAction?: (formData: FormData) => Promise<void>;
}

function RoleAssignmentControl({
  row,
  updateUserRoleAction,
}: RoleAssignmentControlProps): React.ReactElement {
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const nextRole: 'admin' | 'user' = row.role === 'admin' ? 'user' : 'admin';

  if (row.isCurrentUser) {
    return (
      <Badge variant="default" className="self-center">
        Current user
      </Badge>
    );
  }

  if (!updateUserRoleAction) {
    return (
      <button
        type="button"
        disabled
        className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground"
      >
        Actions unavailable
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        {row.role === 'admin' ? 'Demote to user' : 'Promote to admin'}
      </button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {row.role === 'admin' ? 'Confirm demotion' : 'Confirm promotion'}
            </DialogTitle>
            <DialogDescription>
              {row.role === 'admin'
                ? `This will remove admin privileges from ${row.name}.`
                : `This will grant admin privileges to ${row.name}.`}
            </DialogDescription>
          </DialogHeader>

          <form action={updateUserRoleAction} className="space-y-4">
            <input type="hidden" name="userId" value={row.id} />
            <input type="hidden" name="role" value={nextRole} />

            <DialogFooter>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-11 rounded-md border border-primary/40 bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {row.role === 'admin' ? 'Confirm demotion' : 'Confirm promotion'}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DataTable({
  tableId,
  rows,
  emptyLabel = 'No rows found.',
  updateUserRoleAction,
}: DataTableProps): React.ReactElement {
  const [sortColumn, setSortColumn] = useState<SortableColumn>('joined');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [planFilter, setPlanFilter] = useState<PlanFilter>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [profileDetailsRow, setProfileDetailsRow] = useState<AdminUserTableRow | null>(null);
  const filterPanelRef = useRef<HTMLDivElement | null>(null);

  const storageKey = `data-table:${tableId}:visible-columns`;

  const [columnVisibility, setColumnVisibility] = useState<VisibilityMap>(() => {
    if (typeof window === 'undefined') return DEFAULT_VISIBILITY;
    return safeParseVisibility(window.localStorage.getItem(storageKey));
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(storageKey, JSON.stringify(columnVisibility));
  }, [columnVisibility, storageKey]);

  useEffect(() => {
    if (!showFilters) return;

    const handlePointerDown = (event: MouseEvent): void => {
      if (!filterPanelRef.current) return;
      if (event.target instanceof Node && !filterPanelRef.current.contains(event.target)) {
        setShowFilters(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setShowFilters(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showFilters]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return rows.filter((row) => {
      const matchesQuery =
        normalizedQuery.length === 0 ||
        row.name.toLowerCase().includes(normalizedQuery) ||
        row.email.toLowerCase().includes(normalizedQuery);

      const matchesRole = roleFilter === 'all' || row.role === roleFilter;
      const matchesPlan = planFilter === 'all' || row.plan === planFilter;

      return matchesQuery && matchesRole && matchesPlan;
    });
  }, [planFilter, roleFilter, rows, searchQuery]);

  const sortedRows = useMemo(() => {
    const nextRows = [...filteredRows];

    nextRows.sort((left, right) => {
      const leftValue = toSortValue(left, sortColumn);
      const rightValue = toSortValue(right, sortColumn);
      const comparison = leftValue.localeCompare(rightValue, undefined, { numeric: true });

      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return nextRows;
  }, [filteredRows, sortColumn, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / PAGE_SIZE));
  const effectiveCurrentPage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    const startIndex = (effectiveCurrentPage - 1) * PAGE_SIZE;
    return sortedRows.slice(startIndex, startIndex + PAGE_SIZE);
  }, [effectiveCurrentPage, sortedRows]);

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
  const hiddenColumnCount = (Object.keys(COLUMN_LABELS) as SortableColumn[]).filter(
    (column) => !columnVisibility[column]
  ).length;

  const firstRowIndex = sortedRows.length === 0 ? 0 : (effectiveCurrentPage - 1) * PAGE_SIZE + 1;
  const lastRowIndex = Math.min(effectiveCurrentPage * PAGE_SIZE, sortedRows.length);
  const activeFilterCount =
    Number(roleFilter !== 'all') + Number(planFilter !== 'all') + hiddenColumnCount;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-end">
        <div className="grid gap-3">
          <div className="grid gap-1">
            <label
              htmlFor={`${tableId}-search`}
              className="text-xs font-medium text-muted-foreground"
            >
              Search users
            </label>
            <input
              id={`${tableId}-search`}
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by name or email"
              className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <div className="relative w-full sm:w-auto" ref={filterPanelRef}>
            <button
              type="button"
              onClick={() => setShowFilters((current) => !current)}
              aria-expanded={showFilters}
              aria-controls={`${tableId}-filter-panel`}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:w-auto"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z" />
              </svg>
              <span>Filters</span>
              {activeFilterCount > 0 ? (
                <Badge variant="secondary" className="text-[10px] leading-none">
                  {activeFilterCount}
                </Badge>
              ) : null}
            </button>

            {showFilters ? (
              <div
                id={`${tableId}-filter-panel`}
                role="group"
                aria-label="User filters"
                className="absolute left-0 right-0 z-10 mt-2 space-y-3 rounded-lg border border-border bg-background p-3 shadow-lg sm:left-auto sm:right-0 sm:w-64"
              >
                <div className="grid gap-1">
                  <label
                    htmlFor={`${tableId}-role-filter`}
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Role
                  </label>
                  <select
                    id={`${tableId}-role-filter`}
                    value={roleFilter}
                    onChange={(event) => {
                      setRoleFilter(event.target.value as RoleFilter);
                      setCurrentPage(1);
                    }}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <option value="all">All roles</option>
                    <option value="admin">Admin</option>
                    <option value="user">User</option>
                  </select>
                </div>

                <div className="grid gap-1">
                  <label
                    htmlFor={`${tableId}-plan-filter`}
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Plan
                  </label>
                  <select
                    id={`${tableId}-plan-filter`}
                    value={planFilter}
                    onChange={(event) => {
                      setPlanFilter(event.target.value as PlanFilter);
                      setCurrentPage(1);
                    }}
                    className="h-10 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    <option value="all">All plans</option>
                    <option value="Premium">Premium</option>
                    <option value="Free">Free</option>
                  </select>
                </div>

                <div className="grid gap-2">
                  <p className="text-xs font-medium text-muted-foreground">Columns</p>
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

                <button
                  type="button"
                  onClick={() => {
                    setRoleFilter('all');
                    setPlanFilter('all');
                    setColumnVisibility(DEFAULT_VISIBILITY);
                    setCurrentPage(1);
                  }}
                  disabled={activeFilterCount === 0}
                  className="min-h-11 w-full rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Reset filters
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div data-testid="data-table-mobile-cards" className="space-y-3 md:hidden">
        {paginatedRows.length === 0 ? (
          <p className="rounded-lg border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
            {emptyLabel}
          </p>
        ) : (
          paginatedRows.map((row) => {
            return (
              <article key={row.id} className="rounded-lg border border-border bg-background p-4">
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

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setProfileDetailsRow(row)}
                    className="inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    View profile
                  </button>
                  <RoleAssignmentControl row={row} updateUserRoleAction={updateUserRoleAction} />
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
            {paginatedRows.length === 0 ? (
              <tr>
                <td className="py-4 text-muted-foreground" colSpan={visibleColumns.length + 1}>
                  {emptyLabel}
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, index) => {
                const rowClass = index === paginatedRows.length - 1 ? '' : 'border-b border-border';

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
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setProfileDetailsRow(row)}
                          className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                          View profile
                        </button>
                        <RoleAssignmentControl
                          row={row}
                          updateUserRoleAction={updateUserRoleAction}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>
          Showing {firstRowIndex}-{lastRowIndex} of {sortedRows.length} user
          {sortedRows.length === 1 ? '' : 's'}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}
            disabled={effectiveCurrentPage === 1}
            className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Previous
          </button>
          <span>
            Page {effectiveCurrentPage} of {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))}
            disabled={effectiveCurrentPage >= totalPages}
            className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Next
          </button>
        </div>
      </div>

      <Dialog
        open={Boolean(profileDetailsRow)}
        onOpenChange={(open) => !open && setProfileDetailsRow(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User profile details</DialogTitle>
            <DialogDescription>
              Profile summary, subscription status, and account creation date.
            </DialogDescription>
          </DialogHeader>

          {profileDetailsRow ? (
            <dl className="grid gap-3 text-sm">
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">Name</dt>
                <dd className="text-foreground">{profileDetailsRow.name}</dd>
              </div>
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">Email</dt>
                <dd className="break-all text-foreground">{profileDetailsRow.email}</dd>
              </div>
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">Role</dt>
                <dd className="text-foreground">{profileDetailsRow.role}</dd>
              </div>
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">Subscription status</dt>
                <dd className="text-foreground">{profileDetailsRow.plan}</dd>
              </div>
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">Account created</dt>
                <dd className="text-foreground">{profileDetailsRow.joined}</dd>
              </div>
              <div className="grid gap-1">
                <dt className="text-xs font-medium text-muted-foreground">User ID</dt>
                <dd className="break-all text-foreground">{profileDetailsRow.id}</dd>
              </div>
            </dl>
          ) : null}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setProfileDetailsRow(null)}
              className="min-h-11 rounded-md border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              Close
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
