import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookmarkCheck, Plus, Trash2, Search } from 'lucide-react';
import { savedSearchService } from '../../services/savedSearchService';
import { useNotification } from '../../context/NotificationContext';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';

export function BuyerSavedSearchesPage() {
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [searches, setSearches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [form, setForm] = useState({
    name: '',
    queryText: '',
    listingType: 'all',
    city: '',
    maxPrice: '',
    minBedrooms: '',
    alertFrequency: 'daily',
  });

  const loadSearches = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await savedSearchService.list();
      setSearches(res.data?.savedSearches || []);
    } catch (err) {
      setError(err.message || 'Unable to load saved searches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSearches();
  }, [loadSearches]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await savedSearchService.create({
        name: form.name.trim(),
        queryText: form.queryText.trim(),
        alertFrequency: form.alertFrequency,
        filters: {
          listingType: form.listingType,
          city: form.city.trim(),
          maxPrice: form.maxPrice ? Number(form.maxPrice) : undefined,
          minBedrooms: form.minBedrooms ? Number(form.minBedrooms) : undefined,
        },
      });
      setSearches((prev) => [res.data.savedSearch, ...prev]);
      setModalOpen(false);
      setForm({
        name: '',
        queryText: '',
        listingType: 'all',
        city: '',
        maxPrice: '',
        minBedrooms: '',
        alertFrequency: 'daily',
      });
      notify({ type: 'success', title: 'Saved search created' });
    } catch (err) {
      notify({ type: 'error', title: 'Create failed', message: err.message });
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await savedSearchService.remove(id);
      setSearches((prev) => prev.filter((item) => item._id !== id));
      notify({ type: 'info', title: 'Saved search deleted' });
    } catch (err) {
      notify({ type: 'error', title: 'Delete failed', message: err.message });
    }
  };

  const handleRunSearch = (item) => {
    const params = new URLSearchParams();
    if (item.queryText) params.set('search', item.queryText);
    if (item.filters?.listingType && item.filters.listingType !== 'all') {
      params.set('listingType', item.filters.listingType);
    }
    if (item.filters?.city) params.set('city', item.filters.city);
    if (item.filters?.minPrice) params.set('minPrice', String(item.filters.minPrice));
    if (item.filters?.maxPrice) params.set('maxPrice', String(item.filters.maxPrice));
    if (item.filters?.minBedrooms) params.set('bedrooms', String(item.filters.minBedrooms));
    if (item.filters?.minBathrooms) params.set('bathrooms', String(item.filters.minBathrooms));
    if (item.filters?.minArea) params.set('minArea', String(item.filters.minArea));
    if (item.filters?.maxArea) params.set('maxArea', String(item.filters.maxArea));
    navigate(`/properties?${params.toString()}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Saved Searches</h1>
          <p className="mt-1 text-sm text-slate-500">
            Re-run custom filters anytime and configure alert frequencies.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" />
          <span>New Saved Search</span>
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadSearches} />}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : searches.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {searches.map((item) => (
            <div
              key={item._id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-bold text-slate-900">{item.name}</h2>
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-brand-700">
                    {item.alertFrequency}
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {[
                    item.filters?.listingType && item.filters.listingType !== 'all'
                      ? `For ${item.filters.listingType}`
                      : 'Sale & Rent',
                    item.filters?.city || null,
                    item.filters?.minBedrooms ? `${item.filters.minBedrooms}+ beds` : null,
                    item.filters?.maxPrice ? `Max $${item.filters.maxPrice.toLocaleString()}` : null,
                    item.queryText ? `"${item.queryText}"` : null,
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5">
                <button
                  type="button"
                  onClick={() => handleRunSearch(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Run Search</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item._id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={BookmarkCheck}
          title="No saved searches yet"
          description="Save your favourite search filters from Browse Properties or create one here."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Create Saved Search
            </button>
          }
        />
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create Saved Search">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Search Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Downtown 2-Bed Apartments"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Listing Type</label>
              <select
                value={form.listingType}
                onChange={(e) => setForm((p) => ({ ...p, listingType: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="all">All</option>
                <option value="sale">For Sale</option>
                <option value="rent">For Rent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">City</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="New York"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Min Beds</label>
              <input
                type="number"
                min="0"
                value={form.minBedrooms}
                onChange={(e) => setForm((p) => ({ ...p, minBedrooms: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Max Price</label>
              <input
                type="number"
                min="0"
                value={form.maxPrice}
                onChange={(e) => setForm((p) => ({ ...p, maxPrice: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Alerts</label>
              <select
                value={form.alertFrequency}
                onChange={(e) => setForm((p) => ({ ...p, alertFrequency: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="instant">Instant</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="none">None</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {creating ? 'Saving...' : 'Save Search'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
