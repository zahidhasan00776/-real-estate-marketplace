import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PropertyForm } from './PropertyForm';
import { listingService } from '../../services/listingService';

vi.mock('../../services/listingService', () => ({ listingService: {
  getTaxonomies: vi.fn().mockResolvedValue({ data: { items: [] } }),
  uploadImages: vi.fn(), generateDescription: vi.fn(), estimatePrice: vi.fn(),
} }));
vi.mock('../../context/NotificationContext', () => ({ useNotification: () => ({ notify: vi.fn() }) }));
vi.mock('../map/MapPreview', () => ({ MapPreview: () => <div data-testid="map-preview" /> }));

describe('property form validation', () => {
  it('blocks an incomplete property form and submits valid required details', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<PropertyForm onSubmit={onSubmit} submitting={false} submitLabel="Create Listing" />);
    const title = screen.getByPlaceholderText('Spacious 3-Bedroom Apartment in Gulshan 2');
    expect(title.required).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Create Listing' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(title, 'Bright Dhanmondi Apartment');
    await user.type(screen.getByPlaceholderText('Describe the layout, floor view, utilities, security, and nearby landmarks...'), 'A bright apartment with owner provided details and features.');
    await user.type(screen.getByPlaceholderText('e.g., 12500000'), '40000');
    await user.type(screen.getByPlaceholderText('Road 71, House 14, Gulshan 2'), 'House 10, Road 5');
    await user.click(screen.getByRole('button', { name: 'Create Listing' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].title).toBe('Bright Dhanmondi Apartment');
  });
});
