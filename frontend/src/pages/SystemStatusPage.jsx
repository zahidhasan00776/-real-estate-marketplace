import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Server, Database, Cpu, Image as ImageIcon } from 'lucide-react';
import { systemService } from '../services/systemService';
import { StatusBadge } from '../components/common/StatusBadge';

export function SystemStatusPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [systemData, setSystemData] = useState(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await systemService.getSystemHealth();
      setSystemData(response.data);
    } catch (err) {
      setError(err.message || 'Failed to reach Express backend');
      setSystemData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const services = systemData?.services;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">System Connectivity</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live verification of Frontend &rarr; Express Backend &rarr; MongoDB Atlas &amp; FastAPI
            AI Service.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchStatus}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Checking...' : 'Re-check Services'}</span>
        </button>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <strong>Backend Connection Error:</strong> {error}
        </div>
      )}

      {services && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Server className="h-5 w-5 text-brand-600" />
                <h2 className="font-semibold text-slate-900">Express Backend</h2>
              </div>
              <StatusBadge status={services.backend.status} />
            </div>
            <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>Environment</dt>
                <dd className="font-medium text-slate-900">{services.backend.environment}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Port</dt>
                <dd className="font-medium text-slate-900">{services.backend.port}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Uptime</dt>
                <dd className="font-medium text-slate-900">{services.backend.uptimeSeconds}s</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Database className="h-5 w-5 text-brand-600" />
                <h2 className="font-semibold text-slate-900">MongoDB Atlas</h2>
              </div>
              <StatusBadge status={services.database.state} />
            </div>
            <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>Configured</dt>
                <dd className="font-medium text-slate-900">
                  {services.database.configured ? 'Yes' : 'Pending .env'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5 text-brand-600" />
                <h2 className="font-semibold text-slate-900">Python AI Service</h2>
              </div>
              <StatusBadge status={services.aiService.status} />
            </div>
            <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>Endpoint</dt>
                <dd className="font-medium text-slate-900">Private service via Express</dd>
              </div>
              <div className="flex justify-between">
                <dt>Latency</dt>
                <dd className="font-medium text-slate-900">{services.aiService.latencyMs} ms</dd>
              </div>
              <div className="flex justify-between">
                <dt>LLM / Embeddings</dt>
                <dd className="font-medium text-slate-900">
                  {services.aiService.details?.capabilities
                    ? `${services.aiService.details.capabilities.llm_model} + MiniLM`
                    : 'Unavailable'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ImageIcon className="h-5 w-5 text-brand-600" />
                <h2 className="font-semibold text-slate-900">Cloudinary Storage</h2>
              </div>
              <StatusBadge
                status={services.cloudinary.configured ? 'connected' : 'unconfigured'}
                label={services.cloudinary.configured ? 'Configured' : 'Pending .env'}
              />
            </div>
            <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
              <div className="flex justify-between">
                <dt>Cloud Name</dt>
                <dd className="font-medium text-slate-900">
                  {services.cloudinary.cloudName || 'Not set'}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
