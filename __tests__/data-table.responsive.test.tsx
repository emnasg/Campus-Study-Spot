// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '@/lib/test-utils';
import { DataTable, type AdminUserTableRow } from '@/components/ui/data-table';

const sampleRows: AdminUserTableRow[] = [
  {
    id: 'row-1',
    name: 'Alexandra Very-Long-Name-For-Mobile-Checks',
    email: 'alexandra.very.long.email.address+admin.mobile.test@example-campus-domain.ca',
    role: 'admin',
    plan: 'Premium',
    joined: '2026-02-01',
    isCurrentUser: false,
  },
  {
    id: 'row-2',
    name: 'Jordan Lee',
    email: 'jordan@example.com',
    role: 'user',
    plan: 'Free',
    joined: '2026-03-01',
    isCurrentUser: true,
  },
];

describe('DataTable responsive rendering', () => {
  it('renders both mobile card and desktop table containers', () => {
    renderWithProviders(
      <DataTable
        tableId="test-users"
        rows={sampleRows}
        updateUserRoleAction={async () => Promise.resolve()}
      />
    );

    expect(screen.getByTestId('data-table-mobile-cards')).toBeInTheDocument();
    expect(screen.getByTestId('data-table-desktop')).toBeInTheDocument();
  });

  it('keeps role actions and current-user state in responsive paths', () => {
    renderWithProviders(
      <DataTable
        tableId="test-users"
        rows={sampleRows}
        updateUserRoleAction={async () => Promise.resolve()}
      />
    );

    expect(screen.getAllByRole('button', { name: 'Demote to user' }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Current user').length).toBeGreaterThan(0);
  });

  it('shows empty state when there are no rows', () => {
    renderWithProviders(
      <DataTable tableId="test-users-empty" rows={[]} emptyLabel="No users found." />
    );

    expect(screen.getAllByText('No users found.').length).toBeGreaterThan(0);
  });
});
