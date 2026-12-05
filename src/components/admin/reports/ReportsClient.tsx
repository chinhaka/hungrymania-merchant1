'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AUTH_TOKEN_KEY } from '@/lib/auth';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

export const RESTAURANT_REPORT_TYPES = [
  { value: 'menu_item_price', label: 'Menu item / price' },
  { value: 'contact_info', label: 'Telephone / WhatsApp / website' },
  { value: 'opening_hours', label: 'Opening hours' },
  { value: 'photos_cuisine_facilities', label: 'Photos / cuisine / facilities' },
  { value: 'payment_service_info', label: 'Payment / service information' },
  { value: 'incorrect_menu', label: 'Incorrect menu' },
  { value: 'address_map_location', label: 'Address / map location' },
  { value: 'temporary_closure_duplicate', label: 'Temporary closure / duplicate listing' },
  { value: 'permanent_closure_new_restaurant', label: 'Permanent closure / new restaurant' },
] as const;

interface BranchFilterOption {
  id: number | string;
  name: string;
}

interface RestaurantReportItem {
  id: number | string;
  restaurant_id?: number | string | null;
  restaurant_branch_id?: number | string | null;
  branch_name?: string | null;
  restaurant_name?: string | null;
  reporter_name?: string | null;
  reporter_email?: string | null;
  report_type: string;
  report_type_label?: string;
  details: string;
  photos?: string[];
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed' | string;
  admin_notes?: string | null;
  notified_count?: number;
  last_notified_at?: string | null;
  duplicate_count?: number;
  is_duplicate_case?: boolean;
  created_at?: string | null;
}

