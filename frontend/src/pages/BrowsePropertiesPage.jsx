import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookmarkPlus, Columns, LayoutGrid, Map as MapIcon, Building2 } from 'lucide-react';
import { listingService } from '../services/listingService';
import { favouriteService } from '../services/favouriteService';
import { savedSearchService } from '../services/savedSearchService';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { SearchForm } from '../components/property/SearchForm';
import { PropertyCard, formatPrice } from '../components/property/PropertyCard';
import { MapPreview } from '../components/map/MapPreview';
import { PropertyCardSkeleton } from '../components/common/LoadingSkeleton';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { Modal } from '../components/common/Modal';

export function BrowsePropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState({ page: 1, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('split');
  const [favouriteIds, setFavouriteIds] = useState(new Set());
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [searchName, setSearchName] = useState('');
  const [savingSearch, setSavingSearch] = useState(false);
  const [naturalQuery, setNaturalQuery] = useState('');
  const [aiCriteria, setAiCriteria] = useState(null);
  const [aiError, setAiError] = useState('');
  const [parsingAi, setParsingAi] = useState(false);
  const [appliedAiCriteria, setAppliedAiCriteria] = useState(null);
  const [matchNotes, setMatchNotes] = useState({});
  const [semanticLoading, setSemanticLoading] = useState(false);
  const [semanticMeta, setSemanticMeta] = useState(null);

  const parseNaturalQuery = async (event) => {
    event.preventDefault();
    setParsingAi(true);
    setAiError('');
    try {
      const result = await listingService.parseNaturalSearch(naturalQuery);
      setAiCriteria(result.data?.criteria || {});
    } catch (err) {
      setAiError(err.message || 'AI search is unavailable. Use the standard filters below.');
    } finally {
      setParsingAi(false);
    }
  };

  const applyAiCriteria = () => {
    if (!aiCriteria) return;
    setAppliedAiCriteria(aiCriteria);
    setSemanticLoading(true);
    setError('');
    listingService.semanticSearch(naturalQuery, {
      listing_type: aiCriteria.listing_type?.toLowerCase() || null,
      max_price: aiCriteria.max_price ?? null,
      property_type: aiCriteria.property_type?.toLowerCase() || null,
      bedrooms: aiCriteria.bedrooms ?? null,
      location: aiCriteria.location || null,
      features: aiCriteria.features || [],
    }).then((response) => {
      const results = response.data?.results || [];
      setListings(results.map((result) => ({ ...result.listing, aiMatchScore: result.match_score, aiMatchExplanation: result.explanation })));
      setMeta({ page: 1, total: results.length, totalPages: 1 });
      setSemanticMeta({ fallback: response.data?.fallback, version: response.data?.ranking_version, weights: response.data?.weights });
    }).catch((err) => setError(err.message || 'Semantic search is unavailable. Use standard filters below.'))
      .finally(() => setSemanticLoading(false));
    setAiCriteria(null);
  };

  const explainMatch = async (listing) => {
    try {
      const result = await listingService.explainMatch(appliedAiCriteria, listing._id);
      setMatchNotes((previous) => ({ ...previous, [listing._id]: result.data?.explanation || '' }));
    } catch {
      setMatchNotes((previous) => ({ ...previous, [listing._id]: 'A match explanation is currently unavailable.' }));
    }
  };

  const queryFilters = useMemo(
    () => ({
      search: searchParams.get('search') || '',
      listingType: searchParams.get('listingType') || '',
      category: searchParams.get('category') || '',
      city: searchParams.get('city') || '',
      bedrooms: searchParams.get('bedrooms') || '',
      bathrooms: searchParams.get('bathrooms') || '',
      minPrice: searchParams.get('minPrice') || '',
      maxPrice: searchParams.get('maxPrice') || '',
      minArea: searchParams.get('minArea') || '',
      maxArea: searchParams.get('maxArea') || '',
      amenities: searchParams.get('amenities') || '',
      featured: searchParams.get('featured') || '',
      sort: searchParams.get('sort') || 'newest',
      page: Number(searchParams.get('page')) || 1,
    }),
    [searchParams]
  );

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const cleanParams = {};
      Object.entries(queryFilters).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) cleanParams[k] = v;
      });
      const res = await listingService.browse(cleanParams);
      setListings(res.data?.listings || []);
      setMeta(res.meta || { page: 1, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Unable to load properties.');
    } finally {
      setLoading(false);
    }
  }, [queryFilters]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    if (!isAuthenticated) {
      setFavouriteIds(new Set());
      return;
    }
    favouriteService
      .list()
      .then((res) => {
        setFavouriteIds(new Set((res.data?.favourites || []).map((f) => f.listing?._id)));
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleApplyFilters = (values) => {
    setSemanticMeta(null);
    setAppliedAiCriteria(null);
    const next = new URLSearchParams();
    Object.entries(values).forEach(([k, v]) => {
      if (v) next.set(k, v);
    });
    if (queryFilters.sort) next.set('sort', queryFilters.sort);
    next.set('page', '1');
    setSearchParams(next);
  };

  const handleSortChange = (sort) => {
    const next = new URLSearchParams(searchParams);
    next.set('sort', sort);
    next.set('page', '1');
    setSearchParams(next);
  };

  const handlePageChange = (newPage) => {
    const next = new URLSearchParams(searchParams);
    next.set('page', String(newPage));
    setSearchParams(next);
  };

  const handleToggleFavourite = async (listingId, currentlyFav) => {
    if (!isAuthenticated) {
      notify({ type: 'info', title: 'Sign in required', message: 'Please sign in to save listings.' });
      navigate('/login');
      return;
    }
    try {
      if (currentlyFav) {
        await favouriteService.remove(listingId);
        setFavouriteIds((prev) => {
          const next = new Set(prev);
          next.delete(listingId);
          return next;
        });
      } else {
        await favouriteService.add(listingId);
        setFavouriteIds((prev) => new Set(prev).add(listingId));
        notify({ type: 'success', title: 'Saved', message: 'Added to your favourites.' });
      }
    } catch (err) {
      notify({ type: 'error', title: 'Error', message: err.message });
    }
  };

  const handleSaveSearch = async (e) => {
    e.preventDefault();
    if (!searchName.trim()) return;
    setSavingSearch(true);
    try {
      await savedSearchService.create({
        name: searchName.trim(),
        queryText: queryFilters.search,
        filters: {
          listingType: queryFilters.listingType || 'all',
          propertyCategorySlug: queryFilters.category,
          city: queryFilters.city,
          minPrice: queryFilters.minPrice ? Number(queryFilters.minPrice) : undefined,
          maxPrice: queryFilters.maxPrice ? Number(queryFilters.maxPrice) : undefined,
          minBedrooms: queryFilters.bedrooms ? Number(queryFilters.bedrooms) : undefined,
          minBathrooms: queryFilters.bathrooms ? Number(queryFilters.bathrooms) : undefined,
          minArea: queryFilters.minArea ? Number(queryFilters.minArea) : undefined,
          maxArea: queryFilters.maxArea ? Number(queryFilters.maxArea) : undefined,
        },
      });
      setSaveModalOpen(false);
      setSearchName('');
      notify({ type: 'success', title: 'Search saved', message: 'View it anytime in your dashboard.' });
    } catch (err) {
      notify({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSavingSearch(false);
    }
  };

  const mapMarkers = useMemo(
    () =>
      listings
        .filter((item) => item.location?.geo?.coordinates?.length === 2)
        .map((item) => ({
          id: item._id,
          lng: item.location.geo.coordinates[0],
          lat: item.location.geo.coordinates[1],
          title: item.title,
          subtitle: `${formatPrice(item.price)} • ${item.details?.bedrooms ?? 0}bd / ${
            item.details?.bathrooms ?? 0
          }ba • ${item.location.city}`,
        })),
    [listings]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Browse Properties
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {loading
              ? 'Searching approved properties...'
              : `${meta.total} approved properties available`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                notify({ type: 'info', title: 'Sign in required', message: 'Sign in to save searches.' });
                navigate('/login');
                return;
              }
              setSaveModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <BookmarkPlus className="h-4 w-4 text-brand-600" />
            <span>Save Search</span>
          </button>

          <select
            value={queryFilters.sort}
            onChange={(e) => handleSortChange(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="popular">Most Viewed</option>
          </select>

          <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'split' ? 'bg-brand-900 text-white' : 'text-slate-600'
              }`}
            >
              <Columns className="h-3.5 w-3.5" />
              Split
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'grid' ? 'bg-brand-900 text-white' : 'text-slate-600'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                viewMode === 'map' ? 'bg-brand-900 text-white' : 'text-slate-600'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Map
            </button>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <section className="mb-4 rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
          <form onSubmit={parseNaturalQuery} className="flex flex-col gap-2 sm:flex-row">
            <input value={naturalQuery} onChange={(e) => setNaturalQuery(e.target.value)} placeholder="Describe the home you want, e.g. 3-bedroom apartment in Dhanmondi under 40,000 BDT with parking" className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm" />
            <button disabled={parsingAi || naturalQuery.trim().length < 3} className="rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{parsingAi ? 'Understanding…' : 'Understand search'}</button>
          </form>
          {aiError && <p role="status" className="mt-2 text-sm text-amber-800">{aiError} Conventional filters remain available below.</p>}
          {aiCriteria && <div className="mt-3 grid gap-2 rounded-xl bg-white p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs text-slate-600">Location<input className="mt-1 block w-full rounded-lg border p-2 text-sm" value={aiCriteria.location || ''} onChange={(e) => setAiCriteria({ ...aiCriteria, location: e.target.value || null })} /></label>
            <label className="text-xs text-slate-600">Property type<input className="mt-1 block w-full rounded-lg border p-2 text-sm" value={aiCriteria.property_type || ''} onChange={(e) => setAiCriteria({ ...aiCriteria, property_type: e.target.value || null })} /></label>
            <label className="text-xs text-slate-600">Listing type<select className="mt-1 block w-full rounded-lg border p-2 text-sm" value={aiCriteria.listing_type || ''} onChange={(e) => setAiCriteria({ ...aiCriteria, listing_type: e.target.value || null })}><option value="">Any</option><option value="Rent">Rent</option><option value="Sale">Sale</option></select></label>
            <label className="text-xs text-slate-600">Bedrooms<input type="number" min="0" className="mt-1 block w-full rounded-lg border p-2 text-sm" value={aiCriteria.bedrooms ?? ''} onChange={(e) => setAiCriteria({ ...aiCriteria, bedrooms: e.target.value ? Number(e.target.value) : null })} /></label>
            <label className="text-xs text-slate-600">Maximum price<input type="number" min="0" className="mt-1 block w-full rounded-lg border p-2 text-sm" value={aiCriteria.max_price ?? ''} onChange={(e) => setAiCriteria({ ...aiCriteria, max_price: e.target.value ? Number(e.target.value) : null })} /></label>
            <label className="text-xs text-slate-600 sm:col-span-2">Features (comma separated)<input className="mt-1 block w-full rounded-lg border p-2 text-sm" value={(aiCriteria.features || []).join(', ')} onChange={(e) => setAiCriteria({ ...aiCriteria, features: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })} /></label>
            <div className="flex items-end gap-2"><button type="button" onClick={applyAiCriteria} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white">Review and search</button><button type="button" onClick={() => setAiCriteria(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button></div>
          </div>}
        </section>
        <SearchForm variant="bar" initialValues={queryFilters} onSearch={handleApplyFilters} />
      </div>

      {semanticMeta && <p className="mt-3 text-xs text-slate-500">{semanticMeta.fallback ? 'Conventional search fallback' : `Semantic match score · ${semanticMeta.version || 'hybrid-v1'} · weights provisional`}. Scores are ranking aids, not probabilities.</p>}
      {error && (
        <div className="mt-6">
          <ErrorBanner message={error} onRetry={fetchListings} />
        </div>
      )}

      {viewMode === 'map' && !loading && (
        <div className="mt-6">
          <MapPreview markers={mapMarkers} className="h-[540px] w-full" />
        </div>
      )}

      {viewMode !== 'map' && (
        <div
          className={`mt-8 grid gap-6 ${
            viewMode === 'split' ? 'lg:grid-cols-12' : ''
          }`}
        >
          <div
            className={
              viewMode === 'split'
                ? 'grid gap-6 md:grid-cols-2 lg:col-span-7'
                : 'grid gap-6 md:grid-cols-2 lg:grid-cols-3'
            }
          >
            {loading || semanticLoading ? (
              Array.from({ length: 6 }).map((_, idx) => <PropertyCardSkeleton key={idx} />)
            ) : listings.length > 0 ? (
              listings.map((listing) => (
                <PropertyCard
                  key={listing._id}
                  listing={listing}
                  isFavourited={favouriteIds.has(listing._id)}
                  onToggleFavourite={handleToggleFavourite}
                  onExplainMatch={appliedAiCriteria ? () => explainMatch(listing) : null}
                  matchScore={listing.aiMatchScore}
                  matchExplanation={listing.aiMatchExplanation || matchNotes[listing._id]}
                />
              ))
            ) : (
              <div className="md:col-span-2 lg:col-span-3">
                <EmptyState
                  icon={Building2}
                  title="No approved properties match your filters"
                  description="Try clearing a filter or adjusting your BDT price, area, and location criteria."
                  action={
                    <button
                      type="button"
                      onClick={() => setSearchParams({})}
                      className="rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
                    >
                      Reset All Filters
                    </button>
                  }
                />
              </div>
            )}
          </div>

          {viewMode === 'split' && (
            <div className="lg:col-span-5">
              <div className="sticky top-24">
                <MapPreview markers={mapMarkers} className="h-[580px] w-full" />
              </div>
            </div>
          )}
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="mt-10 flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={meta.page <= 1}
            onClick={() => handlePageChange(meta.page - 1)}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="px-3 text-sm font-medium text-slate-600">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            type="button"
            disabled={meta.page >= meta.totalPages}
            onClick={() => handlePageChange(meta.page + 1)}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <Modal
        isOpen={saveModalOpen}
        onClose={() => setSaveModalOpen(false)}
        title="Save This Search"
      >
        <form onSubmit={handleSaveSearch} className="space-y-4">
          <p className="text-sm text-slate-600">
            Give this search a name so you can re-run these filters from your Buyer Dashboard.
          </p>
          <input
            type="text"
            required
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
            placeholder="e.g., 3+ Bed Apartments in Banani"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaveModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSearch}
              className="rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingSearch ? 'Saving...' : 'Save Search'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
