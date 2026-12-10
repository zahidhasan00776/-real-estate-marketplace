import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw } from 'lucide-react';
import { userService } from '../services/userService';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { TableSkeleton } from '../components/common/LoadingSkeleton';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { Modal } from '../components/common/Modal';

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { notify } = useNotification();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ totalPages: 1, total: 0 });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await userService.listUsers({
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
        page, limit: 20,
      });
      setUsers(response.data.users || []);
      setMeta(response.meta || { totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleToggleStatus = async (targetUser) => {
    try {
      await userService.updateUserStatus(targetUser._id, !targetUser.isActive);
      notify({
        type: 'success',
        title: `User ${targetUser.isActive ? 'suspended' : 'activated'}`,
      });
      await loadUsers();
    } catch (err) {
      notify({ type: 'error', title: 'Action failed', message: err.message });
    }
  };

  const handleRoleChange = async (targetUser, nextRole) => {
    try {
      await userService.updateUserRole(targetUser._id, nextRole);
      notify({ type: 'success', title: `Role updated to ${nextRole}` });
      await loadUsers();
    } catch (err) {
      notify({ type: 'error', title: 'Role change failed', message: err.message });
    }
  };

  const showUserDetails = async (targetUser) => {
    setLoadingDetails(true);
    try {
      const response = await userService.getUser(targetUser._id);
      setSelectedUser(response.data?.user || null);
    } catch (err) {
      notify({ type: 'error', title: 'Could not load user details', message: err.message });
    } finally {
      setLoadingDetails(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-brand-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">User Management</h1>
            <p className="text-sm text-slate-500">Manage roles and account status in MongoDB</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search name or email..."
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
          />
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All Roles</option>
            <option value="buyer">Buyer / Renter</option>
            <option value="owner">Owner / Agent</option>
            <option value="admin">Admin</option>
          </select>
          <button
            type="button"
            onClick={loadUsers}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadUsers} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3.5">User</th>
                <th className="px-6 py-3.5">Role</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((item) => {
                const isSelf = currentUser?._id === item._id;
                return (
                  <tr key={item._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <button type="button" onClick={() => showUserDetails(item)} className="text-left font-semibold text-brand-800 hover:underline">{item.name}</button>
                      <div className="text-xs text-slate-500">{item.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      {isSelf ? (
                        <span className="font-medium capitalize text-slate-700">{item.role}</span>
                      ) : (
                        <select
                          value={item.role}
                          onChange={(e) => handleRoleChange(item, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium capitalize"
                        >
                          <option value="buyer">Buyer</option>
                          <option value="owner">Owner</option>
                          <option value="admin">Admin</option>
                        </select>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <StatusBadge
                        status={item.isActive ? 'active' : 'suspended'}
                        label={item.isActive ? 'Active' : 'Suspended'}
                      />
                    </td>
                    <td className="px-6 py-4 text-right">
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(item)}
                          className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {item.isActive ? 'Suspend' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {!loading && <div className="flex items-center justify-between text-sm text-slate-600"><span>{meta.total || 0} users · page {page} of {meta.totalPages || 1}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">Previous</button><button type="button" disabled={page >= (meta.totalPages || 1)} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-1.5 disabled:opacity-50">Next</button></div></div>}
      <Modal isOpen={Boolean(selectedUser || loadingDetails)} onClose={() => setSelectedUser(null)} title="User Details">
        {loadingDetails ? <p className="text-sm text-slate-600">Loading account details…</p> : selectedUser && <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{selectedUser.name}</dd></div>
          <div><dt className="text-slate-500">Email</dt><dd className="font-medium">{selectedUser.email}</dd></div>
          <div><dt className="text-slate-500">Role</dt><dd className="font-medium capitalize">{selectedUser.role}</dd></div>
          <div><dt className="text-slate-500">Account status</dt><dd className="font-medium">{selectedUser.isActive ? 'Active' : 'Suspended'}</dd></div>
          <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{selectedUser.phone || 'Not provided'}</dd></div>
          <div><dt className="text-slate-500">Agency</dt><dd className="font-medium">{selectedUser.agency?.companyName || 'Not provided'}</dd></div>
          <div><dt className="text-slate-500">Joined</dt><dd className="font-medium">{new Date(selectedUser.createdAt).toLocaleString()}</dd></div>
          <div><dt className="text-slate-500">Last login</dt><dd className="font-medium">{selectedUser.lastLoginAt ? new Date(selectedUser.lastLoginAt).toLocaleString() : 'No login recorded'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">Bio</dt><dd className="whitespace-pre-wrap font-medium">{selectedUser.bio || 'Not provided'}</dd></div>
        </dl>}
      </Modal>
    </div>
  );
}
