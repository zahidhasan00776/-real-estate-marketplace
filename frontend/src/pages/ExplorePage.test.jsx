import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { listingService } from '../services/listingService';
import { ExplorePage } from './ExplorePage';

vi.mock('../services/listingService', () => ({ listingService: { browse: vi.fn() } }));
vi.mock('../components/map/MapPreview', () => ({
  MapPreview: ({ markers }) => <div data-testid="property-map">{markers.map((marker) => marker.title).join(', ')}</div>,
}));

describe('ExplorePage', () => {
  beforeEach(() => listingService.browse.mockReset());

  it('maps only locations returned by the listings API', async () => {
    listingService.browse.mockResolvedValue({ data: { listings: [{
      _id: 'property-1', title: 'Dhanmondi Apartment',
      price: { amount: 40000, currency: 'BDT' },
      location: { area: 'Dhanmondi', geo: { coordinates: [90.37, 23.74] } },
    }] } });

    render(<MemoryRouter><ExplorePage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByTestId('property-map').textContent).toContain('Dhanmondi Apartment'));
    expect(listingService.browse).toHaveBeenCalledWith({ limit: 50, sort: 'newest' });
  });

  it('shows an honest empty state when there are no mapped listings', async () => {
    listingService.browse.mockResolvedValue({ data: { listings: [] } });
    render(<MemoryRouter><ExplorePage /></MemoryRouter>);
    expect(await screen.findByText('No mapped listings yet')).toBeTruthy();
    expect(screen.queryByTestId('property-map')).toBeNull();
  });
});
