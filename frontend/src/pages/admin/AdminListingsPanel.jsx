import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Eye, Flag, XCircle, Trash2 } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useNotification } from '../../context/NotificationContext';
import { formatPrice } from '../../components/property/PropertyCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { TableSkeleton } from '../../components/common/LoadingSkeleton';
import { EmptyState } from '../../components/common/EmptyState';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { Modal } from '../../components/common/Modal';

export function AdminListingsPanel({
  title,
  subtitle,
  fixedFilter = {},
  emptyIcon: EmptyIcon,
  emptyTitle,
  emptyDescription,
}) {
  const { notify } = useNotification();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ totalPages: 1, total: 0 });

  const [moderationTarget, setModerationTarget] = useState(null);
  const [moderationAction, setModerationAction] = useState('approved');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.listListings({
        ...fixedFilter,
        ...(search.trim() ? { search: search.trim() } : {}),
        page, limit: 20,
      });
      setListings(res.data?.listings || []);
      setMeta(res.meta || { totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load listings.');
    } finally {
      setLoading(false);
    }
  }, [fixedFilter, search, page]);

  useEffect(() => {
    loadListings();
  }, [loadListings]);

  const openModerationModal = (listing, action) => {
    setModerationTarget(listing);
    setModerationAction(action);
    setReason(
      action === 'approved'
        ? 'Listing meets marketplace quality and verification standards.'
        : action === 'removed'
        ? 'Listing violates marketplace rules and has been removed from public view.'
        : action === 'rejected'
        ? 'Listing requires corrections before publication.'
        : 'Flagged for compliance review.'
    );
  };

  const handleSubmitModeration = async (e) => {
    e.preventDefault();
    if (!moderationTarget) return;
    setSubmitting(true);
    try {
      await adminService.moderateListing(moderationTarget._id, {
        action: moderationAction,
        reason: reason.trim(),
      });
      notify({
        type: 'success',
        title: `Listing ${moderationAction}`,
        message: 'Moderation record logged in MongoDB.',
      });
      setModerationTarget(null);
      await loadListings();
    } catch (err) {
      notify({ type: 'error', title: 'Moderation failed', message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>

        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Filter by title or city..."
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm sm:w-64"
        />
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
                <th className="px-6 py-3.5">Owner</th>
                <th className="px-6 py-3.5">Price</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Moderation</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map((item) => (
                <tr key={item._id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <div className="font-bold text-slate-900">{item.title}</div>
                    <div className="text-xs text-slate-500">{item.location?.city}</div>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800">{item.owner?.name}</div>
                    <div>{item.owner?.email}</div>
                  </td>
                  <td className="px-6 py-4 font-semibold text-slate-900">
                    {formatPrice(item.price)}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={item.moderationStatus} />
                    {item.aiModelVersion && <div className="mt-1 text-[10px] text-slate-500">{item.aiModelVersion} · {item.aiRankingVersion} · {item.aiDataSource}</div>}
                    {item.aiReviewFlags?.length > 0 && <ul className="mt-1 max-w-64 list-disc pl-4 text-xs text-amber-800">{item.aiReviewFlags.map((flag, index) => <li key={`${flag.type}-${index}`}>{flag.type} ({flag.score ?? 'n/a'}): {flag.reason} {flag.dataSource === 'synthetic_development' ? 'Synthetic-data signal; treat as experimental.' : ''}</li>)}</ul>}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        to={`/properties/${item._id}`}
                        title="Inspect listing"
                        className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
                      >
                        <Eye className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => openModerationModal(item, 'approved')}
                        title="Approve & Publish"
                        className="rounded-lg border border-emerald-200 p-2 text-emerald-700 hover:bg-emerald-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openModerationModal(item, 'flagged')}
                        title="Flag Listing"
                        className="rounded-lg border border-amber-200 p-2 text-amber-700 hover:bg-amber-50"
                      >
                        <Flag className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openModerationModal(item, 'rejected')}
                        title="Reject Listing"
                        className="rounded-lg border border-rose-200 p-2 text-rose-700 hover:bg-rose-50"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openModerationModal(item, 'removed')}
                        title="Remove from public view"
                        className="rounded-lg border border-slate-300 p-2 text-slate-600 hover:bg-slate-100"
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
        <EmptyState icon={EmptyIcon} title={emptyTitle} description={emptyDescription} />
      )}

      {!loading && <div className="flex items-center justify-between text-sm text-slate-600"><span>{meta.total || 0} listings · page {page} of {meta.totalPages || 1}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">Previous</button><button type="button" disabled={page >= (meta.totalPages || 1)} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">Next</button></div></div>}

      <Modal
        isOpen={Boolean(moderationTarget)}
        onClose={() => setModerationTarget(null)}
        title={`Moderation: ${moderationAction.toUpperCase()}`}
      >
        <form onSubmit={handleSubmitModeration} className="space-y-4">
          <p className="text-sm text-slate-600">
            Target listing: <strong className="text-slate-900">{moderationTarget?.title}</strong>
          </p>
          <div>
            <label htmlFor="moderation-reason" className="block text-xs font-semibold text-slate-700">
              Moderation Reason (Recorded in Audit Log)
            </label>
            <textarea
              id="moderation-reason"
              required
              minLength={3}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModerationTarget(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-brand-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Confirm Action'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
