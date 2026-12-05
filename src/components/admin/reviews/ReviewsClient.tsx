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

interface BranchReviewItem {
  id: number | string;
  user_id?: number | string | null;
  review_type: 'verified' | 'community' | string;
  reference_code?: string | null;
  reviewer_name: string;
  rating: number;
  comment?: string | null;
  photos?: string[];
  merchant_reply?: string | null;
  is_visible: boolean | number;
  removal_request_status?: 'none' | 'requested' | 'approved' | 'rejected' | string;
  removal_request_reason?: string | null;
  created_at?: string | null;
}

export default function ReviewsClient() {
  const [roleId, setRoleId] = useState<number>(50);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchName, setBranchName] = useState<string>('Branch');

  const [verifiedScore, setVerifiedScore] = useState<number>(0);
  const [communityScore, setCommunityScore] = useState<number>(0);

  const [reviews, setReviews] = useState<BranchReviewItem[]>([]);
  const [filterType, setFilterType] = useState<'all' | 'verified' | 'community'>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [removalDrafts, setRemovalDrafts] = useState<Record<string, string>>({});
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isChainAdmin = roleId === 25 || roleId === 26;
  const canEdit = roleId !== 27;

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
    setRoleId(rId);
    if (rId !== 25 && rId !== 26 && bId != null) {
      setSelectedBranchId(String(bId));
    }
  }, []);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
    const params = new URLSearchParams();
    if (selectedBranchId) params.set('branch_id', selectedBranchId);

    try {
      const res = await fetch(`${API_URL}/reviews?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load reviews.');
      }

      setBranches(Array.isArray(data.branches) ? data.branches : []);
      if (!selectedBranchId && data.branch_id != null) {
        setSelectedBranchId(String(data.branch_id));
      }
      if (data.branch) {
        setBranchName(data.branch.name || 'Branch');
        setVerifiedScore(Number(data.branch.verified_review_value ?? 0));
        setCommunityScore(Number(data.branch.community_review_value ?? 0));
      }

      const list: BranchReviewItem[] = Array.isArray(data.reviews) ? data.reviews : [];
      setReviews(list);

      const nextReplies: Record<string, string> = {};
      const nextRemovals: Record<string, string> = {};
      for (const r of list) {
        nextReplies[String(r.id)] = r.merchant_reply || '';
        nextRemovals[String(r.id)] = r.removal_request_reason || '';
      }
      setReplyDrafts(nextReplies);
      setRemovalDrafts(nextRemovals);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch reviews.');
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId]);

  useEffect(() => {
    void fetchReviews();
  }, [fetchReviews]);

  async function handleSaveReply(review: BranchReviewItem, overrideVisible?: boolean) {
    const key = String(review.id);
    const replyText = replyDrafts[key] ?? '';
    const nextVisible =
      overrideVisible !== undefined ? overrideVisible : Boolean(review.is_visible);

    setSubmitting(true);
    setSubmitLabel('Saving review update...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reviews/${review.id}/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          merchant_reply: replyText,
          is_visible: nextVisible,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update review.');
      }

      setReviews((prev) =>
        prev.map((r) => (String(r.id) === key ? data.review : r))
      );
      if (data.scores) {
        setVerifiedScore(Number(data.scores.verified_review_value ?? verifiedScore));
        setCommunityScore(Number(data.scores.community_review_value ?? communityScore));
      }
      setNotice(data.message || 'Review updated.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Review update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRequestRemoval(review: BranchReviewItem) {
    const key = String(review.id);
    const reason = (removalDrafts[key] ?? '').trim();
    if (reason.length < 5) {
      setError('Enter a reason (at least 5 characters) to request removal.');
      return;
    }

    setSubmitting(true);
    setSubmitLabel('Submitting bad review removal request...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reviews/${review.id}/request-removal`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Removal request failed.');
      }

      setReviews((prev) =>
        prev.map((r) => (String(r.id) === key ? data.review : r))
      );
      setNotice(data.message || 'Bad review removal request submitted.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Removal request failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredReviews = reviews.filter((r) => {
    if (filterType === 'verified') return r.review_type === 'verified';
    if (filterType === 'community') return r.review_type === 'community';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Score Cards */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Reviews Management
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              {branchName} — Verified &amp; Community Reviews
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              <strong>Verified</strong> = direct reviews; <strong>Community</strong> = reviews from registered accounts who reserved food or used the table booking system.
            </p>
          </div>

          {isChainAdmin && branches.length > 0 && (
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  Branch: {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 text-xs">
          <div className="p-4 rounded-2xl bg-green-50/70 border border-green-200 flex items-center justify-between">
            <div>
              <span className="font-extrabold text-[#0F7626] block">
                Verified Review Value
              </span>
              <span className="text-[11px] text-slate-600">
                Direct reviews ({reviews.filter((r) => r.review_type === 'verified').length})
              </span>
            </div>
            <span className="text-2xl font-extrabold text-slate-900">
              ★ {verifiedScore.toFixed(2)}
            </span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-extrabold text-slate-900 block">
                Community Review Value
              </span>
              <span className="text-[11px] text-slate-600">
                Food reservation &amp; table booking reviews (
                {reviews.filter((r) => r.review_type === 'community').length})
              </span>
            </div>
            <span className="text-2xl font-extrabold text-slate-900">
              ★ {communityScore.toFixed(2)}
            </span>
          </div>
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

      {/* Filter Tabs & Review Cards */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${reviews.length})` },
            {
              id: 'verified',
              label: `Verified (${reviews.filter((r) => r.review_type === 'verified').length})`,
            },
            {
              id: 'community',
              label: `Community (${reviews.filter((r) => r.review_type === 'community').length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setFilterType(tab.id as 'all' | 'verified' | 'community')
              }
              className={`px-3.5 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                filterType === tab.id
                  ? 'bg-[#0F7626] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
          </div>
        ) : filteredReviews.length === 0 ? (
          <p className="text-slate-500 py-6 text-center">No reviews in this view.</p>
        ) : (
          <div className="space-y-3">
            {filteredReviews.map((rev) => {
              const key = String(rev.id);
              const visible = Boolean(rev.is_visible);
              const isCommunity = rev.review_type === 'community';
              const isBad = Number(rev.rating) <= 2;
              const removalStatus = rev.removal_request_status || 'none';
              const photos = Array.isArray(rev.photos) ? rev.photos.slice(0, 5) : [];

              return (
                <div
                  key={rev.id}
                  className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {rev.reviewer_name}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-extrabold text-[10px] uppercase ${
                          isCommunity
                            ? 'bg-sky-100 text-sky-900'
                            : 'bg-green-100 text-[#0F7626]'
                        }`}
                      >
                        {isCommunity ? 'Community' : 'Verified'}
                        {rev.reference_code ? ` · ${rev.reference_code}` : ''}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-extrabold text-[10px] ${
                          isBad
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        ★ {rev.rating}/5
                      </span>
                      {removalStatus !== 'none' && (
                        <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-900 font-extrabold text-[10px] uppercase">
                          Removal: {removalStatus}
                        </span>
                      )}
                      {!visible && (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 font-extrabold text-[10px]">
                          Hidden
                        </span>
                      )}
                    </div>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void handleSaveReply(rev, !visible)}
                        className="px-3 py-1 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 cursor-pointer"
                      >
                        {visible ? 'Hide Review' : 'Show Review'}
                      </button>
                    )}
                  </div>

                  {rev.comment && (
                    <p className="text-slate-700 font-medium">{rev.comment}</p>
                  )}

                  {photos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {photos.map((photoUrl, idx) => (
                        <button
                          key={`${photoUrl}-${idx}`}
                          type="button"
                          onClick={() => setLightboxPhoto(photoUrl)}
                          className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white cursor-pointer"
                        >
                          <img
                            src={photoUrl}
                            alt={`Review photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={replyDrafts[key] ?? ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        placeholder="Write a reply..."
                        className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveReply(rev)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                      >
                        Save Reply
                      </button>
                    </div>
                  )}

                  {canEdit && isBad && (
                    <div className="mt-2 bg-red-50/80 border border-red-200 rounded-xl p-3 space-y-2">
                      <span className="font-extrabold text-red-900 block">
                        Request Removal of Bad Review (via Email)
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={removalDrafts[key] ?? ''}
                          onChange={(e) =>
                            setRemovalDrafts((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder="Reason for requesting removal..."
                          className="flex-1 min-w-[220px] px-3 py-1.5 rounded-xl border border-red-300 bg-white text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => void handleRequestRemoval(rev)}
                          className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer"
                        >
                          Request Removal via Email
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {lightboxPhoto && (
        <div
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <img
            src={lightboxPhoto}
            alt="Review photo preview"
            className="max-h-[85vh] max-w-[90vw] rounded-2xl shadow-2xl"
          />
        </div>
      )}

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}