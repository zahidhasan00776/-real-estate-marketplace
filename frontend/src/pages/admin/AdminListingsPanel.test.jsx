import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminListingsPanel } from './AdminListingsPanel';
import { adminService } from '../../services/adminService';

vi.mock('../../services/adminService', () => ({ adminService: { listListings: vi.fn(), moderateListing: vi.fn() } }));
vi.mock('../../context/NotificationContext', () => ({ useNotification: () => ({ notify: vi.fn() }) }));

describe('admin moderation workflow', () => {
  beforeEach(() => {
    adminService.listListings.mockReset().mockResolvedValue({ data: { listings: [{ _id: 'listing-1', title: 'Dhanmondi Apartment', status: 'pending', moderationStatus: 'pending', owner: { name: 'Owner' }, price: { amount: 40000, currency: 'BDT' } }] }, meta: { total: 1, totalPages: 1 } });
    adminService.moderateListing.mockReset().mockResolvedValue({});
  });

  it('requires a reason before confirming approval and refreshes the queue', async () => {
    render(<MemoryRouter><AdminListingsPanel title="Approvals" subtitle="Review" fixedFilter={{ status: 'pending' }} emptyTitle="Empty" emptyDescription="No data" /></MemoryRouter>);
    await screen.findByText('Dhanmondi Apartment');
    fireEvent.click(screen.getByTitle('Approve & Publish'));
    const reason = screen.getByLabelText(/Moderation Reason/i);
    expect(reason.required).toBe(true);
    fireEvent.change(reason, { target: { value: 'Listing information checked' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Action' }));
    await waitFor(() => expect(adminService.moderateListing).toHaveBeenCalledWith('listing-1', expect.objectContaining({ action: 'approved' })));
    await waitFor(() => expect(adminService.listListings).toHaveBeenCalledTimes(2));
  });
});
