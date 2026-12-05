'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';
import OrderDetailsAndBillModal, {
  type BillOrderData,
} from '@/components/admin/orders/OrderDetailsAndBillModal';
import {
  formatLkr,
  type ActiveBranchInfo,
  type PaginationMeta,
} from '@/components/admin/reservations/types';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

interface OrderLineAddon {
  id: number | string;
  name: string;
  price_lkr: number;
}

interface OrderItemRecord {
  id: number | string;
  branch_menu_item_id?: number | null;
  item_name_snapshot: string;
  quantity: number;
  unit_price_lkr: number;
  addons_total_lkr?: number;
  addons?: OrderLineAddon[];
  line_total_lkr: number;
  notes?: string | null;
}

interface OrderPaymentEntry {
  id: number | string;
  payment_method: string;
  amount_lkr: number;
  reference_no?: string | null;
  notes?: string | null;
  paid_at?: string | null;
}

interface OrderRecord extends BillOrderData {
  id: number | string;
  order_code: string;
  restaurant_branch_id: number | string;
  table_reservation_id?: number | string | null;
  reservation_code?: string | null;
  branch_table_id?: number | string | null;
  table_number?: string | null;
  table_area?: string | null;
  order_type: string;
  source: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  payment_method?: string | null;
  payment_status: string;
  subtotal_lkr: number;
  discount_lkr: number;
  total_amount_lkr: number;
  paid_amount_lkr: number;
  balance_due_lkr: number;
  notes?: string | null;
  created_at?: string | null;
  items?: OrderItemRecord[];
  payments?: OrderPaymentEntry[];
}

type OrderPeriodFilter = 'all' | 'daily' | 'weekly' | 'monthly';

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'seated',
  'completed',
  'cancelled',
  'no-show-cancelled',
] as const;

const LOCKED_ORDER_STATUSES = ['completed', 'cancelled', 'no-show-cancelled'];

const DEFAULT_BRANCH: ActiveBranchInfo = {
  id: '',
  name: 'HungryMania Branch',
  address: null,
  phone: null,
  payment_methods: ['cash', 'card', 'bank_transfer'],
};

