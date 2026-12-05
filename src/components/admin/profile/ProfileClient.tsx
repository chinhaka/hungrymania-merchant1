'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

interface ProfileUserData {
  id: number | string;
  role_id?: number;
  restaurant_id?: number | string | null;
  restaurant_name?: string | null;
  branch_id?: number | string | null;
  branch_name?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  email_verified_at?: string | null;
  customer_rating_avg?: number | null;
  customer_rating_count?: number;
  customer_last_rated_at?: string | null;
  is_active?: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

function formatRoleTitle(roleId?: number): string {
  switch (Number(roleId ?? 0)) {
    case 25:
      return 'Chain Admin';
    case 26:
      return 'Chain Manager';
    case 27:
      return 'Chain Staff';
    case 50:
      return 'Branch Admin';
    case 51:
      return 'Branch Manager';
    case 52:
      return 'Branch Staff';
    default:
      return 'Merchant Account';
  }
}

export default function ProfileClient() {
  const [profile, setProfile] = useState<ProfileUserData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Change password form
  const [oldPassword, setOldPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
    const storedUser =
      typeof window !== 'undefined' ? getStoredUser() : null;

    let merchantSession: StoredMerchantSession = {};
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('hungrymenia_merchant_session');
        if (raw) merchantSession = JSON.parse(raw);
      } catch {
        merchantSession = {};
      }
    }

    const fallbackUser: ProfileUserData | null =
      merchantSession.user || storedUser
        ? {
            id: merchantSession.user?.id ?? storedUser?.id ?? '',
            role_id:
              merchantSession.role_id ??
              merchantSession.user?.role_id ??
              storedUser?.role_id,
            restaurant_id:
              merchantSession.restaurant_id ??
              merchantSession.user?.restaurant_id ??
              storedUser?.restaurant_id ??
              null,
            restaurant_name:
              merchantSession.user?.restaurant_name ??
              storedUser?.restaurant_name ??
              null,
            branch_id:
              merchantSession.branch_id ??
              merchantSession.user?.branch_id ??
              storedUser?.branch_id ??
              null,
            branch_name:
              merchantSession.user?.branch_name ??
              storedUser?.branch_name ??
              null,
            name:
              merchantSession.user?.name || storedUser?.name || 'Merchant User',
            email: merchantSession.user?.email || storedUser?.email || '',
            phone: (storedUser as { phone?: string } | null)?.phone || '',
            is_active: true,
          }
        : null;

    try {
      const res = await fetch(`${API_URL}/profile`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false || !data.user) {
        if (fallbackUser) {
          setProfile(fallbackUser);
          return;
        }
        throw new Error(data.message || 'Unable to load profile.');
      }

      setProfile(data.user as ProfileUserData);
    } catch (err: unknown) {
      if (fallbackUser) {
        setProfile(fallbackUser);
      } else {
        setError(
          err instanceof Error ? err.message : 'Failed to fetch user profile.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!oldPassword.trim()) {
      setPasswordError('Please enter your old password.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/profile/password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          current_password: oldPassword,
          password: newPassword,
          password_confirmation: confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update password.');
      }

      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(data.message || 'Password updated successfully.');
    } catch (err: unknown) {
      setPasswordError(
        err instanceof Error ? err.message : 'Unable to change password.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 text-xs">
      {/* Logged-in User Information */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Account Profile
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              Logged-In User Information
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              View your account details, workspace assignment, and verification status.
            </p>
          </div>

          {profile && (
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold uppercase ${
                profile.is_active !== false
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {profile.is_active !== false ? 'Active' : 'Inactive'}
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 font-semibold">
            {error}
          </div>
        ) : profile ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Full Name
              </span>
              <span className="text-sm font-extrabold text-slate-900 mt-1 block">
                {profile.name}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Email Address
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block break-all">
                {profile.email || '—'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Phone Number
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.phone || '—'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Account Role
              </span>
              <span className="text-sm font-extrabold text-[#0F7626] mt-1 block">
                {formatRoleTitle(profile.role_id)}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Workspace
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.branch_name || profile.restaurant_name || 'Merchant Portal'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Email Verification
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.email_verified_at ? 'Verified' : 'Not Verified'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Customer Rating
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.customer_rating_avg != null
                  ? `★ ${Number(profile.customer_rating_avg).toFixed(2)} (${profile.customer_rating_count ?? 0})`
                  : 'No ratings yet'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Member Since
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.created_at || '—'}
              </span>
            </div>

            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Last Updated
              </span>
              <span className="text-sm font-bold text-slate-900 mt-1 block">
                {profile.updated_at || '—'}
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Change Password Section (Old Password + New Password + Confirm Password) */}
      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4 max-w-2xl"
      >
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
            Security
          </span>
          <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
            Change Password
          </h3>
          <p className="text-xs text-slate-600 mt-1">
            Enter your old password to set a new password for your account.
          </p>
        </div>

        {passwordSuccess && (
          <div className="bg-green-50 border border-green-200 text-[#0F7626] px-4 py-3 rounded-2xl text-xs font-bold">
            {passwordSuccess}
          </div>
        )}
        {passwordError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-semibold">
            {passwordError}
          </div>
        )}

        <div className="space-y-3.5">
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Old Password *
            </label>
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Enter your current/old password"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
          >
            Update Password
          </button>
        </div>
      </form>

      <SubmittingBlurOverlay active={submitting} label="Updating password..." />
    </div>
  );
}