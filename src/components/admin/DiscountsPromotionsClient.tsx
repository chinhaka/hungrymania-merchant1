'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import ConfirmDialog, {
  SubmittingBlurOverlay,
  type ConfirmDialogConfig,
} from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

function formatLkr(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rs. 0.00';
  return `Rs. ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateOnly(val?: string | null): string {
  if (!val) return '';
  return String(val).slice(0, 10);
}

interface BranchOption {
  id: number | string;
  name: string;
}

interface MenuTargetOption {
  id: number | string;
  name: string;
  item_type?: string;
  price?: string | number;
}

interface DiscountRecord {
  id: number | string;
  restaurant_branch_id?: number | string | null;
  name: string;
  target_type: 'item' | 'combo' | 'category';
  target_id?: number | string | null;
  target_name?: string;
  discount_type: 'percentage' | 'fixed_lkr';
  discount_value: string | number;
  max_discount_lkr?: string | number | null;
  starts_at?: string | null;
  ends_at?: string | null;
  is_within_period?: boolean;
  original_price_lkr?: number | null;
  discount_amount_lkr?: number | null;
  final_price_lkr?: number | null;
  is_active?: boolean | number;
}

interface GlobalPromoCodeRecord {
  id: number | string;
  code: string;
  title: string;
  description?: string | null;
  discount_type: 'percentage' | 'fixed_lkr';
  discount_value: string | number;
  max_discount_lkr?: string | number | null;
  min_order_lkr?: string | number;
  is_enabled_for_scope?: boolean;
}

interface GlobalPromotionRecord {
  id: number | string;
  campaign_code: string;
  title: string;
  description?: string | null;
  badge_text?: string | null;
  discount_type: 'percentage' | 'fixed_lkr';
  discount_value: string | number;
  max_discount_lkr?: string | number | null;
}

interface PromotionEnrollmentRecord {
  id: number | string;
  global_promotion_id: number | string;
  target_type: 'all_menu' | 'category' | 'item';
  target_id?: number | string | null;
  is_active?: boolean | number;
}

export default function DiscountsPromotionsClient() {
  const [roleId, setRoleId] = useState<number>(25);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [isChainScope, setIsChainScope] = useState<boolean>(true);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  const [discounts, setDiscounts] = useState<DiscountRecord[]>([]);
  const [menuItems, setMenuItems] = useState<MenuTargetOption[]>([]);
  const [categories, setCategories] = useState<MenuTargetOption[]>([]);
  const [promoCodes, setPromoCodes] = useState<GlobalPromoCodeRecord[]>([]);
  const [globalPromotions, setGlobalPromotions] = useState<GlobalPromotionRecord[]>([]);
  const [enrollments, setEnrollments] = useState<PromotionEnrollmentRecord[]>([]);

  const [activeTab, setActiveTab] = useState<'discounts' | 'promotions' | 'promo_codes'>('discounts');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving...');
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Chain / Branch Discount Modal (locked)
  const [discountModalOpen, setDiscountModalOpen] = useState<boolean>(false);
  const [editingDiscount, setEditingDiscount] = useState<DiscountRecord | null>(null);
  const [discName, setDiscName] = useState('');
  const [discTargetType, setDiscTargetType] = useState<'item' | 'combo' | 'category'>('item');
  const [discTargetId, setDiscTargetId] = useState('');
  const [discType, setDiscType] = useState<'percentage' | 'fixed_lkr'>('percentage');
  const [discValue, setDiscValue] = useState('');
  const [discMaxLkr, setDiscMaxLkr] = useState('');
  const [discStartsAt, setDiscStartsAt] = useState('');
  const [discEndsAt, setDiscEndsAt] = useState('');
  const [discActive, setDiscActive] = useState(true);

  // Apply HungryMania Global Promotion Modal (locked)
  const [enrollModalOpen, setEnrollModalOpen] = useState<boolean>(false);
  const [selectedGlobalPromoId, setSelectedGlobalPromoId] = useState<string>('');
  const [enrollTargetType, setEnrollTargetType] = useState<'all_menu' | 'category' | 'item'>('all_menu');
  const [enrollTargetId, setEnrollTargetId] = useState<string>('');

  // Promo code discount calculator preview state
  const [calcCode, setCalcCode] = useState('');
  const [calcSubtotal, setCalcSubtotal] = useState('2500');
  const [calcResult, setCalcResult] = useState<{
    code: string;
    subtotal_lkr: number;
    discount_lkr: number;
    final_lkr: number;
  } | null>(null);

  const isChainAdmin = roleId === 25 || roleId === 26;
  const isViewOnly = roleId === 27;
  const canEdit = !isViewOnly;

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
    const rId = Number(merchant.role_id ?? storedUser?.role_id ?? 25);
    const bId = merchant.branch_id ?? storedUser?.branch_id ?? null;
    setRoleId(rId);
    if (rId !== 25 && rId !== 26 && bId != null) {
      setSelectedBranchId(String(bId));
    }
  }, []);

  const branchQuerySuffix = selectedBranchId
    ? `?branch_id=${encodeURIComponent(selectedBranchId)}`
    : '';

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/discounts-promotions${branchQuerySuffix}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load discounts & promotions.');
      }

      setIsChainScope(Boolean(data.is_chain));
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setDiscounts(Array.isArray(data.discounts) ? data.discounts : []);
      setMenuItems(Array.isArray(data.menu_items) ? data.menu_items : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setPromoCodes(Array.isArray(data.promo_codes) ? data.promo_codes : []);
      setGlobalPromotions(
        Array.isArray(data.global_promotions) ? data.global_promotions : []
      );
      setEnrollments(Array.isArray(data.enrollments) ? data.enrollments : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch data.');
    } finally {
      setLoading(false);
    }
  }, [branchQuerySuffix]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function openDiscountModal(existing?: DiscountRecord) {
    setEditingDiscount(existing || null);
    setDiscName(existing?.name || '');
    setDiscTargetType(existing?.target_type || 'item');
    setDiscTargetId(existing?.target_id != null ? String(existing.target_id) : '');
    setDiscType(existing?.discount_type || 'percentage');
    setDiscValue(existing?.discount_value != null ? String(existing.discount_value) : '');
    setDiscMaxLkr(
      existing?.max_discount_lkr != null ? String(existing.max_discount_lkr) : ''
    );
    setDiscStartsAt(formatDateOnly(existing?.starts_at));
    setDiscEndsAt(formatDateOnly(existing?.ends_at));
    setDiscActive(existing ? Boolean(existing.is_active) : true);
    setDiscountModalOpen(true);
  }

  async function executeSaveDiscount() {
    setConfirmConfig(null);
    setSubmitting(true);
    setSubmitLabel(editingDiscount ? 'Updating discount...' : 'Saving discount...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const url = editingDiscount
        ? `${API_URL}/discounts/${editingDiscount.id}`
        : `${API_URL}/discounts`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          name: discName,
          target_type: discTargetType,
          target_id: discTargetId || null,
          discount_type: discType,
          discount_value: discValue,
          max_discount_lkr: discMaxLkr || null,
          starts_at: discStartsAt || null,
          ends_at: discEndsAt || null,
          is_active: discActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save discount.');
      }

      setDiscountModalOpen(false);
      setNotice(editingDiscount ? 'Discount updated.' : 'Discount added.');
      await fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleDiscountSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (discStartsAt && discEndsAt && discEndsAt < discStartsAt) {
      setError('End date must be on or after the start date.');
      return;
    }

    if (editingDiscount) {
      setConfirmConfig({
        title: 'Confirm Discount Update',
        description: 'Save changes to this discount rule?',
        detailText: discName,
        confirmLabel: 'Confirm & Update',
        variant: 'primary',
        onConfirm: executeSaveDiscount,
      });
    } else {
      void executeSaveDiscount();
    }
  }

  function requestDeleteDiscount(disc: DiscountRecord) {
    setConfirmConfig({
      title: 'Delete Discount?',
      description: 'Remove this discount rule?',
      detailText: disc.name,
      confirmLabel: 'Yes, Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Deleting discount...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(
            `${API_URL}/discounts/${disc.id}${branchQuerySuffix}`,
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
            throw new Error(data.message || 'Failed to delete discount.');
          }
          setNotice('Discount deleted.');
          await fetchData();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  async function handleEnrollGlobalPromotion(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedGlobalPromoId) return;
    setSubmitting(true);
    setSubmitLabel('Applying HungryMania promotion...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/promotions/enroll`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          global_promotion_id: Number(selectedGlobalPromoId),
          target_type: enrollTargetType,
          target_id: enrollTargetType === 'all_menu' ? null : enrollTargetId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to apply promotion.');
      }

      setEnrollModalOpen(false);
      setNotice(data.message || 'Promotion applied.');
      await fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Enrollment failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function requestUnenrollPromotion(enrollment: PromotionEnrollmentRecord) {
    setConfirmConfig({
      title: 'Remove Applied Promotion?',
      description: 'Stop applying this HungryMania promotion to the selected scope?',
      detailText: `Enrollment #${enrollment.id}`,
      confirmLabel: 'Remove',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Removing promotion enrollment...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(`${API_URL}/promotions/enroll/${enrollment.id}`, {
            method: 'DELETE',
            headers: {
              Accept: 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          const data = await res.json();
          if (!res.ok || data.status === false) {
            throw new Error(data.message || 'Failed to remove enrollment.');
          }
          setNotice('Promotion enrollment removed.');
          await fetchData();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Removal failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  async function handleTogglePromoCode(pc: GlobalPromoCodeRecord) {
    setSubmitting(true);
    setSubmitLabel('Updating promo code status...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/promo-codes/toggle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          global_promo_code_id: Number(pc.id),
          is_enabled: !pc.is_enabled_for_scope,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to toggle promo code.');
      }
      setNotice(data.message || 'Promo code updated.');
      await fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Toggle failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCalculatePromo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setCalcResult(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/promo-codes/calculate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          code: calcCode,
          subtotal_lkr: Number(calcSubtotal || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Promo code not applicable.');
      }
      setCalcResult({
        code: data.code,
        subtotal_lkr: Number(data.subtotal_lkr),
        discount_lkr: Number(data.discount_lkr),
        final_lkr: Number(data.final_lkr),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Calculation failed.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Scope Controls */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
            {isChainScope
              ? 'Chain Discounts & Global Campaigns (LKR)'
              : 'Branch Discounts & Global Campaigns (LKR)'}
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Discounts, Promotions &amp; Promo Codes
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Create chain or branch item/combo/category discounts with date periods in LKR, or apply active HungryMania global promotions and promo codes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isChainAdmin && (
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              <option value="">Chain Master Scope</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  Branch: {b.name}
                </option>
              ))}
            </select>
          )}

          {canEdit && activeTab === 'discounts' && (
            <button
              type="button"
              onClick={() => openDiscountModal()}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
            >
              + Add {isChainScope ? 'Chain' : 'Branch'} Discount
            </button>
          )}

          {canEdit && activeTab === 'promotions' && globalPromotions.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSelectedGlobalPromoId(String(globalPromotions[0].id));
                setEnrollTargetType('all_menu');
                setEnrollTargetId('');
                setEnrollModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
            >
              + Apply Global Promo
            </button>
          )}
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            {
              id: 'discounts',
              label: `${isChainScope ? 'Chain' : 'Branch'} Discounts (${discounts.length})`,
            },
            {
              id: 'promotions',
              label: `HungryMania Promotions (${globalPromotions.length})`,
            },
            {
              id: 'promo_codes',
              label: `Global Promo Codes (${promoCodes.length})`,
            },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#0F7626] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : activeTab === 'discounts' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {discounts.map((d) => {
            const startStr = formatDateOnly(d.starts_at);
            const endStr = formatDateOnly(d.ends_at);
            const inPeriod = d.is_within_period !== false;
            return (
              <div
                key={d.id}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-extrabold uppercase text-[#0F7626]">
                      {d.target_type} • {d.target_name || 'All'}
                    </span>
                    <div className="flex items-center gap-1">
                      {!inPeriod && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          Outside Period
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          d.is_active
                            ? 'bg-green-100 text-[#0F7626]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {d.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-1">{d.name}</h3>
                  <p className="text-xs font-bold text-slate-800 mt-1.5">
                    {d.discount_type === 'percentage'
                      ? `${Number(d.discount_value)}% OFF`
                      : `${formatLkr(d.discount_value)} OFF`}
                    {d.max_discount_lkr ? ` (Cap: ${formatLkr(d.max_discount_lkr)})` : ''}
                  </p>

                  {(startStr || endStr) && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      Period: {startStr || 'Any start'} → {endStr || 'No end'}
                    </p>
                  )}

                  {d.original_price_lkr != null && d.final_price_lkr != null && (
                    <p className="text-xs mt-1 text-slate-600">
                      <span className="line-through mr-1.5">
                        {formatLkr(d.original_price_lkr)}
                      </span>
                      <span className="font-extrabold text-[#0F7626]">
                        {formatLkr(d.final_price_lkr)}
                      </span>
                    </p>
                  )}
                </div>

                {canEdit && (
                  <div className="flex justify-end gap-2 text-xs pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openDiscountModal(d)}
                      className="px-3 py-1 rounded-lg border border-slate-300 font-bold text-slate-700 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteDiscount(d)}
                      className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 font-bold text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : activeTab === 'promotions' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {globalPromotions.map((gp) => (
              <div
                key={gp.id}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs space-y-2"
              >
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900">
                  {gp.badge_text || 'HungryMania Promo'} • {gp.campaign_code}
                </span>
                <h3 className="text-sm font-extrabold text-slate-900">{gp.title}</h3>
                {gp.description && (
                  <p className="text-xs text-slate-600">{gp.description}</p>
                )}
                <p className="text-xs font-bold text-[#0F7626]">
                  {gp.discount_type === 'percentage'
                    ? `${Number(gp.discount_value)}% OFF`
                    : `${formatLkr(gp.discount_value)} OFF`}
                  {gp.max_discount_lkr ? ` (Max ${formatLkr(gp.max_discount_lkr)})` : ''}
                </p>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGlobalPromoId(String(gp.id));
                      setEnrollTargetType('all_menu');
                      setEnrollTargetId('');
                      setEnrollModalOpen(true);
                    }}
                    className="mt-2 px-3.5 py-1.5 rounded-xl bg-[#0F7626] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Apply to Menu
                  </button>
                )}
              </div>
            ))}
          </div>

          {enrollments.length > 0 && (
            <div className="bg-white rounded-3xl p-5 border border-slate-200 space-y-2.5">
              <h4 className="text-xs font-extrabold text-slate-900">
                Applied HungryMania Promotions ({enrollments.length})
              </h4>
              <div className="flex flex-wrap gap-2 text-xs">
                {enrollments.map((en) => (
                  <div
                    key={en.id}
                    className="px-3 py-1.5 rounded-xl bg-green-50 border border-green-200 text-[#0F7626] font-bold flex items-center gap-2"
                  >
                    <span>
                      Promo #{en.global_promotion_id} • {en.target_type}
                      {en.target_id ? ` #${en.target_id}` : ''}
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => requestUnenrollPromotion(en)}
                        className="text-red-600 hover:text-red-800 font-extrabold cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <form
            onSubmit={handleCalculatePromo}
            className="bg-white rounded-3xl p-5 border border-slate-200 flex flex-wrap items-end gap-3 text-xs"
          >
            <div>
              <label className="block font-extrabold text-slate-800 mb-1">
                Preview Global Promo Code
              </label>
              <input
                type="text"
                required
                placeholder="e.g. HM100"
                value={calcCode}
                onChange={(e) => setCalcCode(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 uppercase"
              />
            </div>
            <div>
              <label className="block font-extrabold text-slate-800 mb-1">
                Order Subtotal (LKR)
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={calcSubtotal}
                onChange={(e) => setCalcSubtotal(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
            >
              Calculate LKR Discount
            </button>
            {calcResult && (
              <div className="px-4 py-2 rounded-xl bg-green-50 border border-green-200 text-[#0F7626] font-extrabold">
                {calcResult.code}: -{formatLkr(calcResult.discount_lkr)} → Pay{' '}
                {formatLkr(calcResult.final_lkr)}
              </div>
            )}
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {promoCodes.map((pc) => (
              <div
                key={pc.id}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-extrabold tracking-wide">
                      {pc.code}
                    </span>
                    <span className="text-[11px] font-bold text-[#0F7626]">
                      {pc.discount_type === 'percentage'
                        ? `${Number(pc.discount_value)}% OFF`
                        : `${formatLkr(pc.discount_value)} OFF`}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-2">{pc.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">
                    Min order: {formatLkr(pc.min_order_lkr ?? 0)}
                    {pc.max_discount_lkr ? ` • Cap: ${formatLkr(pc.max_discount_lkr)}` : ''}
                  </p>
                </div>

                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleTogglePromoCode(pc)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                      pc.is_enabled_for_scope
                        ? 'bg-green-100 text-[#0F7626]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {pc.is_enabled_for_scope
                      ? 'Enabled (Click to Disable)'
                      : 'Disabled (Click to Enable)'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Locked Chain / Branch Discount Modal */}
      {discountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingDiscount
                  ? `Edit ${isChainScope ? 'Chain' : 'Branch'} Discount`
                  : `Add ${isChainScope ? 'Chain' : 'Branch'} Discount`}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDiscountModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleDiscountSubmit} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Discount Name
                </label>
                <input
                  type="text"
                  required
                  value={discName}
                  onChange={(e) => setDiscName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Target Type
                  </label>
                  <select
                    value={discTargetType}
                    onChange={(e) => {
                      setDiscTargetType(e.target.value as 'item' | 'combo' | 'category');
                      setDiscTargetId('');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="item">Dish</option>
                    <option value="combo">Combo</option>
                    <option value="category">Category</option>
                  </select>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Target
                  </label>
                  <select
                    value={discTargetId}
                    onChange={(e) => setDiscTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">All in {discTargetType}</option>
                    {discTargetType === 'category'
                      ? categories.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name}
                          </option>
                        ))
                      : menuItems
                          .filter((m) =>
                            discTargetType === 'combo'
                              ? m.item_type === 'combo'
                              : m.item_type !== 'combo'
                          )
                          .map((m) => (
                            <option key={m.id} value={String(m.id)}>
                              {m.name}{' '}
                              {m.price != null ? `(${formatLkr(m.price)})` : ''}
                            </option>
                          ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Type
                  </label>
                  <select
                    value={discType}
                    onChange={(e) =>
                      setDiscType(e.target.value as 'percentage' | 'fixed_lkr')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed_lkr">Fixed (LKR)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Value
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={discValue}
                    onChange={(e) => setDiscValue(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Max Cap (LKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={discMaxLkr}
                    onChange={(e) => setDiscMaxLkr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Discount Start Date
                  </label>
                  <input
                    type="date"
                    value={discStartsAt}
                    onChange={(e) => setDiscStartsAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Discount End Date
                  </label>
                  <input
                    type="date"
                    value={discEndsAt}
                    onChange={(e) => setDiscEndsAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={discActive}
                  onChange={(e) => setDiscActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                />
                <span>Discount Active</span>
              </label>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setDiscountModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  {editingDiscount ? 'Confirm & Update' : 'Save Discount'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Locked Apply HungryMania Global Promotion Modal */}
      {enrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">Apply HungryMania Promotion</h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setEnrollModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEnrollGlobalPromotion} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Global Promotion
                </label>
                <select
                  value={selectedGlobalPromoId}
                  onChange={(e) => setSelectedGlobalPromoId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                >
                  {globalPromotions.map((gp) => (
                    <option key={gp.id} value={String(gp.id)}>
                      {gp.title} ({gp.campaign_code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Apply To
                </label>
                <select
                  value={enrollTargetType}
                  onChange={(e) => {
                    setEnrollTargetType(e.target.value as 'all_menu' | 'category' | 'item');
                    setEnrollTargetId('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="all_menu">Entire Menu</option>
                  <option value="category">Specific Category</option>
                  <option value="item">Specific Dish / Combo</option>
                </select>
              </div>

              {enrollTargetType !== 'all_menu' && (
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Select {enrollTargetType === 'category' ? 'Category' : 'Dish / Combo'}
                  </label>
                  <select
                    value={enrollTargetId}
                    onChange={(e) => setEnrollTargetId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="">Choose...</option>
                    {(enrollTargetType === 'category' ? categories : menuItems).map((opt) => (
                      <option key={opt.id} value={String(opt.id)}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setEnrollModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  Apply Promotion
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        config={confirmConfig}
        onClose={() => setConfirmConfig(null)}
        busy={submitting}
      />

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}