interface PaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export default function ReportsClient() {
  const [reports, setReports] = useState<RestaurantReportItem[]>([]);
  const [branches, setBranches] = useState<BranchFilterOption[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    current_page: 1,
    per_page: 10,
    total: 0,
    last_page: 1,
  });

  // Advanced filters
  const [search, setSearch] = useState<string>('');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [duplicatesOnly, setDuplicatesOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('latest');
  const [page, setPage] = useState<number>(1);
  const [perPage, setPerPage] = useState<number>(10);

  // Action inputs
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [notifyDrafts, setNotifyDrafts] = useState<Record<string, string>>({});
  const [resolveDuplicatesMap, setResolveDuplicatesMap] = useState<
    Record<string, boolean>
  >({});

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Processing...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('per_page', String(perPage));
    params.set('sort_by', sortBy);
    if (search.trim()) params.set('search', search.trim());
    if (branchFilter !== 'all') params.set('branch_id', branchFilter);
    if (typeFilter !== 'all') params.set('report_type', typeFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (fromDate) params.set('from_date', fromDate);
    if (toDate) params.set('to_date', toDate);
    if (duplicatesOnly) params.set('duplicates_only', '1');

    try {
      const res = await fetch(
        `${API_URL}/restaurant-reports?${params.toString()}`,
        {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load reports.');
      }

      if (Array.isArray(data.branches)) {
        setBranches(data.branches);
      }
      if (data.meta) {
        setMeta(data.meta);
      }

      const list: RestaurantReportItem[] = Array.isArray(data.reports)
        ? data.reports
        : [];
      setReports(list);

      const nextNotes: Record<string, string> = {};
      const nextDupFlags: Record<string, boolean> = {};
      for (const r of list) {
        const k = String(r.id);
        nextNotes[k] = r.admin_notes || '';
        nextDupFlags[k] = true;
      }
      setNoteDrafts(nextNotes);
      setResolveDuplicatesMap(nextDupFlags);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch reports.');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    perPage,
    sortBy,
    search,
    branchFilter,
    typeFilter,
    statusFilter,
    fromDate,
    toDate,
    duplicatesOnly,
  ]);

  useEffect(() => {
    void fetchReports();
  }, [fetchReports]);

  function resetFilters() {
    setSearch('');
    setBranchFilter('all');
    setTypeFilter('all');
    setStatusFilter('all');
    setFromDate('');
    setToDate('');
    setDuplicatesOnly(false);
    setSortBy('latest');
    setPage(1);
  }

  async function handleNotifyRestaurant(report: RestaurantReportItem) {
    const key = String(report.id);
    setSubmitting(true);
    setSubmitLabel('Notifying restaurant to take action...');
    setError(null);
    setNotice(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/restaurant-reports/${report.id}/notify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: (notifyDrafts[key] ?? '').trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to notify restaurant.');
      }

      setNotifyDrafts((prev) => ({ ...prev, [key]: '' }));
      setNotice(data.message || 'Restaurant notified.');
      await fetchReports();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Notification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStatus(
    report: RestaurantReportItem,
    nextStatus: 'open' | 'reviewing' | 'resolved' | 'dismissed'
  ) {
    const key = String(report.id);
    setSubmitting(true);
    setSubmitLabel(
      nextStatus === 'resolved'
        ? 'Resolving report & duplicate cases...'
        : 'Updating report status...'
    );
    setError(null);
    setNotice(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/restaurant-reports/${report.id}/status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          status: nextStatus,
          admin_notes: noteDrafts[key] ?? '',
          resolve_duplicates:
            nextStatus === 'resolved' ? Boolean(resolveDuplicatesMap[key] ?? true) : false,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to update report.');
      }

      setNotice(data.message || 'Report updated.');
      await fetchReports();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Advanced Filter Bar */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-red-600">
              Merchant Reports Queue
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              Restaurant Reports ({meta.total})
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Filter reported issues, notify restaurants to take action, and resolve duplicate cases together when the same issue is completed once.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 font-bold text-slate-700 cursor-pointer self-start lg:self-auto"
          >
            Reset Filters
          </button>
        </div>

        {/* Row 1: Search, Type, Status, Branch */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search details, reporter, notes..."
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-medium text-slate-900"
          />

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
          >
            <option value="all">All Report Types</option>
            {RESTAURANT_REPORT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="reviewing">Reviewing</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </select>

          {branches.length > 0 && (
            <select
              value={branchFilter}
              onChange={(e) => {
                setBranchFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <option value="all">All Branches</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Row 2: Date Range, Sort, Page Size, Duplicates Only */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-[11px] font-bold text-slate-600">From:</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
            />
            <label className="text-[11px] font-bold text-slate-600">To:</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
            />

            <label className="inline-flex items-center gap-1.5 ml-2 font-extrabold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={duplicatesOnly}
                onChange={(e) => {
                  setDuplicatesOnly(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Repeated / Duplicate Cases Only</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <option value="latest">Sort: Latest First</option>
              <option value="oldest">Sort: Oldest First</option>
              <option value="duplicates">Sort: Most Repeated Case</option>
              <option value="notified">Sort: Most Notified</option>
            </select>

            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <option value={5}>5 / page</option>
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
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

      {/* Paginated Reports List */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4 text-xs">
        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
          </div>
        ) : reports.length === 0 ? (
          <p className="text-slate-500 py-6 text-center">
            No restaurant reports match the current filters.
          </p>
        ) : (
          <div className="space-y-3">
            {reports.map((rep) => {
              const key = String(rep.id);
              const typeLabel =
                rep.report_type_label ||
                RESTAURANT_REPORT_TYPES.find((t) => t.value === rep.report_type)
                  ?.label ||
                rep.report_type;
              const dupCount = Number(rep.duplicate_count ?? 1);
              const notifiedCount = Number(rep.notified_count ?? 0);

              return (
                <div
                  key={rep.id}
                  className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 font-extrabold text-[10px]">
                        {typeLabel}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 font-extrabold text-[10px] uppercase">
                        {rep.status}
                      </span>
                      {dupCount > 1 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px]">
                          Same Case Submitted {dupCount}x
                        </span>
                      )}
                      {notifiedCount > 0 && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-900 font-extrabold text-[10px]">
                          Restaurant Notified {notifiedCount}x
                        </span>
                      )}
                      {rep.branch_name && (
                        <span className="font-bold text-slate-700">
                          Branch: {rep.branch_name}
                        </span>
                      )}
                    </div>

                    <span className="text-[11px] text-slate-500">
                      Reported by: <strong>{rep.reporter_name || 'Anonymous'}</strong>
                      {rep.reporter_email ? ` (${rep.reporter_email})` : ''}
                    </span>
                  </div>

                  <p className="text-slate-800 font-medium">{rep.details}</p>

                  {Array.isArray(rep.photos) && rep.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {rep.photos.map((url, idx) => (
                        <a
                          key={`${url}-${idx}`}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white block"
                        >
                          <img
                            src={url}
                            alt={`Report photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Notify Restaurant to Take Action */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 bg-sky-50/70 border border-sky-200/80 rounded-xl p-2.5">
                    <input
                      type="text"
                      value={notifyDrafts[key] ?? ''}
                      onChange={(e) =>
                        setNotifyDrafts((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                      placeholder="Optional note to restaurant on required action..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => void handleNotifyRestaurant(rep)}
                      className="px-3.5 py-1.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-extrabold cursor-pointer"
                    >
                      Notify Restaurant to Take Action
                    </button>
                  </div>

                  {/* Resolution Notes & Cascade Duplicate Resolution */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={noteDrafts[key] ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [key]: e.target.value,
                        }))
                      }
                      placeholder="Resolution notes..."
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl border border-slate-300 bg-white"
                    />

                    {dupCount > 1 && (
                      <label className="inline-flex items-center gap-1.5 font-bold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(resolveDuplicatesMap[key] ?? true)}
                          onChange={(e) =>
                            setResolveDuplicatesMap((prev) => ({
                              ...prev,
                              [key]: e.target.checked,
                            }))
                          }
                        />
                        <span>Resolve all {dupCount} same-case reports</span>
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleUpdateStatus(rep, 'reviewing')}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-extrabold cursor-pointer"
                    >
                      Reviewing
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateStatus(rep, 'resolved')}
                      className="px-3.5 py-1.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                    >
                      {dupCount > 1 && (resolveDuplicatesMap[key] ?? true)
                        ? `Resolve All (${dupCount})`
                        : 'Resolve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleUpdateStatus(rep, 'dismissed')}
                      className="px-3 py-1.5 rounded-xl bg-slate-200 text-slate-800 font-extrabold cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {meta.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <span className="text-[11px] font-bold text-slate-600">
              Page {meta.current_page} of {meta.last_page} · Total {meta.total}{' '}
              report(s)
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white disabled:opacity-40 font-extrabold cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={meta.current_page >= meta.last_page}
                onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white disabled:opacity-40 font-extrabold cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}