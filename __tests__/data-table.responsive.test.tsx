// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

  it('filters users by search text and role', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <DataTable
        tableId="test-users-filters"
        rows={sampleRows}
        updateUserRoleAction={async () => Promise.resolve()}
      />
    );

    await user.type(screen.getByLabelText('Search users'), 'Jordan');
    expect(
      screen.queryByText('Alexandra Very-Long-Name-For-Mobile-Checks')
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Jordan Lee').length).toBeGreaterThan(0);

    await user.clear(screen.getByLabelText('Search users'));
    const filtersButton = screen.getByRole('button', { name: 'Filters' });
    await user.click(filtersButton);
    expect(filtersButton).toHaveAttribute('aria-expanded', 'true');
    await user.selectOptions(screen.getByLabelText('Role', { selector: 'select' }), 'admin');

    expect(
      screen.getAllByText('Alexandra Very-Long-Name-For-Mobile-Checks').length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Jordan Lee')).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(filtersButton).toHaveAttribute('aria-expanded', 'false');
  });

  it('supports pagination and profile details modal', async () => {
    const user = userEvent.setup();

    const paginationRows: AdminUserTableRow[] = Array.from({ length: 12 }, (_, index) => ({
      id: `row-${index + 1}`,
      name: `User ${index + 1}`,
      email: `user${index + 1}@example.com`,
      role: index % 2 === 0 ? 'admin' : 'user',
      plan: index % 2 === 0 ? 'Premium' : 'Free',
      joined: `2026-03-0${(index % 9) + 1}`,
      isCurrentUser: false,
    }));

    renderWithProviders(
      <DataTable
        tableId="test-users-pagination"
        rows={paginationRows}
        updateUserRoleAction={async () => Promise.resolve()}
      />
    );

    expect(screen.getByText('Showing 1-10 of 12 users')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Showing 11-12 of 12 users')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: 'View profile' })[0]);
    expect(
      await screen.findByRole('heading', { name: 'User profile details' })
    ).toBeInTheDocument();
    expect(screen.getByText('Subscription status')).toBeInTheDocument();
    expect(screen.getByText('Account created')).toBeInTheDocument();
  });

  it('requires confirmation before role assignment', async () => {
    const user = userEvent.setup();

    const roleActionRows: AdminUserTableRow[] = [
      {
        id: 'role-row-1',
        name: 'Admin User',
        email: 'admin@example.com',
        role: 'admin',
        plan: 'Premium',
        joined: '2026-01-10',
        isCurrentUser: false,
      },
      {
        id: 'role-row-2',
        name: 'Regular User',
        email: 'user@example.com',
        role: 'user',
        plan: 'Free',
        joined: '2026-02-20',
        isCurrentUser: false,
      },
    ];

    renderWithProviders(
      <DataTable
        tableId="test-users-confirm-role"
        rows={roleActionRows}
        updateUserRoleAction={async () => Promise.resolve()}
      />
    );

    await user.click(screen.getAllByRole('button', { name: 'Demote to user' })[0]);
    expect(await screen.findByRole('heading', { name: 'Confirm demotion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm demotion' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getAllByRole('button', { name: 'Promote to admin' })[0]);
    expect(await screen.findByRole('heading', { name: 'Confirm promotion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm promotion' })).toBeInTheDocument();
  });

  it('shows empty state when there are no rows', () => {
    renderWithProviders(
      <DataTable tableId="test-users-empty" rows={[]} emptyLabel="No users found." />
    );

    expect(screen.getAllByText('No users found.').length).toBeGreaterThan(0);
  });
});
