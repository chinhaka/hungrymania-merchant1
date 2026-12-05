'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';
import CustomerProfileModal from '@/components/admin/reservations/CustomerProfileModal';
import AddReservationItemsModal from '@/components/admin/reservations/AddReservationItemsModal';
import {
  formatLkr,
  type ActiveBranchInfo,
  type BranchAddonGroup,
  type BranchCategoryOption,
  type BranchMenuChoice,
  type BranchTableOption,
  type BranchWideDiscount,
  type PaginationMeta,
  type PreorderCartLine,
  type ReservationFulfillmentType,
  type ReservationStatus,
  type TableReservationRecord,
} from '@/components/admin/reservations/types';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

function getLocalTodayIso(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

interface BranchOption extends ActiveBranchInfo {}

interface GuestPromoLeadRecord {
  id: number | string;
  name: string;
  email?: string | null;
  phone: string;
  source: string;
  last_rating?: number | null;
  last_attendance?: string | null;
  visits_count: number;
  promo_opt_in?: boolean | number;
  last_seen_at?: string | null;
}

const LOCKED_STATUSES: ReservationStatus[] = [
  'completed',
  'cancelled',
  'no-show-cancelled',
];

function isStatusLockedForUser(
  rec: TableReservationRecord,
  canUnlockTerminalStatus: boolean
): boolean {
  return LOCKED_STATUSES.includes(rec.status) && !canUnlockTerminalStatus;
}

function canRateReservation(rec: TableReservationRecord): boolean {
  return LOCKED_STATUSES.includes(rec.status);
}

function canAddItemsToReservation(rec: TableReservationRecord): boolean {
  return ['pending', 'confirmed', 'seated'].includes(rec.status);
}

function getOrderDetailsHref(rec: TableReservationRecord): string {
  const params = new URLSearchParams();
  params.set('reservation_code', rec.reservation_code);
  if (rec.order_code) params.set('order_code', String(rec.order_code));
  return `/admin/orders?${params.toString()}`;
}

export default function ReservationsClient() {
  const [roleId, setRoleId] = useState<number>(50);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [activeBranch, setActiveBranch] = useState<ActiveBranchInfo>({
    id: '',
    name: 'HungryMania Branch',
    supports_booking: true,
    supports_pickup: false,
  });
  const [reservationPageUrl, setReservationPageUrl] = useState<string | null>(null);

  const [tables, setTables] = useState<BranchTableOption[]>([]);
  const [reservations, setReservations] = useState<TableReservationRecord[]>([]);
  const [guestPromoLeads, setGuestPromoLeads] = useState<GuestPromoLeadRecord[]>([]);
  const [categories, setCategories] = useState<BranchCategoryOption[]>([]);
  const [menuItems, setMenuItems] = useState<BranchMenuChoice[]>([]);
  const [branchWideDiscount, setBranchWideDiscount] = useState<BranchWideDiscount | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  // Open pending tab on first appearance
  const [activeView, setActiveView] = useState<'reservations' | 'guest_promos'>('reservations');
  const [statusFilter, setStatusFilter] = useState<string>('pending');
  const [dateFilter, setDateFilter] = useState<string>('');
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

  // Guest promo filters
  const [guestAttendanceFilter, setGuestAttendanceFilter] = useState<'all' | 'came' | 'no_show'>('all');
  const [guestMinRating, setGuestMinRating] = useState<string>('0');
  const [guestSearch, setGuestSearch] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Separate Modals
  const [profileTarget, setProfileTarget] = useState<TableReservationRecord | null>(null);
  const [addItemsTarget, setAddItemsTarget] = useState<TableReservationRecord | null>(null);

  // Customer Rating Modal (after complete or cancel / no-show-cancelled)
  const [ratingTarget, setRatingTarget] = useState<TableReservationRecord | null>(null);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [ratingNotesInput, setRatingNotesInput] = useState<string>('');

  // New Reservation Modal (Table Booking vs Reserve Food Without Table)
  const [resModalOpen, setResModalOpen] = useState<boolean>(false);
  const [reservationType, setReservationType] =
    useState<ReservationFulfillmentType>('table');
  const [resTableId, setResTableId] = useState('');
  const [resCustomerName, setResCustomerName] = useState('');
  const [resCustomerPhone, setResCustomerPhone] = useState('');
  const [resCustomerEmail, setResCustomerEmail] = useState('');
  const [resPartySize, setResPartySize] = useState('2');
  const [resDate, setResDate] = useState<string>('');
  const [resTime, setResTime] = useState('19:30');
  const [resNotes, setResNotes] = useState('');

  // Advanced Food Pre-Order State (New Reservation)
  const [menuTypeFilter, setMenuTypeFilter] = useState<'all' | 'single' | 'combo'>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [preorderLines, setPreorderLines] = useState<PreorderCartLine[]>([]);
  const [detailInspectItem, setDetailInspectItem] = useState<BranchMenuChoice | null>(null);
  const [customizingItem, setCustomizingItem] = useState<BranchMenuChoice | null>(null);
  const [draftAddonIds, setDraftAddonIds] = useState<number[]>([]);
  const [draftLineQty, setDraftLineQty] = useState<number>(1);
  const [draftLineNotes, setDraftLineNotes] = useState<string>('');
  const [addonValidationError, setAddonValidationError] = useState<string | null>(null);

  const isBranchManager = roleId === 50 || roleId === 51;
  const isChainAdmin = roleId === 25 || roleId === 26;
  const isViewOnly = roleId === 27;
  const canEdit = !isViewOnly;

  const supportsBooking =
    activeBranch.supports_booking !== undefined
      ? Boolean(activeBranch.supports_booking)
      : true;
  const supportsPickup =
    activeBranch.supports_pickup !== undefined
      ? Boolean(activeBranch.supports_pickup)
      : false;

  useEffect(() => {
    setResDate(getLocalTodayIso());
  }, []);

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

  const fetchReservations = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      const token =
        typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

      const params = new URLSearchParams();
      if (selectedBranchId) params.set('branch_id', selectedBranchId);
      if (dateFilter) params.set('date', dateFilter);
      if (statusFilter && statusFilter !== 'all') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      params.set('page', String(page));
      params.set('per_page', String(perPage));

      try {
        const res = await fetch(`${API_URL}/tables-reservations?${params.toString()}`, {
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        const data = await res.json();
        if (!res.ok || data.status === false) {
          throw new Error(data.message || 'Failed to load branch reservations.');
        }

        const list = Array.isArray(data.branches) ? data.branches : [];
        setBranches(list);
        if (!selectedBranchId && data.branch_id != null) {
          setSelectedBranchId(String(data.branch_id));
        }
        if (data.active_branch) {
          setActiveBranch(data.active_branch);
        }
        setReservationPageUrl(data.reservation_page_url || null);
        setTables(Array.isArray(data.tables) ? data.tables : []);
        setReservations(Array.isArray(data.reservations) ? data.reservations : []);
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
        setGuestPromoLeads(
          Array.isArray(data.guest_promo_leads) ? data.guest_promo_leads : []
        );
        setCategories(Array.isArray(data.categories) ? data.categories : []);
        setMenuItems(Array.isArray(data.menu_items) ? data.menu_items : []);
        setBranchWideDiscount(data.branch_wide_discount || null);
        setLastSyncedAt(new Date().toLocaleTimeString());
      } catch (err: unknown) {
        if (!silent) {
          setError(err instanceof Error ? err.message : 'Unable to fetch reservations.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [selectedBranchId, dateFilter, statusFilter, searchQuery, page, perPage]
  );

  useEffect(() => {
    void fetchReservations(false);
  }, [fetchReservations]);

  useEffect(() => {
    const timer = setInterval(() => {
      void fetchReservations(true);
    }, 10000);
    return () => clearInterval(timer);
  }, [fetchReservations]);

  function openNewReservationModal() {
    setResDate((prev) => prev || getLocalTodayIso());
    if (supportsBooking) {
      setReservationType('table');
    } else if (supportsPickup) {
      setReservationType('pickup_without_table');
      setResTableId('');
    } else {
      setReservationType('table');
    }
    setResModalOpen(true);
  }

  function openCustomerRatingModal(rec: TableReservationRecord) {
    if (!canRateReservation(rec)) {
      setError(
        'You can rate a customer after the booking is completed or cancelled (including no-show-cancelled).'
      );
      return;
    }
    setError(null);
    setRatingTarget(rec);
    setRatingStars(Number(rec.customer_rating || 5));
    setRatingNotesInput(rec.rating_notes || '');
  }

  function openAddItemsModal(rec: TableReservationRecord) {
    if (!canAddItemsToReservation(rec)) {
      setError('Cannot add items to a completed or cancelled booking.');
      return;
    }
    setError(null);
    setAddItemsTarget(rec);
  }

  async function handleSubmitAddedItems(
    reservationId: number | string,
    lines: PreorderCartLine[]
  ) {
    setSubmitting(true);
    setSubmitLabel('Adding menu items to reservation...');
    setError(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reservations/${reservationId}/add-items`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          items: lines.map((l) => ({
            branch_menu_item_id: l.branch_menu_item_id,
            quantity: l.quantity,
            addon_option_ids: l.addons.map((a) => a.id),
            notes: l.notes || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to add items to reservation.');
      }

      setAddItemsTarget(null);
      setNotice(data.message || 'Menu items added.');
      await fetchReservations(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to add items.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMakeOrder(rec: TableReservationRecord) {
    setSubmitting(true);
    setSubmitLabel('Creating order from reservation...');
    setError(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reservations/${rec.id}/create-order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to create order from reservation.');
      }

      setNotice(data.message || 'Order created.');
      await fetchReservations(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to create order.');
    } finally {
      setSubmitting(false);
    }
  }

  function getEffectiveItemPrice(item: BranchMenuChoice): number {
    return Number(item.effective_price_lkr ?? item.price ?? 0);
  }

  function getOriginalItemPrice(item: BranchMenuChoice): number {
    return Number(item.original_price_lkr ?? item.price ?? 0);
  }

  function handleAddMenuItemClick(item: BranchMenuChoice) {
    setDetailInspectItem(null);
    const groups = Array.isArray(item.addon_groups) ? item.addon_groups : [];
    if (groups.length > 0) {
      setCustomizingItem(item);
      setDraftAddonIds([]);
      setDraftLineQty(1);
      setDraftLineNotes('');
      setAddonValidationError(null);
      return;
    }

    const effPrice = getEffectiveItemPrice(item);
    const origPrice = getOriginalItemPrice(item);

    setPreorderLines((prev) => {
      const existingIdx = prev.findIndex(
        (l) => l.branch_menu_item_id === Number(item.id) && l.addons.length === 0 && !l.notes
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + 1,
        };
        return updated;
      }
      return [
        ...prev,
        {
          uid: `${item.id}-${Date.now()}`,
          branch_menu_item_id: Number(item.id),
          name: item.name,
          item_type: item.item_type || 'single',
          original_unit_price_lkr: origPrice,
          unit_price_lkr: effPrice,
          discount_badge: item.discount_badge || null,
          addons: [],
          quantity: 1,
          notes: '',
        },
      ];
    });
  }

  function toggleDraftAddon(group: BranchAddonGroup, optionId: number) {
    const isSingle = group.selection_type === 'single' || Number(group.max_select) === 1;
    const groupOptionIds = new Set((group.options || []).map((o) => Number(o.id)));

    setDraftAddonIds((prev) => {
      if (isSingle) {
        const filtered = prev.filter((id) => !groupOptionIds.has(id));
        return prev.includes(optionId) && !group.is_required
          ? filtered
          : [...filtered, optionId];
      }
      if (prev.includes(optionId)) {
        return prev.filter((id) => id !== optionId);
      }
      const currentInGroup = prev.filter((id) => groupOptionIds.has(id)).length;
      if (group.max_select && currentInGroup >= Number(group.max_select)) {
        return prev;
      }
      return [...prev, optionId];
    });
  }

  function confirmCustomizedLine() {
    if (!customizingItem) return;
    const groups = customizingItem.addon_groups || [];

    for (const g of groups) {
      const groupOptionIds = new Set((g.options || []).map((o) => Number(o.id)));
      const selectedCount = draftAddonIds.filter((id) => groupOptionIds.has(id)).length;
      const minReq = g.is_required
        ? Math.max(1, Number(g.min_select ?? 1))
        : Number(g.min_select ?? 0);
      if (selectedCount < minReq) {
        setAddonValidationError(`Please select at least ${minReq} option(s) for "${g.name}".`);
        return;
      }
    }

    const chosenAddons: { id: number; name: string; price_lkr: number }[] = [];
    for (const g of groups) {
      for (const opt of g.options || []) {
        if (draftAddonIds.includes(Number(opt.id))) {
          chosenAddons.push({
            id: Number(opt.id),
            name: opt.name,
            price_lkr: Number(opt.price_lkr ?? opt.price ?? 0),
          });
        }
      }
    }

    setPreorderLines((prev) => [
      ...prev,
      {
        uid: `${customizingItem.id}-${Date.now()}`,
        branch_menu_item_id: Number(customizingItem.id),
        name: customizingItem.name,
        item_type: customizingItem.item_type || 'single',
        original_unit_price_lkr: getOriginalItemPrice(customizingItem),
        unit_price_lkr: getEffectiveItemPrice(customizingItem),
        discount_badge: customizingItem.discount_badge || null,
        addons: chosenAddons,
        quantity: draftLineQty,
        notes: draftLineNotes.trim(),
      },
    ]);

    setCustomizingItem(null);
  }

  async function handleCreateReservation(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitLabel(
      reservationType === 'pickup_without_table'
        ? 'Creating pickup food reservation without table...'
        : 'Creating table reservation & pre-order...'
    );
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const itemsPayload = preorderLines.map((line) => ({
      branch_menu_item_id: line.branch_menu_item_id,
      quantity: line.quantity,
      addon_option_ids: line.addons.map((a) => a.id),
      notes: line.notes || null,
    }));

    try {
      const res = await fetch(`${API_URL}/reservations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          reservation_type: reservationType,
          branch_table_id:
            reservationType === 'table' && resTableId ? Number(resTableId) : null,
          customer_name: resCustomerName,
          customer_phone: resCustomerPhone,
          customer_email: resCustomerEmail.trim() || null,
          party_size: reservationType === 'table' ? Number(resPartySize) : 1,
          reservation_date: resDate || getLocalTodayIso(),
          reservation_time: resTime,
          special_notes: resNotes,
          items: itemsPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to create reservation.');
      }

      setResModalOpen(false);
      setResCustomerName('');
      setResCustomerPhone('');
      setResCustomerEmail('');
      setResTableId('');
      setResNotes('');
      setPreorderLines([]);
      setCustomizingItem(null);
      setDetailInspectItem(null);
      setNotice(data.message || 'Reservation created.');
      setPage(1);
      await fetchReservations(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Reservation failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusUpdate(
    resRecord: TableReservationRecord,
    nextStatus: ReservationStatus
  ) {
    if (isStatusLockedForUser(resRecord, isBranchManager)) {
      setError(
        `Status is ${resRecord.status}. Only a branch manager (role 50 or 51) can change the status once completed or cancelled.`
      );
      return;
    }

    setSubmitting(true);
    setSubmitLabel(`Updating status to ${nextStatus}...`);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reservations/${resRecord.id}/status`, {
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
        throw new Error(data.message || 'Failed to update status.');
      }
      setProfileTarget((prev) => (prev && prev.id === resRecord.id ? null : prev));
      setNotice(data.message || 'Status updated.');
      await fetchReservations(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveCustomerRating(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ratingTarget) return;

    setSubmitting(true);
    setSubmitLabel('Saving customer rating...');
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/reservations/${ratingTarget.id}/rate-customer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          customer_rating: ratingStars,
          rating_notes: ratingNotesInput.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save customer rating.');
      }
      setRatingTarget(null);
      setNotice(data.message || 'Customer rating saved.');
      await fetchReservations(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Rating failed.');
    } finally {
      setSubmitting(false);
    }
  }

  const filteredGuestLeads = guestPromoLeads.filter((g) => {
    if (guestAttendanceFilter !== 'all' && g.last_attendance !== guestAttendanceFilter) {
      return false;
    }
    const minR = Number(guestMinRating || 0);
    if (minR > 0 && Number(g.last_rating || 0) < minR) {
      return false;
    }
    if (guestSearch.trim()) {
      const q = guestSearch.trim().toLowerCase();
      const hay = `${g.name} ${g.email || ''} ${g.phone}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function handleExportGuestCsv() {
    const headers = ['Name', 'Email', 'Phone', 'Source', 'Visits', 'Last Attendance', 'Last Rating'];
    const rows = filteredGuestLeads.map((g) => [
      g.name,
      g.email || '',
      g.phone,
      g.source,
      String(g.visits_count || 1),
      g.last_attendance || 'pending',
      g.last_rating != null ? String(g.last_rating) : '',
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `guest-promo-contacts-branch-${selectedBranchId || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const filteredCatalog = menuItems.filter((mi) => {
    if (menuTypeFilter !== 'all' && (mi.item_type || 'single') !== menuTypeFilter) {
      return false;
    }
    if (
      selectedCategoryId !== 'all' &&
      String(mi.branch_category_id ?? '') !== selectedCategoryId
    ) {
      return false;
    }
    if (
      menuSearch.trim() &&
      !mi.name.toLowerCase().includes(menuSearch.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const preorderGrandTotalLkr = preorderLines.reduce((sum, line) => {
    const addonsSum = line.addons.reduce((a, o) => a + o.price_lkr, 0);
    return sum + (line.unit_price_lkr + addonsSum) * line.quantity;
  }, 0);

  const preorderSavingsLkr = preorderLines.reduce((sum, line) => {
    const diff = Math.max(0, line.original_unit_price_lkr - line.unit_price_lkr);
    return sum + diff * line.quantity;
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Real-Time Branch Dining, Pickup &amp; Pre-Orders
            </span>
            {lastSyncedAt && (
              <span className="px-2 py-0.5 rounded-full bg-green-50 text-[#0F7626] text-[10px] font-bold">
                ● Live ({lastSyncedAt})
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
              {supportsBooking ? '✓ Table Booking' : '✕ No Table Booking'} •{' '}
              {supportsPickup ? '✓ Pickup (No Table)' : '✕ No Pickup'}
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            {activeBranch.name} • Reservations ({pagination.total})
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Support table bookings or no-table pickup reservations when pickup is enabled, view customer profiles before confirming, create orders with direct order detail links, and lock completed/cancelled statuses unless branch manager (50/51).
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
            href="/admin/orders"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-[#0F7626] text-xs font-extrabold text-slate-800"
          >
            Orders Section →
          </Link>

          <Link
            href="/admin/tables"
            className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-[#0F7626] text-xs font-extrabold text-slate-800"
          >
            Manage Tables &amp; QR →
          </Link>

          {reservationPageUrl && (
            <a
              href={reservationPageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl border border-slate-300 hover:border-[#0F7626] text-xs font-extrabold text-slate-800"
            >
              Public Booking Page ↗
            </a>
          )}

          {canEdit && (
            <button
              type="button"
              onClick={openNewReservationModal}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
            >
              + New Reservation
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

      {/* Main View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveView('reservations')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              activeView === 'reservations'
                ? 'bg-[#0F7626] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Reservations ({pagination.total})
          </button>
          <button
            type="button"
            onClick={() => setActiveView('guest_promos')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
              activeView === 'guest_promos'
                ? 'bg-[#0F7626] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            Guest Promo Contacts ({guestPromoLeads.length})
          </button>
        </div>

        {activeView === 'reservations' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Search code, name, phone, email..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white w-56"
            />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-semibold"
            />
            <select
              value={perPage}
              onChange={(e) => {
                setPerPage(Number(e.target.value));
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
            >
              <option value={15}>15 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
              <option value={100}>100 / page</option>
            </select>
            {(dateFilter || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setDateFilter('');
                  setSearchQuery('');
                  setPage(1);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-100 font-bold text-slate-700 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : activeView === 'guest_promos' ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Unregistered Guest Promotion List ({filteredGuestLeads.length})
              </h3>
              <p className="text-xs text-slate-500">
                Guests who booked without an existing registered user account are stored here for future promotions.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportGuestCsv}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
            >
              Export CSV for Promotions
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              placeholder="Search guest name, email, phone..."
              value={guestSearch}
              onChange={(e) => setGuestSearch(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white w-60"
            />
            {(['all', 'came', 'no_show'] as const).map((att) => (
              <button
                key={att}
                type="button"
                onClick={() => setGuestAttendanceFilter(att)}
                className={`px-3 py-1.5 rounded-xl font-extrabold capitalize cursor-pointer ${
                  guestAttendanceFilter === att
                    ? 'bg-[#0F7626] text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {att === 'all' ? 'All Attendance' : att === 'came' ? 'Seated (Came)' : 'No-Show'}
              </button>
            ))}
            <select
              value={guestMinRating}
              onChange={(e) => setGuestMinRating(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-bold"
            >
              <option value="0">Any Rating</option>
              <option value="3">★ 3+ Rating</option>
              <option value="4">★ 4+ Rating</option>
              <option value="5">★ 5 Rating Only</option>
            </select>
          </div>

          {filteredGuestLeads.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              No guest promotion records match your current filters.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 px-3 font-extrabold">Guest Name</th>
                    <th className="py-2.5 px-3 font-extrabold">Email</th>
                    <th className="py-2.5 px-3 font-extrabold">Phone</th>
                    <th className="py-2.5 px-3 font-extrabold">Visits</th>
                    <th className="py-2.5 px-3 font-extrabold">Attendance</th>
                    <th className="py-2.5 px-3 font-extrabold">Last Rating</th>
                    <th className="py-2.5 px-3 font-extrabold">Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredGuestLeads.map((g) => (
                    <tr key={g.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{g.name}</td>
                      <td className="py-2.5 px-3 text-slate-700">{g.email || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-700">{g.phone}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{g.visits_count}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            g.last_attendance === 'came'
                              ? 'bg-green-100 text-[#0F7626]'
                              : g.last_attendance === 'no_show'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {g.last_attendance === 'came'
                            ? 'seated (came)'
                            : g.last_attendance || 'pending'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold text-amber-700">
                        {g.last_rating != null ? `★ ${g.last_rating}/5` : 'Unrated'}
                      </td>
                      <td className="py-2.5 px-3 uppercase text-[10px] font-bold text-slate-500">
                        {g.source}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Status Filter Pills (Pending active by default) */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                'pending',
                'confirmed',
                'seated',
                'completed',
                'cancelled',
                'no-show-cancelled',
                'all',
              ] as const
            ).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'bg-[#0F7626] text-white'
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {reservations.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
              <p className="text-sm font-extrabold text-slate-800">No reservations found</p>
              <p className="text-xs text-slate-500">
                Try switching status tabs or clearing your date/search filters.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {reservations.map((res) => {
                const rateAllowed = canRateReservation(res);
                const addAllowed = canAddItemsToReservation(res);
                const statusLocked = isStatusLockedForUser(res, isBranchManager);
                const hasOrder = Boolean(res.order_id || res.order_code);
                const isNoTablePickup =
                  res.reservation_type === 'pickup_without_table' || !res.branch_table_id;

                return (
                  <div
                    key={res.id}
                    className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold">
                          {res.reservation_code}
                        </span>
                        <span className="text-xs font-extrabold text-[#0F7626]">
                          {res.reservation_date} at {res.reservation_time}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                          {isNoTablePickup
                            ? 'Pickup (No Table)'
                            : res.assigned_table_number
                              ? `Table ${res.assigned_table_number} (${res.assigned_table_area || ''})`
                              : 'Table Booking (Unassigned)'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            res.status === 'no-show-cancelled' || res.status === 'cancelled'
                              ? 'bg-red-100 text-red-700'
                              : res.status === 'seated'
                                ? 'bg-green-100 text-[#0F7626]'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {res.status}
                        </span>

                        {LOCKED_STATUSES.includes(res.status) && !isBranchManager && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-extrabold">
                            🔒 Locked (Manager 50/51 Only)
                          </span>
                        )}

                        {res.is_registered_user ? (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-extrabold">
                            Registered User #{res.user_id}
                            {res.customer_rating_avg != null
                              ? ` • Avg ★ ${Number(res.customer_rating_avg).toFixed(1)} (${res.customer_rating_count ?? 1})`
                              : ' • No Prior Ratings'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-extrabold">
                            Guest Customer (Promo List)
                          </span>
                        )}

                        {res.customer_rating != null && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-extrabold">
                            Rated: ★ {res.customer_rating}/5
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900">
                        {res.customer_name} • {res.customer_phone}
                        {res.customer_email ? ` • ${res.customer_email}` : ''}
                        {!isNoTablePickup ? ` (${res.party_size} Guests)` : ' (Pickup Order)'}
                      </h4>

                      {res.special_notes && (
                        <p className="text-xs text-slate-600">Note: {res.special_notes}</p>
                      )}

                      {res.rating_notes && (
                        <p className="text-[11px] text-amber-800 bg-amber-50/80 px-2.5 py-1 rounded-xl inline-block">
                          Rating Note: {res.rating_notes}
                        </p>
                      )}

                      {res.items && res.items.length > 0 && (
                        <div className="pt-1 flex flex-wrap gap-1.5">
                          {res.items.map((item) => (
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
                          <span className="px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold">
                            Order Total: {formatLkr(res.preorder_total_lkr)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-start lg:items-end gap-2 text-xs shrink-0">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setProfileTarget(res)}
                          className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-extrabold cursor-pointer"
                        >
                          👤 Customer Profile
                        </button>

                        {canEdit && addAllowed && (
                          <button
                            type="button"
                            onClick={() => openAddItemsModal(res)}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:border-[#0F7626] text-slate-900 font-extrabold cursor-pointer"
                          >
                            + Add Items
                          </button>
                        )}

                        {canEdit && !hasOrder && (
                          <button
                            type="button"
                            onClick={() => void handleMakeOrder(res)}
                            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold cursor-pointer"
                          >
                            + Make Order
                          </button>
                        )}

                        {hasOrder && (
                          <Link
                            href={getOrderDetailsHref(res)}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:border-[#0F7626] text-slate-900 font-extrabold"
                          >
                            Order Details →
                          </Link>
                        )}

                        {canEdit && rateAllowed && (
                          <button
                            type="button"
                            onClick={() => openCustomerRatingModal(res)}
                            className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold cursor-pointer"
                          >
                            ★ Rate Customer
                          </button>
                        )}
                      </div>

                      {canEdit && (
                        <div className="flex flex-wrap gap-1.5">
                          {(
                            [
                              'confirmed',
                              'seated',
                              'completed',
                              'cancelled',
                              'no-show-cancelled',
                            ] as const
                          )
                            .filter((st) => !(st === 'confirmed' && res.status === 'confirmed'))
                            .map((st) => {
                              const disabled = res.status === st || statusLocked;
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={disabled}
                                  title={
                                    statusLocked
                                      ? 'Only branch manager (50/51) can change status after completed or cancelled'
                                      : undefined
                                  }
                                  onClick={() => void handleStatusUpdate(res, st)}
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
                  </div>
                );
              })}

              {/* Laravel Pagination Controls */}
              <div className="bg-white rounded-3xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <span className="text-slate-600 font-semibold">
                  Showing{' '}
                  <strong className="text-slate-900">{pagination.from ?? 0}</strong> to{' '}
                  <strong className="text-slate-900">{pagination.to ?? 0}</strong> of{' '}
                  <strong className="text-slate-900">{pagination.total}</strong> reservations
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
        </>
      )}

      {/* Separate Customer Profile Modal Before Confirming */}
      <CustomerProfileModal
        reservation={profileTarget}
        canEdit={canEdit}
        canUnlockTerminalStatus={isBranchManager}
        onClose={() => setProfileTarget(null)}
        onStatusChange={handleStatusUpdate}
      />

      {/* Separate Add Menu Items Modal */}
      <AddReservationItemsModal
        reservation={addItemsTarget}
        categories={categories}
        menuItems={menuItems}
        branchWideDiscount={branchWideDiscount}
        submitting={submitting}
        onClose={() => setAddItemsTarget(null)}
        onSubmitItems={handleSubmitAddedItems}
      />

      {/* Customer Rating Modal (After Complete or Cancel / No-Show-Cancelled) */}
      {ratingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                Rate Customer • {ratingTarget.customer_name}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setRatingTarget(null)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCustomerRating} className="p-6 space-y-4 text-xs">
              <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-800">
                    {ratingTarget.is_registered_user
                      ? `Registered User (#${ratingTarget.user_id})`
                      : 'Guest Customer (Not in Users Table)'}
                  </span>
                  {ratingTarget.is_registered_user && ratingTarget.customer_rating_avg != null ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[10px]">
                      User Avg: ★ {Number(ratingTarget.customer_rating_avg).toFixed(1)} (
                      {ratingTarget.customer_rating_count ?? 1} reviews)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px]">
                      {ratingTarget.is_registered_user ? 'First Rating' : 'Guest Only'}
                    </span>
                  )}
                </div>
                <div>
                  Booking Status:{' '}
                  <span className="font-extrabold uppercase">{ratingTarget.status}</span> •{' '}
                  {ratingTarget.customer_phone}
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1.5">
                  Customer Rating (1 to 5)
                </label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingStars(star)}
                      className={`flex-1 py-2.5 rounded-xl border font-extrabold cursor-pointer ${
                        ratingStars === star
                          ? 'border-amber-500 bg-amber-500 text-white'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      ★ {star}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Behavior / Punctuality Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Smooth dining experience / No-show without notice / Cancelled late..."
                  value={ratingNotesInput}
                  onChange={(e) => setRatingNotesInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setRatingTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  Save Rating
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Reservation + Advanced Food Pre-Order Modal */}
      {resModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
          <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                New Reservation &amp; Food Pre-Order (LKR)
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setResModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleCreateReservation}
              className="p-6 space-y-4 text-xs max-h-[84vh] overflow-y-auto"
            >
              {/* Mode Switcher based on Branch supports_booking & supports_pickup */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold text-slate-900 block">
                    Reservation Type
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {supportsBooking && supportsPickup
                      ? 'Branch supports both table reservations and pickup food reservations without a table.'
                      : supportsPickup
                        ? 'Branch supports pickup food reservations without a table.'
                        : 'Branch supports table reservations.'}
                  </span>
                </div>

                <div className="flex gap-2">
                  {supportsBooking && (
                    <button
                      type="button"
                      onClick={() => setReservationType('table')}
                      className={`px-3.5 py-2 rounded-xl font-extrabold cursor-pointer ${
                        reservationType === 'table'
                          ? 'bg-[#0F7626] text-white'
                          : 'bg-white border border-slate-300 text-slate-700'
                      }`}
                    >
                      🪑 Table Reservation
                    </button>
                  )}

                  {supportsPickup && (
                    <button
                      type="button"
                      onClick={() => {
                        setReservationType('pickup_without_table');
                        setResTableId('');
                      }}
                      className={`px-3.5 py-2 rounded-xl font-extrabold cursor-pointer ${
                        reservationType === 'pickup_without_table'
                          ? 'bg-[#0F7626] text-white'
                          : 'bg-white border border-slate-300 text-slate-700'
                      }`}
                    >
                      🛍️ Reserve Food (No Table)
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={resCustomerName}
                    onChange={(e) => setResCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={resCustomerPhone}
                    onChange={(e) => setResCustomerPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Customer Email
                  </label>
                  <input
                    type="email"
                    placeholder="customer@example.com"
                    value={resCustomerEmail}
                    onChange={(e) => setResCustomerEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                {reservationType === 'table' ? (
                  <>
                    <div className="sm:col-span-2">
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Select Table
                      </label>
                      <select
                        value={resTableId}
                        onChange={(e) => setResTableId(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                      >
                        <option value="">Auto-assign later</option>
                        {tables.map((t) => (
                          <option key={t.id} value={String(t.id)}>
                            Table {t.table_number} • {t.area} ({t.min_capacity}–{t.capacity} seats)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Guests *
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="50"
                        required
                        value={resPartySize}
                        onChange={(e) => setResPartySize(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                      />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-3 flex items-center px-4 py-2.5 rounded-xl bg-green-50 border border-green-200 text-[#0F7626] font-bold">
                    No table required — food reserved for pickup at this branch.
                  </div>
                )}

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={resDate}
                    onChange={(e) => setResDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    {reservationType === 'pickup_without_table' ? 'Pickup Time *' : 'Time *'}
                  </label>
                  <input
                    type="time"
                    required
                    value={resTime}
                    onChange={(e) => setResTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Special Notes
                  </label>
                  <input
                    type="text"
                    placeholder="Pickup instructions, seating request..."
                    value={resNotes}
                    onChange={(e) => setResNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {/* Advanced Food Pre-Order Builder */}
              {menuItems.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-extrabold text-slate-900 block">
                        Pre-Order Food &amp; Combos{' '}
                        {reservationType === 'pickup_without_table' ? '(Pickup)' : '(Optional)'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Inspect dish details, check active branch discounts, and customize add-on options in LKR.
                      </span>
                    </div>

                    <div className="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
                      {(
                        [
                          { key: 'all', label: 'All Items' },
                          { key: 'single', label: 'Single Items' },
                          { key: 'combo', label: 'Combos' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.key}
                          type="button"
                          onClick={() => setMenuTypeFilter(t.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                            menuTypeFilter === t.key
                              ? 'bg-[#0F7626] text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {branchWideDiscount && (
                    <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between text-[11px]">
                      <span className="font-extrabold text-rose-800">
                        Active Branch Offer: {branchWideDiscount.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white font-extrabold text-[10px]">
                        {branchWideDiscount.discount_type === 'percentage'
                          ? `${branchWideDiscount.discount_value}% OFF`
                          : `Rs. ${branchWideDiscount.discount_value} OFF`}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="flex gap-1.5 overflow-x-auto pb-1 flex-1">
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId('all')}
                        className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                          selectedCategoryId === 'all'
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        All Categories
                      </button>
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategoryId(String(cat.id))}
                          className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                            selectedCategoryId === String(cat.id)
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700'
                          }`}
                        >
                          {cat.name}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      placeholder="Search dish or combo..."
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs sm:w-48"
                    />
                  </div>

                  {detailInspectItem && (
                    <div className="bg-white border-2 border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                detailInspectItem.item_type === 'combo'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {detailInspectItem.item_type === 'combo' ? 'Combo Meal' : 'Single Dish'}
                            </span>
                            {detailInspectItem.dietary_type && (
                              <span className="px-2 py-0.5 rounded bg-green-100 text-[#0F7626] text-[10px] font-extrabold uppercase">
                                {detailInspectItem.dietary_type}
                              </span>
                            )}
                            {detailInspectItem.discount_badge && (
                              <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                                {detailInspectItem.discount_badge}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900 mt-1">
                            {detailInspectItem.name}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailInspectItem(null)}
                          className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          ✕ Close
                        </button>
                      </div>

                      {detailInspectItem.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {detailInspectItem.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-xs">
                        <div>
                          <span className="font-extrabold text-[#0F7626] text-sm">
                            {formatLkr(getEffectiveItemPrice(detailInspectItem))}
                          </span>
                          {detailInspectItem.discount_badge && (
                            <span className="ml-2 line-through text-slate-400 font-semibold">
                              {formatLkr(getOriginalItemPrice(detailInspectItem))}
                            </span>
                          )}
                        </div>
                      </div>

                      {detailInspectItem.combo_items && detailInspectItem.combo_items.length > 0 && (
                        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5">
                          <span className="text-[11px] font-extrabold text-amber-900 block mb-1">
                            Included in this Combo:
                          </span>
                          <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-0.5">
                            {detailInspectItem.combo_items.map((ci) => (
                              <li key={ci.id}>
                                {ci.quantity || 1}x {ci.name}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {detailInspectItem.addon_groups && detailInspectItem.addon_groups.length > 0 && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5">
                          <span className="text-[11px] font-extrabold text-slate-800 block">
                            Available Add-On Options:
                          </span>
                          {detailInspectItem.addon_groups.map((grp) => (
                            <div key={grp.id} className="text-[11px] text-slate-700">
                              <span className="font-bold">{grp.name}:</span>{' '}
                              {(grp.options || [])
                                .map((o) => {
                                  const p = Number(o.price_lkr ?? o.price ?? 0);
                                  return p > 0 ? `${o.name} (+${formatLkr(p)})` : o.name;
                                })
                                .join(', ')}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setDetailInspectItem(null)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 text-slate-700 font-bold cursor-pointer"
                        >
                          Back to Menu
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAddMenuItemClick(detailInspectItem)}
                          className="px-4 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                        >
                          {detailInspectItem.addon_groups &&
                          detailInspectItem.addon_groups.length > 0
                            ? 'Customize Add-Ons +'
                            : '+ Add to Pre-Order'}
                        </button>
                      </div>
                    </div>
                  )}

                  {customizingItem && (
                    <div className="bg-white border-2 border-[#0F7626] rounded-2xl p-4 space-y-3 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-green-100 text-[#0F7626] text-[10px] font-extrabold uppercase">
                              Customize {customizingItem.item_type === 'combo' ? 'Combo' : 'Item'}
                            </span>
                            {customizingItem.discount_badge && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                                {customizingItem.discount_badge}
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-extrabold text-slate-900 mt-1">
                            {customizingItem.name} • {formatLkr(getEffectiveItemPrice(customizingItem))}
                            {customizingItem.discount_badge && (
                              <span className="ml-2 text-xs line-through text-slate-400 font-semibold">
                                {formatLkr(getOriginalItemPrice(customizingItem))}
                              </span>
                            )}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCustomizingItem(null)}
                          className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                        >
                          ✕ Cancel
                        </button>
                      </div>

                      {addonValidationError && (
                        <p className="text-[11px] font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-xl">
                          {addonValidationError}
                        </p>
                      )}

                      <div className="space-y-3 max-h-52 overflow-y-auto pr-1">
                        {(customizingItem.addon_groups || []).map((grp) => {
                          const isSingle =
                            grp.selection_type === 'single' || Number(grp.max_select) === 1;
                          return (
                            <div
                              key={grp.id}
                              className="border border-slate-200 rounded-xl p-2.5 space-y-1.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-slate-800 text-xs">
                                  {grp.name}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500">
                                  {grp.is_required ? 'Required' : 'Optional'} •{' '}
                                  {isSingle ? 'Choose 1' : 'Multi-select'}
                                </span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {(grp.options || []).map((opt) => {
                                  const checked = draftAddonIds.includes(Number(opt.id));
                                  const optPrice = Number(opt.price_lkr ?? opt.price ?? 0);
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => toggleDraftAddon(grp, Number(opt.id))}
                                      className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between text-[11px] cursor-pointer ${
                                        checked
                                          ? 'border-[#0F7626] bg-green-50 font-extrabold text-[#0F7626]'
                                          : 'border-slate-200 bg-white text-slate-700'
                                      }`}
                                    >
                                      <span>{opt.name}</span>
                                      <span>
                                        {optPrice > 0 ? `+${formatLkr(optPrice)}` : 'Free'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-700">Qty:</span>
                          <button
                            type="button"
                            onClick={() => setDraftLineQty((q) => Math.max(1, q - 1))}
                            className="w-7 h-7 rounded-lg border border-slate-300 font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="w-6 text-center font-extrabold">{draftLineQty}</span>
                          <button
                            type="button"
                            onClick={() => setDraftLineQty((q) => q + 1)}
                            className="w-7 h-7 rounded-lg bg-[#0F7626] text-white font-bold cursor-pointer"
                          >
                            +
                          </button>
                          <input
                            type="text"
                            placeholder="Kitchen note (e.g. Less spicy)"
                            value={draftLineNotes}
                            onChange={(e) => setDraftLineNotes(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-300 text-[11px] w-44"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={confirmCustomizedLine}
                          className="px-4 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold text-xs cursor-pointer"
                        >
                          Add to Pre-Order
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                    {filteredCatalog.map((mi) => {
                      const hasAddons =
                        Array.isArray(mi.addon_groups) && mi.addon_groups.length > 0;
                      const effPrice = getEffectiveItemPrice(mi);
                      const origPrice = getOriginalItemPrice(mi);
                      return (
                        <div
                          key={mi.id}
                          className="bg-white border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                                  mi.item_type === 'combo'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {mi.item_type === 'combo' ? 'Combo' : 'Single'}
                              </span>
                              {mi.discount_badge && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-extrabold">
                                  {mi.discount_badge}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomizingItem(null);
                                  setDetailInspectItem(mi);
                                }}
                                className="font-bold text-slate-900 hover:text-[#0F7626] hover:underline truncate text-left cursor-pointer"
                              >
                                {mi.name}
                              </button>
                            </div>
                            <div className="text-[11px] font-extrabold text-[#0F7626] mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{formatLkr(effPrice)}</span>
                              {mi.discount_badge && (
                                <span className="line-through text-[10px] text-slate-400 font-semibold">
                                  {formatLkr(origPrice)}
                                </span>
                              )}
                              {hasAddons && (
                                <span className="text-[10px] font-semibold text-slate-400">
                                  • Add-ons
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setCustomizingItem(null);
                                setDetailInspectItem(mi);
                              }}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-300 hover:border-slate-800 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              Details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddMenuItemClick(mi)}
                              className="px-3 py-1.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              {hasAddons ? 'Customize +' : '+ Add'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {preorderLines.length > 0 && (
                    <div className="bg-white border border-green-200 rounded-2xl p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold uppercase text-[#0F7626]">
                          Selected Pre-Order Items ({preorderLines.length})
                        </span>
                        <div className="flex items-center gap-2">
                          {preorderSavingsLkr > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold">
                              Saved {formatLkr(preorderSavingsLkr)}
                            </span>
                          )}
                          <span className="text-xs font-extrabold text-slate-900">
                            Total: {formatLkr(preorderGrandTotalLkr)}
                          </span>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {preorderLines.map((line) => {
                          const addonsSum = line.addons.reduce((s, a) => s + a.price_lkr, 0);
                          const lineTotal = (line.unit_price_lkr + addonsSum) * line.quantity;
                          return (
                            <div
                              key={line.uid}
                              className="py-2 flex items-start justify-between gap-2"
                            >
                              <div className="text-[11px]">
                                <span className="font-extrabold text-slate-900">
                                  {line.quantity}x {line.name}
                                </span>
                                {line.discount_badge && (
                                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-extrabold">
                                    {line.discount_badge}
                                  </span>
                                )}
                                <span className="ml-2 font-bold text-[#0F7626]">
                                  {formatLkr(lineTotal)}
                                </span>
                                {line.addons.length > 0 && (
                                  <p className="text-[10px] text-slate-500">
                                    Add-ons:{' '}
                                    {line.addons
                                      .map((a) => `${a.name} (+${formatLkr(a.price_lkr)})`)
                                      .join(', ')}
                                  </p>
                                )}
                                {line.notes && (
                                  <p className="text-[10px] text-amber-700">Note: {line.notes}</p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setPreorderLines((prev) =>
                                    prev.filter((item) => item.uid !== line.uid)
                                  )
                                }
                                className="text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setResModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  {reservationType === 'pickup_without_table'
                    ? 'Confirm Pickup Reservation'
                    : 'Confirm Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}