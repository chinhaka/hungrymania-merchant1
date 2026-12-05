'use client';

import React, { useState, useEffect } from 'react';
import { AUTH_TOKEN_KEY } from '@/lib/auth';
import type {
  BranchUserAccount,
  PreviewBranchRecord,
} from '@/components/admin/BranchPreviewModal';
import ConfirmDialog, {
  SubmittingBlurOverlay,
  type ConfirmDialogConfig,
} from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

export default function BranchAccountsModal({
  open,
  onClose,
  branch,
  onAccountsUpdated,
}: {
  open: boolean;
  onClose: () => void;
  branch: PreviewBranchRecord | null;
  onAccountsUpdated: (
    branchId: number | string,
    admin: BranchUserAccount | null,
    managers: BranchUserAccount[]
  ) => void;
}) {
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPasswordConfirm, setAdminPasswordConfirm] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [editingManagerId, setEditingManagerId] = useState<number | string | null>(null);
  const [managerName, setManagerName] = useState('');
  const [managerEmail, setManagerEmail] = useState('');
  const [managerPassword, setManagerPassword] = useState('');
  const [managerPasswordConfirm, setManagerPasswordConfirm] = useState('');
  const [savingManager, setSavingManager] = useState(false);

  const [deletingManagerId, setDeletingManagerId] = useState<number | string | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!branch) return;
    setAdminName(branch.branch_admin?.name || '');
    setAdminEmail(branch.branch_admin?.email || '');
    setAdminPassword('');
    setAdminPasswordConfirm('');
    resetManagerForm();
    setConfirmConfig(null);
    setError(null);
    setNotice(null);
  }, [branch, open]);

  if (!open || !branch) return null;

  const managers = branch.branch_managers || [];
  const canAddMoreManagers = managers.length < 3;
  const isSubmittingAny =
    savingAdmin || savingManager || deletingManagerId !== null;
  const overlayLabel = savingAdmin
    ? 'Updating branch admin account...'
    : savingManager
      ? editingManagerId
        ? 'Updating branch manager account...'
        : 'Creating branch manager account...'
      : deletingManagerId !== null
        ? 'Removing branch manager account...'
        : 'Syncing with backend...';

  function resetManagerForm() {
    setEditingManagerId(null);
    setManagerName('');
    setManagerEmail('');
    setManagerPassword('');
    setManagerPasswordConfirm('');
  }

  function startEditManager(mgr: BranchUserAccount) {
    setEditingManagerId(mgr.id);
    setManagerName(mgr.name);
    setManagerEmail(mgr.email);
    setManagerPassword('');
    setManagerPasswordConfirm('');
    setError(null);
    setNotice(null);
  }

  async function executeSaveAdmin() {
    if (!branch) return;
    setConfirmConfig(null);
    setSavingAdmin(true);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    try {
      const res = await fetch(`${API_URL}/branches/${branch.id}/admin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: adminName,
          email: adminEmail,
          ...(adminPassword
            ? {
                password: adminPassword,
                password_confirmation: adminPasswordConfirm,
              }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update branch admin.');
      }

      setAdminPassword('');
      setAdminPasswordConfirm('');
      setNotice('Branch admin account saved.');
      onAccountsUpdated(
        branch.id,
        data.branch_admin ?? null,
        data.branch_managers ?? managers
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingAdmin(false);
    }
  }

  function handleSaveAdminSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch) return;
    if (adminPassword && adminPassword !== adminPasswordConfirm) {
      setError('Branch admin passwords do not match.');
      return;
    }

    if (branch.branch_admin) {
      setConfirmConfig({
        title: 'Confirm Branch Admin Update',
        description:
          'Are you sure you want to update the Branch Admin account credentials for this branch?',
        detailText: `${adminName} (${adminEmail})${adminPassword ? ' • Password will be changed' : ''}`,
        confirmLabel: 'Confirm & Update',
        cancelLabel: 'Cancel',
        variant: 'primary',
        onConfirm: executeSaveAdmin,
      });
    } else {
      void executeSaveAdmin();
    }
  }

  async function executeSaveManager() {
    if (!branch) return;
    setConfirmConfig(null);
    setSavingManager(true);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    try {
      const url = editingManagerId
        ? `${API_URL}/branches/${branch.id}/managers/${editingManagerId}`
        : `${API_URL}/branches/${branch.id}/managers`;
      const method = editingManagerId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name: managerName,
          email: managerEmail,
          ...(managerPassword
            ? {
                password: managerPassword,
                password_confirmation: managerPasswordConfirm,
              }
            : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save branch manager.');
      }

      resetManagerForm();
      setNotice(
        editingManagerId
          ? 'Branch manager updated.'
          : 'Branch manager added.'
      );
      onAccountsUpdated(
        branch.id,
        data.branch_admin ?? branch.branch_admin ?? null,
        data.branch_managers ?? []
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingManager(false);
    }
  }

  function handleSaveManagerSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!branch) return;

    if (!editingManagerId && !canAddMoreManagers) {
      setError('Maximum 3 branch managers allowed per branch.');
      return;
    }

    if (managerPassword !== managerPasswordConfirm) {
      setError('Branch manager passwords do not match.');
      return;
    }

    if (editingManagerId) {
      setConfirmConfig({
        title: 'Confirm Manager Account Update',
        description:
          'Are you sure you want to update this Branch Manager account?',
        detailText: `${managerName} (${managerEmail})${managerPassword ? ' • Password will be changed' : ''}`,
        confirmLabel: 'Confirm & Update',
        cancelLabel: 'Cancel',
        variant: 'primary',
        onConfirm: executeSaveManager,
      });
    } else {
      void executeSaveManager();
    }
  }

  async function executeDeleteManager(managerId: number | string) {
    if (!branch) return;
    setConfirmConfig(null);
    setDeletingManagerId(managerId);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    try {
      const res = await fetch(
        `${API_URL}/branches/${branch.id}/managers/${managerId}`,
        {
          method: 'DELETE',
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to remove branch manager.');
      }

      if (editingManagerId === managerId) {
        resetManagerForm();
      }
      setNotice('Branch manager removed.');
      onAccountsUpdated(
        branch.id,
        data.branch_admin ?? branch.branch_admin ?? null,
        data.branch_managers ?? []
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeletingManagerId(null);
    }
  }

  function requestDeleteManager(mgr: BranchUserAccount) {
    setConfirmConfig({
      title: 'Remove Branch Manager?',
      description:
        'This will permanently delete this Branch Manager account and revoke their branch portal access.',
      detailText: `${mgr.name} (${mgr.email})`,
      confirmLabel: 'Yes, Delete Account',
      cancelLabel: 'Keep Account',
      variant: 'danger',
      onConfirm: () => executeDeleteManager(mgr.id),
    });
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 overflow-y-auto"
        onClick={() => {
          if (!isSubmittingAny) onClose();
        }}
      >
        <div
          className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-green-200">
                Branch Access Control
              </span>
              <h3 className="text-sm font-extrabold">
                {branch.name} — Admin &amp; Managers
              </h3>
            </div>
            <button
              type="button"
              disabled={isSubmittingAny}
              onClick={onClose}
              className="text-white/80 hover:text-white text-sm font-bold disabled:opacity-40 cursor-pointer"
            >
              ✕
            </button>
          </div>

          <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto text-xs">
            {notice && (
              <div className="bg-green-50 border border-green-200 text-[#0F7626] px-4 py-2.5 rounded-xl font-bold">
                {notice}
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2.5 rounded-xl font-semibold">
                {error}
              </div>
            )}

            {/* Section 1: Single Branch Admin (Role 50) */}
            <form
              onSubmit={handleSaveAdminSubmit}
              className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900">
                    1. Branch Admin Account (1 per Branch)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Primary branch administrator (Role 50). Leave password blank to keep current password.
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-green-100 text-[#0F7626]">
                  Role #50
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Admin Name
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Admin Email
                  </label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    {branch.branch_admin ? 'New Password (Optional)' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required={!branch.branch_admin}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder={branch.branch_admin ? '••••••••' : 'Min 6 characters'}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required={!branch.branch_admin || adminPassword.length > 0}
                    value={adminPasswordConfirm}
                    onChange={(e) => setAdminPasswordConfirm(e.target.value)}
                    placeholder={branch.branch_admin ? '••••••••' : 'Re-enter password'}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmittingAny}
                  className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {savingAdmin
                    ? 'Saving Admin...'
                    : branch.branch_admin
                      ? 'Confirm & Update Admin'
                      : 'Save Branch Admin'}
                </button>
              </div>
            </form>

            {/* Section 2: Branch Managers (Up to 3, Role 51) */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-slate-900">
                    2. Branch Manager Accounts ({managers.length}/3)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Up to 3 managers per branch (Role 51). Staff accounts are created by branch logins later.
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-[#B45309]">
                  Role #51
                </span>
              </div>

              {managers.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {managers.map((mgr, idx) => (
                    <div
                      key={mgr.id}
                      className="p-3 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-extrabold text-slate-900">
                          Manager #{idx + 1}: {mgr.name}
                        </p>
                        <p className="text-[11px] text-slate-500">{mgr.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSubmittingAny}
                          onClick={() => startEditManager(mgr)}
                          className="px-3 py-1 rounded-lg border border-slate-300 bg-white hover:border-[#0F7626] hover:text-[#0F7626] font-bold text-[11px] disabled:opacity-40 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={isSubmittingAny}
                          onClick={() => requestDeleteManager(mgr)}
                          className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-[11px] disabled:opacity-40 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(canAddMoreManagers || editingManagerId !== null) && (
                <form
                  onSubmit={handleSaveManagerSubmit}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-800">
                      {editingManagerId
                        ? 'Edit Branch Manager'
                        : `Add Branch Manager (${managers.length + 1} of 3)`}
                    </span>
                    {editingManagerId && (
                      <button
                        type="button"
                        disabled={isSubmittingAny}
                        onClick={resetManagerForm}
                        className="text-[11px] font-bold text-slate-500 hover:text-slate-800 disabled:opacity-40 cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Manager Name
                      </label>
                      <input
                        type="text"
                        required
                        value={managerName}
                        onChange={(e) => setManagerName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Manager Email
                      </label>
                      <input
                        type="email"
                        required
                        value={managerEmail}
                        onChange={(e) => setManagerEmail(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        {editingManagerId ? 'New Password (Optional)' : 'Password'}
                      </label>
                      <input
                        type="password"
                        required={!editingManagerId}
                        value={managerPassword}
                        onChange={(e) => setManagerPassword(e.target.value)}
                        placeholder={editingManagerId ? '••••••••' : 'Min 6 characters'}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        required={!editingManagerId || managerPassword.length > 0}
                        value={managerPasswordConfirm}
                        onChange={(e) => setManagerPasswordConfirm(e.target.value)}
                        placeholder={editingManagerId ? '••••••••' : 'Re-enter password'}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmittingAny}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold disabled:opacity-50 cursor-pointer"
                    >
                      {savingManager
                        ? 'Saving...'
                        : editingManagerId
                          ? 'Confirm & Update Manager'
                          : '+ Add Manager'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        config={confirmConfig}
        onClose={() => setConfirmConfig(null)}
        busy={isSubmittingAny}
      />

      <SubmittingBlurOverlay active={isSubmittingAny} label={overlayLabel} />
    </>
  );
}