function formatPaymentLabel(method: string): string {
  return method
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default function OrdersClient() {
  const searchParams = useSearchParams();
  const initialReservationCode = searchParams.get('reservation_code') || '';
  const initialOrderCode = searchParams.get('order_code') || '';

  const [roleId, setRoleId] = useState<number>(50);
  const [loggedInUserName, setLoggedInUserName] = useState<string>('Branch Staff');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<ActiveBranchInfo[]>([]);
  const [activeBranch, setActiveBranch] = useState<ActiveBranchInfo>(DEFAULT_BRANCH);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [periodFilter, setPeriodFilter] = useState<OrderPeriodFilter>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [reservationCodeFilter, setReservationCodeFilter] = useState<string>(
    initialReservationCode
  );
  const [orderCodeFilter, setOrderCodeFilter] = useState<string>(initialOrderCode);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(15);
  const [pagination, setPagination] = useState<PaginationMeta>({
    current_page: 1,
    last_page: 1,
    per_page: 15,
    total: 0,
    from: null,
    to: null,
  });

  // Per-order split payment draft inputs
  const [payMethodDraft, setPayMethodDraft] = useState<Record<string, string>>({});
  const [payAmountDraft, setPayAmountDraft] = useState<Record<string, string>>({});
  const [payRefDraft, setPayRefDraft] = useState<Record<string, string>>({});

  // Order Details & Print Bill modal state
  const [inspectOrder, setInspectOrder] = useState<OrderRecord | null>(null);
  const [inspectTab, setInspectTab] = useState<'details' | 'bill'>('details');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Updating order...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isBranchManager = roleId === 50 || roleId === 51;
  const isChainAdmin = roleId === 25 || roleId === 26;
  const canEdit = roleId !== 27;

  const branchPaymentMethods =
    activeBranch.payment_methods && activeBranch.payment_methods.length > 0
      ? activeBranch.payment_methods
      : ['cash', 'card', 'bank_transfer'];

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
    const uName = merchant.user?.name || storedUser?.name || 'Branch Staff';

    setRoleId(rId);
    setLoggedInUserName(uName);
    if (rId !== 25 && rId !== 26 && bId != null) {
      setSelectedBranchId(String(bId));
    }
  }, []);

  const fetchOrders = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const token =
        typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

      const params = new URLSearchParams();
      if (selectedBranchId) params.set('branch_id', selectedBranchId);
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
      if (typeFilter && typeFilter !== 'all') params.set('order_type', typeFilter);
      if (periodFilter && periodFilter !== 'all') params.set('period', periodFilter);
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);
      if (reservationCodeFilter.trim()) {
        params.set('reservation_code', reservationCodeFilter.trim());
      }
      if (orderCodeFilter.trim()) {
        params.set('order_code', orderCodeFilter.trim());
      }
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      params.set('page', String(page));
      params.set('per_page', String(perPage));

      try {
        const res = await fetch(`${API_URL}/orders?${params.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        const data = await res.json();
        if (!res.ok || data.status === false) {
          throw new Error(data.message || 'Failed to load branch orders.');
        }

        const list = Array.isArray(data.branches) ? (data.branches as ActiveBranchInfo[]) : [];
        setBranches(list);
        if (!selectedBranchId && data.branch_id != null) {
          setSelectedBranchId(String(data.branch_id));
        }
        if (data.active_branch) {
          const incomingBranch = data.active_branch as ActiveBranchInfo;
          setActiveBranch({
            ...DEFAULT_BRANCH,
            ...incomingBranch,
            payment_methods:
              Array.isArray(incomingBranch.payment_methods) &&
              incomingBranch.payment_methods.length > 0
                ? incomingBranch.payment_methods
                : DEFAULT_BRANCH.payment_methods,
          });
        }

        const fetchedOrders: OrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
        setOrders(fetchedOrders);

        setInspectOrder((prev) => {
          if (!prev) return null;
          return fetchedOrders.find((item) => String(item.id) === String(prev.id)) || prev;
        });

        const defaultMethods =
          (data.active_branch?.payment_methods as string[] | undefined) || [
            'cash',
            'card',
            'bank_transfer',
          ];

        setPayMethodDraft((prev) => {
          const next = { ...prev };
          for (const o of fetchedOrders) {
            const key = String(o.id);
            if (!next[key]) {
              next[key] = defaultMethods[0] || 'cash';
            }
          }
          return next;
        });

        setPayAmountDraft((prev) => {
          const next = { ...prev };
          for (const o of fetchedOrders) {
            const key = String(o.id);
            const bal = Number(o.balance_due_lkr ?? o.total_amount_lkr ?? 0);
            next[key] = bal > 0 ? bal.toFixed(2) : '';
          }
          return next;
        });

        if (data.pagination) {
          setPagination({
            current_page: Number(data.pagination.current_page ?? 1),
            last_page: Number(data.pagination.last_page ?? 1),
            per_page: Number(data.pagination.per_page ?? perPage),
            total: Number(data.pagination.total ?? 0),
            from: data.pagination.from ?? null,
            to: data.pagination.to ?? null,
          });
        }
      } catch (err: unknown) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Unable to fetch orders.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [
      selectedBranchId,
      statusFilter,
      typeFilter,
      periodFilter,
      dateFrom,
      dateTo,
      reservationCodeFilter,
      orderCodeFilter,
      searchQuery,
      page,
      perPage,
    ]
  );

  useEffect(() => {
    void fetchOrders(false);
  }, [fetchOrders]);

  function handleResetSmartFilters() {
    setPeriodFilter('all');
    setDateFrom('');
    setDateTo('');
    setStatusFilter('all');
    setTypeFilter('all');
    setReservationCodeFilter('');
    setOrderCodeFilter('');
    setSearchQuery('');
    setPage(1);
  }

  async function handleOrderStatusUpdate(order: OrderRecord, nextStatus: string) {
    const isLocked =
      LOCKED_ORDER_STATUSES.includes(order.status) && !isBranchManager;
    if (isLocked) {
      setError(
        `Order ${order.order_code} is ${order.status}. Only a branch manager (role 50 or 51) can change status once completed or cancelled.`
      );
      return;
    }

    setSubmitting(true);
    setSubmitLabel(`Updating order ${order.order_code} to ${nextStatus}...`);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/orders/${order.id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update order status.');
      }
      setNotice(data.message || 'Order status updated.');
      await fetchOrders(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Order status update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddSplitPayment(order: OrderRecord) {
    const key = String(order.id);
    const method = payMethodDraft[key] || branchPaymentMethods[0] || 'cash';
    const amount = Number(payAmountDraft[key] || 0);
    const referenceNo = (payRefDraft[key] || '').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid payment amount greater than 0.');
      return;
    }

    setSubmitting(true);
    setSubmitLabel(`Recording LKR ${amount.toFixed(2)} (${method}) payment...`);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/orders/${order.id}/payments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          payment_method: method,
          amount_lkr: amount,
          reference_no: referenceNo || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to record payment.');
      }

      setPayRefDraft((prev) => ({ ...prev, [key]: '' }));
      setNotice(data.message || 'Payment recorded.');
      await fetchOrders(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveSplitPayment(order: OrderRecord, paymentId: number | string) {
    setSubmitting(true);
    setSubmitLabel('Removing payment entry...');
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/orders/${order.id}/payments/${paymentId}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to remove payment.');
      }
      setNotice(data.message || 'Payment entry removed.');
      await fetchOrders(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to remove payment.');
    } finally {
      setSubmitting(false);
    }
  }

  const hasActiveFilters =
    periodFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    statusFilter !== 'all' ||
    typeFilter !== 'all' ||
    Boolean(reservationCodeFilter.trim()) ||
    Boolean(orderCodeFilter.trim()) ||
    Boolean(searchQuery.trim());

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Branch Orders, Split Payments &amp; B&amp;W Billing
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
              Branch Methods:{' '}
              {branchPaymentMethods.map((m) => formatPaymentLabel(m)).join(' • ')}
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            {activeBranch.name} • Orders ({pagination.total})
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Filter daily, weekly, or monthly orders with date ranges and smart search, manage split payments, and print B&amp;W bills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isChainAdmin && branches.length > 0 && (
            <select
              value={selectedBranchId}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  Branch: {b.name}
                </option>
              ))}
            </select>
          )}

          <Link
            href="/admin/reservations"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-[#0F7626] text-xs font-extrabold text-slate-800"
          >
            ← Reservations
          </Link>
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

      {/* Smart Filter Panel: Daily / Weekly / Monthly + Date Range + Order/Customer Search */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-4 text-xs shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Quick Period Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'all', label: 'All Time' },
                { key: 'daily', label: 'Daily Orders' },
                { key: 'weekly', label: 'Weekly Orders' },
                { key: 'monthly', label: 'Monthly Orders' },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPeriodFilter(p.key);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                  periodFilter === p.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 font-bold text-slate-600">
              <span>From:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPeriodFilter('all');
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
              />
            </label>

            <label className="flex items-center gap-1.5 font-bold text-slate-600">
              <span>To:</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPeriodFilter('all');
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
              />
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetSmartFilters}
                className="px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-extrabold cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <input
            type="text"
            placeholder="Smart search: order #, reservation #, customer name, phone, email..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white w-full sm:w-96 font-semibold text-slate-900"
          />

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <option value="all">All Order Types</option>
              <option value="dine_in">Dine-In</option>
              <option value="pickup">Pickup</option>
              <option value="direct">Direct</option>
            </select>

            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
          </div>
        </div>

        {/* Status Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {(['all', ...ORDER_STATUSES] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1 rounded-xl font-extrabold capitalize cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#0F7626] text-white'
                  : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Active Code Filters Banner */}
      {(reservationCodeFilter || orderCodeFilter) && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-bold text-blue-900">
            Filtered by:{' '}
            {orderCodeFilter && (
              <span className="px-2 py-0.5 rounded bg-white border border-blue-200 mr-2">
                Order: {orderCodeFilter}
              </span>
            )}
            {reservationCodeFilter && (
              <span className="px-2 py-0.5 rounded bg-white border border-blue-200">
                Reservation: {reservationCodeFilter}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setReservationCodeFilter('');
              setOrderCodeFilter('');
              setPage(1);
            }}
            className="px-3 py-1 rounded-xl bg-blue-700 text-white font-extrabold cursor-pointer"
          >
            Clear Code Filter
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
          <p className="text-sm font-extrabold text-slate-800">No orders found</p>
          <p className="text-xs text-slate-500">
            Try changing the period, date range, status tab, or search query.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const key = String(order.id);
            const isLocked =
              LOCKED_ORDER_STATUSES.includes(order.status) && !isBranchManager;
            const balanceDue = Number(order.balance_due_lkr ?? 0);
            const paidAmount = Number(order.paid_amount_lkr ?? 0);
            const paymentsList = Array.isArray(order.payments) ? order.payments : [];

            return (
              <div
                key={order.id}
                className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold">
                        {order.order_code}
                      </span>
                      {order.reservation_code && (
                        <Link
                          href={`/admin/reservations?search=${encodeURIComponent(order.reservation_code)}`}
                          className="px-2.5 py-0.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-[11px] font-extrabold hover:underline"
                        >
                          Res: {order.reservation_code}
                        </Link>
                      )}
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {order.order_type}
                      </span>
                      {order.table_number && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          Table {order.table_number}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          order.status === 'completed'
                            ? 'bg-green-100 text-[#0F7626]'
                            : order.status === 'cancelled' ||
                                order.status === 'no-show-cancelled'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {order.status}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : order.payment_status === 'partial'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {order.payment_status}
                      </span>
                    </div>

                    <h3 className="text-sm font-extrabold text-slate-900">
                      {order.customer_name} • {order.customer_phone}
                      {order.customer_email ? ` • ${order.customer_email}` : ''}
                    </h3>

                    {order.notes && (
                      <p className="text-xs text-slate-600">Notes: {order.notes}</p>
                    )}

                    {order.items && order.items.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {order.items.map((item) => (
                          <span
                            key={item.id}
                            className="px-2.5 py-1 rounded-xl bg-green-50 border border-green-200 text-[11px] font-bold text-[#0F7626]"
                          >
                            {item.quantity}x {item.item_name_snapshot}
                            {item.addons && item.addons.length > 0
                              ? ` [${item.addons.map((a) => a.name).join(', ')}]`
                              : ''}{' '}
                            ({formatLkr(item.line_total_lkr)})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Totals, Details & Print Bill Buttons */}
                  <div className="flex flex-col items-start lg:items-end gap-2.5 shrink-0">
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-xs space-y-1 min-w-[210px]">
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500 font-semibold">Order Total:</span>
                        <span className="font-extrabold text-slate-900">
                          {formatLkr(order.total_amount_lkr)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-500 font-semibold">Total Paid:</span>
                        <span className="font-extrabold text-[#0F7626]">
                          {formatLkr(paidAmount)}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 pt-1 border-t border-slate-200">
                        <span className="text-slate-700 font-extrabold">Balance Due:</span>
                        <span
                          className={`font-extrabold ${
                            balanceDue > 0 ? 'text-amber-700' : 'text-slate-500'
                          }`}
                        >
                          {formatLkr(balanceDue)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setInspectTab('details');
                          setInspectOrder(order);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-extrabold cursor-pointer"
                      >
                        Order Details &amp; Payments
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setInspectTab('bill');
                          setInspectOrder(order);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold cursor-pointer"
                      >
                        🖨️ Print Bill
                      </button>
                    </div>
                  </div>
                </div>

                {/* Split Payments Ledger & Add Payment Bar */}
                <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-3.5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-800">
                      Recorded Payments ({paymentsList.length})
                    </span>
                    {paymentsList.length > 1 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-extrabold">
                        Split Payment Order
                      </span>
                    )}
                  </div>

                  {paymentsList.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {paymentsList.map((p) => (
                        <div
                          key={p.id}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center gap-2"
                        >
                          <span className="font-extrabold text-slate-900">
                            {formatPaymentLabel(p.payment_method)}:
                          </span>
                          <span className="font-extrabold text-[#0F7626]">
                            {formatLkr(p.amount_lkr)}
                          </span>
                          {p.reference_no && (
                            <span className="text-[10px] text-slate-500">
                              (Ref: {p.reference_no})
                            </span>
                          )}
                          {canEdit && !isLocked && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveSplitPayment(order, p.id)}
                              className="text-[11px] font-bold text-red-600 hover:underline ml-1 cursor-pointer"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      No payments recorded yet. Add one or more payments below (e.g., Cash + Card).
                    </p>
                  )}

                  {canEdit && balanceDue > 0 && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <select
                        value={payMethodDraft[key] || branchPaymentMethods[0]}
                        onChange={(e) =>
                          setPayMethodDraft((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
                      >
                        {branchPaymentMethods.map((m) => (
                          <option key={m} value={m}>
                            {formatPaymentLabel(m)}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={balanceDue}
                        placeholder="Amount (LKR)"
                        value={payAmountDraft[key] ?? ''}
                        onChange={(e) =>
                          setPayAmountDraft((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-900 w-36"
                      />

                      <input
                        type="text"
                        placeholder="Slip / Ref # (optional)"
                        value={payRefDraft[key] ?? ''}
                        onChange={(e) =>
                          setPayRefDraft((prev) => ({
                            ...prev,
                            [key]: e.target.value,
                          }))
                        }
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-800 w-44"
                      />

                      <button
                        type="button"
                        onClick={() => void handleAddSplitPayment(order)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                      >
                        + Add Payment
                      </button>
                    </div>
                  )}
                </div>

                {/* Order Status Controls */}
                {canEdit && (
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5 text-xs">
                    {ORDER_STATUSES.map((st) => {
                      const disabled = order.status === st || isLocked;
                      return (
                        <button
                          key={st}
                          type="button"
                          disabled={disabled}
                          onClick={() => void handleOrderStatusUpdate(order, st)}
                          className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            st === 'cancelled' || st === 'no-show-cancelled'
                              ? 'border border-red-200 bg-red-50 text-red-700'
                              : 'border border-slate-300 bg-white hover:border-[#0F7626] text-slate-800'
                          }`}
                        >
                          {st}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {/* Backend Pagination Controls */}
          <div className="bg-white rounded-3xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-600 font-semibold">
              Showing <strong className="text-slate-900">{pagination.from ?? 0}</strong> to{' '}
              <strong className="text-slate-900">{pagination.to ?? 0}</strong> of{' '}
              <strong className="text-slate-900">{pagination.total}</strong> orders
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-800 cursor-pointer disabled:opacity-40"
              >
                ← Previous
              </button>
              <span className="px-3 py-1 rounded-xl bg-slate-100 font-extrabold text-slate-800">
                Page {pagination.current_page} of {pagination.last_page}
              </span>
              <button
                type="button"
                disabled={pagination.current_page >= pagination.last_page}
                onClick={() =>
                  setPage((p) => Math.min(pagination.last_page, p + 1))
                }
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-800 cursor-pointer disabled:opacity-40"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}

      <OrderDetailsAndBillModal
        order={inspectOrder}
        branchName={activeBranch.name || 'HungryMania Branch'}
        branchAddress={activeBranch.address || null}
        branchPhone={activeBranch.phone || null}
        loggedInUserName={loggedInUserName}
        initialTab={inspectTab}
        onClose={() => setInspectOrder(null)}
      />

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}