import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { DashboardSidebar } from './DashboardSidebar';

function CurrentPath() {
  const location = useLocation();
  return <output>{location.pathname}</output>;
}

describe('dashboard navigation', () => {
  it('navigates to the selected admin section', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/dashboard/admin']}><DashboardSidebar title="Admin" subtitle="Dashboard" navItems={[{ to: '/dashboard/admin/catalog', label: 'System Catalog', icon: () => <span /> }]} /><CurrentPath /></MemoryRouter>);
    await user.click(screen.getByRole('link', { name: 'System Catalog' }));
    expect(screen.getByText('/dashboard/admin/catalog')).toBeTruthy();
  });
});
