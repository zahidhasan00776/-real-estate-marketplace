import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Edit3, Eye, PlusCircle, Trash2 } from 'lucide-react';
import { listingService } from '../../services/listingService';
import { useNotification } from '../../context/NotificationContext';
import { formatPrice } from '../../components/property/PropertyCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';

export function OwnerManageListingsPage() {
  const { notify } = useNotification();
  const [listings, setListings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await listingService.getMyListings({
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(typeFilter ? { listingType: typeFilter } : {}),
      });
      setListings(res.data?.listings || []);
    } catch (err) {
      setError(err.message || 'Unable to load your listings.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const handleToggleActive = async (item) => {
    try {
      const res = await listingService.update(item._id, {
        isActive: !item.isActive,
        changeSummary: !item.isActive ? 'Reactivated listing' : 'Paused listing visibility',
      });
      setListings((prev) => prev.map((l) => (l._id === item._id ? res.data.listing : l)));
      notify({
        type: 'info',
        title: !item.isActive ? 'Listing activated' : 'Listing paused',
      });
    } catch (err) {
      notify({ type: 'error', title: 'Update failed', message: err.message });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await listingService.remove(deleteTarget._id);
      setListings((prev) => prev.filter((item) => item._id !== deleteTarget._id));
      setDeleteTarget(null);
      notify({ type: 'info', title: 'Listing deleted' });
    } catch (err) {
      notify({ type: 'error', title: 'Delete failed', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Manage My Listings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track approval status, pause/activate visibility, or edit sale &amp; rental listings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="">Sale &amp; Rent</option>
            <option value="sale">For Sale</option>
            <option value="rent">For Rent</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="rented">Rented</option>
            <option value="sold">Sold</option>
            <option value="expired">Expired</option>
          </select>

          <Link
            to="/dashboard/owner/listings/new"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Add Property</span>
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadListings} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : listings.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Property</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Price (BDT)</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Visibility</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500">
                      {item.location?.area ? `${item.location.area}, ` : ''}
                      {item.location?.city}
                    </div>
                  </td>
                  <td className="px-6 py-4 capitalize text-slate-600">{item.listingType}</td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {formatPrice(item.price)}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(item)}
                      className="text-xs font-semibold text-brand-600 hover:underline"
                    >
                      {item.isActive ? 'Active (Pause)' : 'Paused (Activate)'}
                    </button>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        to={`/properties/${item._id}`}
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                        title="View listing"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                      <Link
                        to={`/dashboard/owner/listings/${item._id}/edit`}
                        className="rounded-lg border border-slate-200 p-2 text-brand-600 hover:bg-brand-50"
                        title="Edit listing"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                        title="Delete listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={Building2}
          title="No listings match this filter"
          description="Publish your first property or clear the filter to view all your listings."
          action={
            <Link
              to="/dashboard/owner/listings/new"
              className="rounded-xl bg-brand-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Add Property
            </Link>
          }
        />
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete Property Listing"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDeleteTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to permanently delete{' '}
          <strong className="text-slate-900">{deleteTarget?.title}</strong>?
        </p>
      </Modal>
    </div>
  );
}
