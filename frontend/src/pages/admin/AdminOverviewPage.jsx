import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Building2, CheckSquare, Flag, MessageSquare, BarChart3 } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { StatCardSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorBanner } from '../../components/common/ErrorBanner';

export function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getStats();
      setStats(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const pendingApprovals = stats?.listings?.byStatus?.pending || 0;
  const flaggedCount = stats?.listings?.byModeration?.flagged || 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Administrator Overview</h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor marketplace health, listing approvals, and platform users.
          </p>
        </div>

        <Link
          to="/dashboard/admin/stats"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <BarChart3 className="h-4 w-4" />
          <span>System Statistics</span>
        </Link>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadStats} />}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => <StatCardSkeleton key={idx} />)
        ) : (
          <>
            <Link
              to="/dashboard/admin/users"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Total Users</span>
                <Users className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">
                {stats?.users?.total ?? 0}
              </p>
              <p className="mt-1 text-xs text-brand-600">Manage accounts &rarr;</p>
            </Link>

            <Link
              to="/dashboard/admin/properties"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Total Properties</span>
                <Building2 className="h-5 w-5 text-emerald-600" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">
                {stats?.listings?.total ?? 0}
              </p>
              <p className="mt-1 text-xs text-brand-600">Browse all listings &rarr;</p>
            </Link>

            <Link
              to="/dashboard/admin/approvals"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Pending Approval</span>
                <CheckSquare className="h-5 w-5 text-amber-500" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{pendingApprovals}</p>
              <p className="mt-1 text-xs text-brand-600">Review queue &rarr;</p>
            </Link>

            <Link
              to="/dashboard/admin/flagged"
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-300"
            >
              <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
                <span>Flagged Listings</span>
                <Flag className="h-5 w-5 text-rose-500" />
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{flaggedCount}</p>
              <p className="mt-1 text-xs text-brand-600">Investigate flags &rarr;</p>
            </Link>
          </>
        )}
      </div>

      {!loading && stats && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Users by Role</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {[
                ['Buyers / renters', stats.users?.buyersRenters],
                ['Owners / agents', stats.users?.ownersAgents],
                ['Administrators', stats.users?.byRole?.admin],
              ].map(([role, count]) => (
                <div key={role} className="flex items-center justify-between">
                  <dt className="text-slate-600">{role}</dt>
                  <dd className="font-bold text-slate-900">{count ?? 0}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Listing Status</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {['approved', 'pending', 'rejected', 'flagged'].map((status) => (
                <div key={status} className="flex items-center justify-between">
                  <dt className="capitalize text-slate-600">{status}</dt>
                  <dd className="font-bold text-slate-900">{status === 'flagged' ? stats.listings?.flagged : stats.listings?.[status] ?? 0}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Platform Engagement</h2>
              <MessageSquare className="h-4 w-4 text-brand-600" />
            </div>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Total Inquiries</dt>
                <dd className="font-bold text-slate-900">
                  {stats.engagement?.totalInquiries ?? 0}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Saved Favourites</dt>
                <dd className="font-bold text-slate-900">
                  {stats.engagement?.totalFavourites ?? 0}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Moderation Actions</dt>
                <dd className="font-bold text-slate-900">
                  {stats.engagement?.totalModerationRecords ?? 0}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {!loading && stats && <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Recent Platform Activity</h2>
        {stats.recentActivities?.length ? <ul className="mt-4 divide-y divide-slate-100">{stats.recentActivities.map((activity, index) => <li key={`${activity.type}-${activity.createdAt}-${index}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="text-slate-700">{activity.label}</span><span className="text-xs text-slate-500">{activity.actor} · {new Date(activity.createdAt).toLocaleString()}</span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">No recent activity.</p>}
      </section>}
    </div>
  );
}
