import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Archive, RotateCcw } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { useNotification } from '../../context/NotificationContext';

const KINDS = [
  { value: 'property_type', label: 'Property types' },
  { value: 'neighborhood_tag', label: 'Locations / neighborhoods' },
  { value: 'amenity', label: 'Amenities' },
];

export function AdminCatalogPage() {
  const { notify } = useNotification();
  const [kind, setKind] = useState('property_type');
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({ name: '', description: '' });
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await adminService.listTaxonomies(kind);
      setItems(response.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load the catalog.');
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => { loadItems(); }, [loadItems]);

  const addItem = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await adminService.createTaxonomy({ ...draft, kind });
      setDraft({ name: '', description: '' });
      notify({ type: 'success', title: 'Catalog item added' });
      await loadItems();
    } catch (err) {
      notify({ type: 'error', title: 'Could not add catalog item', message: err.message });
    } finally { setSaving(false); }
  };

  const saveItem = async (item) => {
    setSaving(true);
    try {
      await adminService.updateTaxonomy(item._id, edits[item._id] || {});
      notify({ type: 'success', title: 'Catalog item updated' });
      await loadItems();
    } catch (err) {
      notify({ type: 'error', title: 'Could not update catalog item', message: err.message });
    } finally { setSaving(false); }
  };

  const setItemActive = async (item) => {
    setSaving(true);
    try {
      if (item.isActive) await adminService.archiveTaxonomy(item._id);
      else await adminService.updateTaxonomy(item._id, { isActive: true });
      await loadItems();
    } catch (err) {
      notify({ type: 'error', title: 'Could not update catalog status', message: err.message });
    } finally { setSaving(false); }
  };

  return <div className="space-y-6">
    <header><h1 className="text-2xl font-extrabold text-slate-900">System Catalog</h1><p className="mt-1 text-sm text-slate-500">Manage active property types, neighborhood suggestions, and amenities used in listing forms.</p></header>
    <div className="flex flex-wrap gap-2">{KINDS.map((entry) => <button key={entry.value} type="button" onClick={() => setKind(entry.value)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${kind === entry.value ? 'bg-brand-900 text-white' : 'border bg-white text-slate-700'}`}>{entry.label}</button>)}</div>
    {error && <ErrorBanner message={error} onRetry={loadItems} />}
    <form onSubmit={addItem} className="grid gap-3 rounded-2xl border bg-white p-5 shadow-sm sm:grid-cols-[1fr_2fr_auto]">
      <input required minLength={2} maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Name" className="rounded-xl border px-3 py-2.5 text-sm" />
      <input maxLength={300} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Description (optional)" className="rounded-xl border px-3 py-2.5 text-sm" />
      <button disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Plus className="h-4 w-4" />Add</button>
    </form>
    {loading ? <p className="text-sm text-slate-500">Loading catalog…</p> : <div className="overflow-x-auto rounded-2xl border bg-white shadow-sm"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Description</th><th className="px-4 py-3">Slug</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{items.map((item) => <tr key={item._id} className={!item.isActive ? 'opacity-60' : ''}>
      <td className="p-3"><input value={edits[item._id]?.name ?? item.name} onChange={(e) => setEdits({ ...edits, [item._id]: { ...edits[item._id], name: e.target.value } })} className="w-44 rounded-lg border px-2 py-1.5" /></td>
      <td className="p-3"><input value={edits[item._id]?.description ?? item.description} onChange={(e) => setEdits({ ...edits, [item._id]: { ...edits[item._id], description: e.target.value } })} className="w-56 rounded-lg border px-2 py-1.5" /></td>
      <td className="p-3 font-mono text-xs text-slate-500">{item.slug}</td><td className="p-3">{item.isActive ? 'Active' : 'Archived'}</td>
      <td className="p-3"><div className="flex gap-2"><button type="button" onClick={() => saveItem(item)} disabled={saving} title="Save changes" className="rounded-lg border p-2 text-emerald-700"><Check className="h-4 w-4" /></button><button type="button" onClick={() => setItemActive(item)} disabled={saving} title={item.isActive ? 'Archive item' : 'Reactivate item'} className="rounded-lg border p-2 text-slate-600">{item.isActive ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}</button></div></td>
    </tr>)}</tbody></table>{!items.length && <p className="p-6 text-sm text-slate-500">No catalog items in this category yet.</p>}</div>}
  </div>;
}
