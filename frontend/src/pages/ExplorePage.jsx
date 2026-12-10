import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, RotateCw } from 'lucide-react';
import { listingService } from '../services/listingService';
import { MapPreview } from '../components/map/MapPreview';
import { ErrorBanner } from '../components/common/ErrorBanner';

const formatPrice = (price = {}) => {
  const amount = Number(price.amount);
  if (!Number.isFinite(amount)) return 'Price unavailable';
  const currency = price.currency || 'BDT';
  try {
    return new Intl.NumberFormat('en-BD', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 }).format(amount)}`;
  }
};

export function ExplorePage() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await listingService.browse({ limit: 50, sort: 'newest' });
      setListings(response.data?.listings || []);
    } catch (err) {
      setError(err.message || 'Property locations could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadListings(); }, [loadListings]);

  const markers = useMemo(() => listings.flatMap((listing) => {
    const coordinates = listing.location?.geo?.coordinates;
    if (!Array.isArray(coordinates) || coordinates.length !== 2
      || coordinates.some((coordinate) => typeof coordinate !== 'number' || !Number.isFinite(coordinate))) return [];
    const [lng, lat] = coordinates.map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    return [{
      id: listing._id,
      lat,
      lng,
      title: listing.title,
      subtitle: `${formatPrice(listing.price)} · ${listing.location?.area || listing.location?.city || ''}`,
    }];
  }), [listings]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <MapPin className="h-6 w-6 text-brand-600" />
            <span>Explore Properties on the Map</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Approved property listings with saved map coordinates appear here.
          </p>
        </div>
        <button type="button" onClick={loadListings} disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60">
          <RotateCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {error && <div className="mt-5"><ErrorBanner message={error} onRetry={loadListings} /></div>}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
        {loading ? (
          <div className="flex h-[480px] items-center justify-center text-sm text-slate-500" role="status">Loading property locations…</div>
        ) : markers.length ? (
          <MapPreview markers={markers} className="h-[480px] w-full" />
        ) : (
          <div className="flex h-[360px] flex-col items-center justify-center rounded-xl bg-slate-50 px-6 text-center">
            <MapPin className="h-8 w-8 text-slate-400" />
            <h2 className="mt-3 font-semibold text-slate-800">No mapped listings yet</h2>
            <p className="mt-1 max-w-md text-sm text-slate-600">Approved properties will appear after an owner saves valid coordinates on the listing form.</p>
            <Link to="/properties" className="mt-4 text-sm font-semibold text-brand-700 hover:underline">Browse all properties</Link>
          </div>
        )}
      </div>
    </div>
  );
}
