import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, PlusCircle, MessageSquare, CheckCircle2, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { listingService } from '../../services/listingService';
import { inquiryService } from '../../services/inquiryService';
import { StatCardSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';

export function OwnerOverviewPage() {
  const { user } = useAuth();
  const [listings, setListings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, inqRes] = await Promise.all([
        listingService.getMyListings(),
        inquiryService.listReceived(),
      ]);
      setListings(listRes.data?.listings || []);
      setInquiries(inqRes.data?.inquiries || []);
    } catch (err) {
      setError(err.message || 'Unable to load owner dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const approvedCount = listings.filter((l) => l.status === 'approved').length;
  const pendingCount = listings.filter((l) => l.status === 'pending').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Owner Workspace &mdash; {user?.name}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your property portfolio and respond to incoming buyer inquiries.
          </p>
        </div>

        <Link
          to="/dashboard/owner/listings/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <PlusCircle className="h-4 w-4" />
          <span>Add New Property</span>
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Total Listings</span>
                <Building2 className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{listings.length}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Approved</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{approvedCount}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Pending Review</span>
                <Clock className="h-5 w-5 text-amber-500" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{pendingCount}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Inquiries Received</span>
                <MessageSquare className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{inquiries.length}</p>
            </div>
          </>
        )}
      </div>

      {!loading && listings.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Listings</h2>
            <Link
              to="/dashboard/owner/listings"
              className="text-sm font-semibold text-brand-600 hover:text-brand-700"
            >
              Manage all &rarr;
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-100">
            {listings.slice(0, 5).map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.location?.city}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={item.status} />
                  <Link
                    to={`/dashboard/owner/listings/${item._id}/edit`}
                    className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
