'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { AuthUser, setAuthSession } from '@/lib/auth';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const MERCHANT_SESSION_KEY = 'hungrymenia_merchant_session';

interface MerchantUserPayload {
  id: number | string;
  name: string;
  email: string;
  role_id: number;
  role_name?: string | null;
  scope?: 'chain' | 'branch' | string;
  restaurant_id?: number | string | null;
  branch_id?: number | string | null;
  restaurant_name?: string | null;
  branch_name?: string | null;
  city?: string | null;
}

interface MerchantLoginPayload {
  token?: string;
  access_token?: string;
  scope?: 'chain' | 'branch' | string;
  role_name?: string | null;
  restaurant_id?: number | string | null;
  branch_id?: number | string | null;
  restaurant_name?: string | null;
  branch_name?: string | null;
  city?: string | null;
  user?: MerchantUserPayload | null;
}

interface MerchantLoginResponse extends MerchantLoginPayload {
  status?: boolean;
  message?: string;
  data?: MerchantLoginPayload;
}

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: AuthUser | null) => void;
}

export default function LoginModal({
  isOpen,
  onClose,
  onSuccess,
}: LoginModalProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data: MerchantLoginResponse = await res.json();
      if (!res.ok || !data.status) {
        throw new Error(data.message || 'Invalid email or password.');
      }

      const token: string | undefined =
        data.token || data.access_token || data.data?.token;
      const rawUser = data.user ?? data.data?.user ?? null;

      if (!token) {
        throw new Error('Authentication token missing from server response.');
      }

      const numericRoleId = Number(rawUser?.role_id ?? 0);
      const resolvedScope =
        data.scope ||
        data.data?.scope ||
        rawUser?.scope ||
        (numericRoleId > 0 && numericRoleId < 50 ? 'chain' : 'branch');

      const resolvedRestaurantName =
        data.restaurant_name ||
        data.data?.restaurant_name ||
        rawUser?.restaurant_name ||
        data.branch_name ||
        data.data?.branch_name ||
        rawUser?.branch_name ||
        null;

      const resolvedBranchName =
        data.branch_name ||
        data.data?.branch_name ||
        rawUser?.branch_name ||
        null;

      const resolvedCity =
        data.city ||
        data.data?.city ||
        rawUser?.city ||
        null;

      const resolvedRoleName =
        data.role_name ||
        data.data?.role_name ||
        rawUser?.role_name ||
        null;

      const authUser: AuthUser | null = rawUser
        ? ({
            ...rawUser,
            role_id: numericRoleId || rawUser.role_id,
            restaurant_id:
              data.restaurant_id ??
              data.data?.restaurant_id ??
              rawUser.restaurant_id ??
              null,
            branch_id:
              data.branch_id ??
              data.data?.branch_id ??
              rawUser.branch_id ??
              null,
          } as AuthUser)
        : null;

      setAuthSession(token, authUser);

      if (typeof window !== 'undefined') {
        localStorage.setItem(
          MERCHANT_SESSION_KEY,
          JSON.stringify({
            scope: resolvedScope,
            role_id: numericRoleId || null,
            role_name: resolvedRoleName,
            restaurant_id:
              data.restaurant_id ??
              data.data?.restaurant_id ??
              rawUser?.restaurant_id ??
              null,
            branch_id:
              data.branch_id ??
              data.data?.branch_id ??
              rawUser?.branch_id ??
              null,
            restaurant_name: resolvedRestaurantName,
            branch_name: resolvedBranchName,
            city: resolvedCity,
            user: rawUser
              ? {
                  ...rawUser,
                  role_name: resolvedRoleName,
                  restaurant_name: resolvedRestaurantName,
                  branch_name: resolvedBranchName,
                  city: resolvedCity,
                }
              : null,
            logged_in_at: new Date().toISOString(),
          })
        );
      }

      setPassword('');
      onClose();

      if (onSuccess) {
        onSuccess(authUser);
      } else {
        router.push('/admin');
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-2xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#0F7626] to-[#1B873D] px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h2 id="login-modal-title" className="text-lg font-extrabold">
              Sign In to HungryMania
            </h2>
            <p className="text-[11px] text-green-100 mt-0.5">
              Access your chain or branch workspace
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-sm font-bold flex items-center justify-center transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-extrabold text-slate-800 mb-1">
              Email Address
            </label>
            <input
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="manager@restaurant.com"
              className="w-full px-4 py-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#1B873D] focus:border-[#1B873D] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-800 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#1B873D] focus:border-[#1B873D] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold transition shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Login to Dashboard'}
          </button>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>New restaurant?</span>
            <Link
              href="/register/restaurant"
              onClick={onClose}
              className="font-extrabold text-[#0F7626] hover:underline"
            >
              Register Here &rarr;
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}