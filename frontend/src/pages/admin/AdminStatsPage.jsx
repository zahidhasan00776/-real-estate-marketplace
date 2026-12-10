import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Activity, MapPin } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { systemService } from '../../services/systemService';
import { StatCardSkeleton } from '../../components/common/LoadingSkeleton';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { StatusBadge } from '../../components/common/StatusBadge';

export function AdminStatsPage() {
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statsRes, healthRes, recRes] = await Promise.all([
        adminService.getStats(),
        systemService.getSystemHealth(),
        adminService.getModerationRecords(),
      ]);
      setStats(statsRes.data);
      setHealth(healthRes.data);
      setRecords(recRes.data?.records || []);
    } catch (err) {
      setError(err.message || 'Unable to load system statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">System Statistics</h1>
        <p className="mt-1 text-sm text-slate-500">
          Live MongoDB aggregations, service health telemetry, and recent moderation audits.
        </p>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <StatCardSkeleton key={idx} />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BarChart3 className="h-4 w-4 text-brand-600" />
                <span>Listings by Status</span>
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                {Object.entries(stats?.listings?.byStatus || {}).map(([key, count]) => (
                  <div key={key} className="flex items-center justify-between">
                    <dt className="capitalize text-slate-600">{key.replace(/_/g, ' ')}</dt>
                    <dd className="font-bold text-slate-900">{count}</dd>
                  </div>
                ))}
                {Object.keys(stats?.listings?.byStatus || {}).length === 0 && (
                  <p className="text-xs text-slate-400">No listing metrics yet.</p>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <MapPin className="h-4 w-4 text-brand-600" />
                <span>Top Cities</span>
              </div>
              <dl className="mt-4 space-y-2 text-sm">
                {(stats?.topCities || []).map((row) => (
                  <div key={row.city} className="flex items-center justify-between">
                    <dt className="text-slate-600">{row.city}</dt>
                    <dd className="font-bold text-slate-900">{row.count}</dd>
                  </div>
                ))}
                {(stats?.topCities || []).length === 0 && (
                  <p className="text-xs text-slate-400">No city data yet.</p>
                )}
              </dl>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Activity className="h-4 w-4 text-brand-600" />
                <span>Infrastructure Status</span>
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">Backend</dt>
                  <StatusBadge status={health?.services?.backend?.status || 'unknown'} />
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">MongoDB</dt>
                  <StatusBadge status={health?.services?.database?.state || 'unknown'} />
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-slate-600">AI Service</dt>
                  <StatusBadge status={health?.services?.aiService?.status || 'unknown'} />
                </div>
              </dl>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Recent Moderation Audit Log</h2>
            {records.length > 0 ? (
              <div className="mt-4 divide-y divide-slate-100 text-sm">
                {records.slice(0, 10).map((rec) => (
                  <div
                    key={rec._id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <span className="font-semibold capitalize text-slate-900">{rec.action}</span>
                      <span className="mx-2 text-slate-300">&bull;</span>
                      <span className="text-slate-600">{rec.reason}</span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {rec.moderator?.name || 'Admin'} &bull;{' '}
                      {new Date(rec.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No moderation actions recorded yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
