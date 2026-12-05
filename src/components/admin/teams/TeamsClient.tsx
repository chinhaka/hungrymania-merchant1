'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

interface BranchOption {
  id: number | string;
  name: string;
}

interface SlotSummary {
  role_id: number;
  role_label: string;
  slot_key: 'admin' | 'manager' | 'staff' | string;
  current: number;
  limit: number;
  available: number;
}

interface TeamMemberItem {
  id: number;
  role_id: number;
  role_label: string;
  slot_key: string;
  restaurant_id: number | null;
  branch_id: number | null;
  name: string;
  email: string;
  phone?: string;
  email_verified_at?: string | null;
  customer_rating_avg?: number | null;
  customer_rating_count?: number;
  customer_last_rated_at?: string | null;
  is_active: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

const BRANCH_ROLES = [
  { role_id: 50, label: 'Branch Admin', limit: 1 },
  { role_id: 51, label: 'Branch Manager', limit: 3 },
  { role_id: 52, label: 'Branch Staff', limit: 3 },
];

const CHAIN_ROLES = [
  { role_id: 25, label: 'Chain Admin', limit: 1 },
  { role_id: 26, label: 'Chain Manager', limit: 3 },
  { role_id: 27, label: 'Chain Staff', limit: 3 },
];

export default function TeamsClient() {
  const [actorRoleId, setActorRoleId] = useState<number>(50);
  const [scope, setScope] = useState<'branch' | 'chain'>('branch');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<BranchOption[]>([]);

  const [slots, setSlots] = useState<SlotSummary[]>([]);
  const [members, setMembers] = useState<TeamMemberItem[]>([]);

  // Create / Edit modal state
  const [accountModalOpen, setAccountModalOpen] = useState<boolean>(false);
  const [editingMemberId, setEditingMemberId] = useState<number | null>(null);
  const [roleId, setRoleId] = useState<number>(50);
  const [name, setName] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [accountModalError, setAccountModalError] = useState<string | null>(null);

  // Change password modal state
  const [passwordModalMember, setPasswordModalMember] =
    useState<TeamMemberItem | null>(null);
  const [currentUserPassword, setCurrentUserPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmNewPassword, setConfirmNewPassword] = useState<string>('');
  const [passwordModalError, setPasswordModalError] = useState<string | null>(
    null
  );

  // Remove confirmation modal state
  const [deleteMemberTarget, setDeleteMemberTarget] =
    useState<TeamMemberItem | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving team account...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isChainActor = [25, 26, 27].includes(actorRoleId);
  const roleOptions = scope === 'chain' ? CHAIN_ROLES : BRANCH_ROLES;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedUser = getStoredUser();
    let merchant: StoredMerchantSession = {};
    try {
      const raw = localStorage.getItem('hungrymenia_merchant_session');
      if (raw) merchant = JSON.parse(raw);
    } catch {
      merchant = {};
    }

    const rId = Number(merchant.role_id ?? storedUser?.role_id ?? 50);
    const bId = merchant.branch_id ?? storedUser?.branch_id ?? null;
    setActorRoleId(rId);

    if ([25, 26, 27].includes(rId)) {
      setScope('chain');
      setRoleId(25);
    } else {
      setScope('branch');
      setRoleId(50);
      if (bId != null) {
        setSelectedBranchId(String(bId));
      }
    }
  }, []);

  useEffect(() => {
    const allowedIds = roleOptions.map((r) => r.role_id);
    if (!allowedIds.includes(roleId)) {
      setRoleId(allowedIds[0]);
    }
  }, [scope, roleOptions, roleId]);

  const fetchTeams = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const params = new URLSearchParams();
    params.set('scope', scope);
    if (scope === 'branch' && selectedBranchId) {
      params.set('branch_id', selectedBranchId);
    }

    try {
      const res = await fetch(`${API_URL}/teams?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load team accounts.');
      }

      if (Array.isArray(data.branches)) {
        setBranches(data.branches);
      }
      if (scope === 'branch' && !selectedBranchId && data.branch_id != null) {
        setSelectedBranchId(String(data.branch_id));
      }
      setSlots(Array.isArray(data.slots) ? data.slots : []);
      setMembers(Array.isArray(data.members) ? data.members : []);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Unable to fetch team accounts.'
      );
    } finally {
      setLoading(false);
    }
  }, [scope, selectedBranchId]);

  useEffect(() => {
    void fetchTeams();
  }, [fetchTeams]);

  function closeAccountModal() {
    setAccountModalOpen(false);
    setEditingMemberId(null);
    setAccountModalError(null);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setIsActive(true);
  }

  function openCreateModal(presetRoleId?: number) {
    const defaultRole = presetRoleId ?? (scope === 'chain' ? 25 : 50);
    setEditingMemberId(null);
    setRoleId(defaultRole);
    setName('');
    setEmail('');
    setPhone('');
    setPassword('');
    setIsActive(true);
    setAccountModalError(null);
    setError(null);
    setNotice(null);
    setAccountModalOpen(true);
  }

  function openEditModal(member: TeamMemberItem) {
    setEditingMemberId(member.id);
    setRoleId(member.role_id);
    setName(member.name);
    setEmail(member.email);
    setPhone(member.phone || '');
    setPassword('');
    setIsActive(Boolean(member.is_active));
    setAccountModalError(null);
    setError(null);
    setNotice(null);
    setAccountModalOpen(true);
  }

  function openPasswordModal(member: TeamMemberItem) {
    setPasswordModalMember(member);
    setCurrentUserPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordModalError(null);
  }

  function closePasswordModal() {
    setPasswordModalMember(null);
    setCurrentUserPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordModalError(null);
  }

  async function handleChangePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!passwordModalMember) return;

    if (!currentUserPassword.trim()) {
      setPasswordModalError('Enter your current logged-in password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordModalError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordModalError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    setSubmitLabel('Updating password...');
    setPasswordModalError(null);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(
        `${API_URL}/teams/${passwordModalMember.id}/password`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            current_password: currentUserPassword,
            password: newPassword,
            password_confirmation: confirmNewPassword,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update password.');
      }

      setNotice(data.message || 'Password updated successfully.');
      closePasswordModal();
    } catch (err: unknown) {
      setPasswordModalError(
        err instanceof Error ? err.message : 'Password update failed.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleMemberActive(member: TeamMemberItem) {
    setSubmitting(true);
    setSubmitLabel(
      member.is_active ? 'Disabling account...' : 'Enabling account...'
    );
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/teams/${member.id}/toggle-active`, {
        method: 'PATCH',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update account status.');
      }

      setNotice(data.message || 'Account status updated.');
      await fetchTeams();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAccountModalSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitLabel(
      editingMemberId ? 'Updating team account...' : 'Creating team account...'
    );
    setAccountModalError(null);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const payload: Record<string, unknown> = {
      scope,
      branch_id:
        scope === 'branch' && selectedBranchId ? Number(selectedBranchId) : null,
      role_id: Number(roleId),
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim() || null,
      is_active: isActive,
    };
    if (!editingMemberId && password.trim()) {
      payload.password = password;
    }

    try {
      const url = editingMemberId
        ? `${API_URL}/teams/${editingMemberId}`
        : `${API_URL}/teams`;
      const method = editingMemberId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save team account.');
      }

      setNotice(data.message || 'Team account saved.');
      closeAccountModal();
      await fetchTeams();
    } catch (err: unknown) {
      setAccountModalError(
        err instanceof Error ? err.message : 'Save failed.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmRemoveMember() {
    if (!deleteMemberTarget) return;
    const member = deleteMemberTarget;
    setDeleteMemberTarget(null);
    setSubmitting(true);
    setSubmitLabel('Removing team account...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/teams/${member.id}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to remove account.');
      }

      setNotice(data.message || 'Team account removed.');
      await fetchTeams();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const totalUsed = members.length;

  return (
    <div className="space-y-6 text-xs">
      {/* Header & Scope / Branch Controls */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Team Accounts (Max 7 per {scope === 'chain' ? 'Chain' : 'Branch'})
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              {scope === 'chain' ? 'Chain Team Accounts' : 'Branch Team Accounts'}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Includes 1 Admin, up to 3 Managers, and up to 3 Staff accounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isChainActor && (
              <div className="inline-flex rounded-xl border border-slate-300 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setScope('chain');
                    closeAccountModal();
                  }}
                  className={`px-3 py-1 rounded-lg font-extrabold cursor-pointer ${
                    scope === 'chain'
                      ? 'bg-[#0F7626] text-white'
                      : 'text-slate-700'
                  }`}
                >
                  Chain Team
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setScope('branch');
                    closeAccountModal();
                  }}
                  className={`px-3 py-1 rounded-lg font-extrabold cursor-pointer ${
                    scope === 'branch'
                      ? 'bg-[#0F7626] text-white'
                      : 'text-slate-700'
                  }`}
                >
                  Branch Team
                </button>
              </div>
            )}

            {scope === 'branch' && isChainActor && branches.length > 0 && (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
              >
                {branches.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    Branch: {b.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              disabled={totalUsed >= 7}
              onClick={() => openCreateModal()}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] disabled:opacity-40 text-white font-extrabold cursor-pointer"
            >
              + Create Account
            </button>
          </div>
        </div>

        {/* Slot Quota Cards: 1 Admin, 3 Managers, 3 Staff */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {slots.map((s) => (
            <div
              key={s.role_id}
              className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
            >
              <div>
                <span className="font-extrabold text-slate-900 block">
                  {s.role_label}
                </span>
                <span className="text-[11px] text-slate-500">
                  {s.available} slot(s) available
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-1 rounded-full font-extrabold text-[11px] ${
                    s.current >= s.limit
                      ? 'bg-amber-100 text-amber-900'
                      : 'bg-green-100 text-[#0F7626]'
                  }`}
                >
                  {s.current} / {s.limit}
                </span>
                {s.available > 0 && (
                  <button
                    type="button"
                    onClick={() => openCreateModal(s.role_id)}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:border-[#0F7626] font-extrabold text-slate-800 cursor-pointer"
                  >
                    + Add
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {notice && (
        <div className="bg-green-50 border border-green-200 text-[#0F7626] px-4 py-3 rounded-2xl text-xs font-bold">
          {notice}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Team Accounts List */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-slate-900">
            Team Accounts ({members.length} / 7)
          </h3>
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
          </div>
        ) : members.length === 0 ? (
          <p className="text-slate-500 py-6 text-center">
            No team accounts created yet for this {scope}.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2.5 px-3">Name &amp; Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Phone</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3">
                      <div className="font-extrabold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.email}</div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2.5 py-1 rounded-full bg-green-50 text-[#0F7626] border border-[#0F7626]/20 font-extrabold text-[10px]">
                        {m.role_label}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-700">
                      {m.phone || '—'}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          m.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {m.is_active ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleMemberActive(m)}
                          className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                            m.is_active
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                              : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                          }`}
                        >
                          {m.is_active ? 'Disable' : 'Enable'}
                        </button>

                        <button
                          type="button"
                          onClick={() => openPasswordModal(m)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800 cursor-pointer"
                        >
                          Change Password
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(m)}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-bold text-slate-800 cursor-pointer"
                        >
                          Update
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteMemberTarget(m)}
                          className="px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Update Account Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F7626]">
                  {scope === 'chain' ? 'Chain Team' : 'Branch Team'}
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                  {editingMemberId ? 'Update Team Account' : 'Create New Account'}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeAccountModal}
                className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 font-extrabold text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {accountModalError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                {accountModalError}
              </div>
            )}

            <form
              onSubmit={(e) => void handleAccountModalSubmit(e)}
              className="space-y-3.5"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Role *
                </label>
                <select
                  value={roleId}
                  onChange={(e) => setRoleId(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-900"
                >
                  {roleOptions.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {r.label} (Max {r.limit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Account holder name"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Phone
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 71 234 5678"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              {!editingMemberId && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                  />
                </div>
              )}

              <div>
                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span>Account Enabled</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeAccountModal}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  {editingMemberId ? 'Update Account' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passwordModalMember && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F7626]">
                  Security
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                  Change Password — {passwordModalMember.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closePasswordModal}
                className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 font-extrabold text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {passwordModalError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
                {passwordModalError}
              </div>
            )}

            <form
              onSubmit={(e) => void handleChangePasswordSubmit(e)}
              className="space-y-3"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Your Current Password *
                </label>
                <input
                  type="password"
                  required
                  value={currentUserPassword}
                  onChange={(e) => setCurrentUserPassword(e.target.value)}
                  placeholder="Enter your logged-in password"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closePasswordModal}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Account Confirmation Modal */}
      {deleteMemberTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4 text-xs">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-600">
                Confirm Removal
              </span>
              <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                Remove Team Account
              </h3>
              <p className="text-slate-600 mt-2">
                Remove <strong>{deleteMemberTarget.name}</strong> (
                {deleteMemberTarget.role_label})? This frees up the role slot.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteMemberTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRemoveMember()}
                className="px-5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}