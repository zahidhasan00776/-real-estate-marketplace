import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AdminUsersPage } from '../AdminUsersPage';
import { userService } from '../../services/userService';

vi.mock('../../services/userService', () => ({ userService: { listUsers: vi.fn(), getUser: vi.fn(), updateUserStatus: vi.fn(), updateUserRole: vi.fn() } }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { _id: 'admin-id', role: 'admin' } }) }));
vi.mock('../../context/NotificationContext', () => ({ useNotification: () => ({ notify: vi.fn() }) }));

describe('admin user management error states', () => {
  beforeEach(() => userService.listUsers.mockReset());

  it('shows a recoverable error and retries the user query', async () => {
    userService.listUsers.mockRejectedValueOnce({ message: 'User directory unavailable' }).mockResolvedValueOnce({ data: { users: [] }, meta: { total: 0, totalPages: 1 } });
    render(<AdminUsersPage />);
    expect(await screen.findByText('User directory unavailable')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(userService.listUsers).toHaveBeenCalledTimes(2));
  });
});
