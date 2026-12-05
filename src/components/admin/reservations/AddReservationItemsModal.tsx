'use client';

import React, { useState } from 'react';
import {
  formatLkr,
  type BranchAddonGroup,
  type BranchCategoryOption,
  type BranchMenuChoice,
  type BranchWideDiscount,
  type PreorderCartLine,
  type TableReservationRecord,
} from './types';

interface AddReservationItemsModalProps {
  reservation: TableReservationRecord | null;
  categories: BranchCategoryOption[];
  menuItems: BranchMenuChoice[];
  branchWideDiscount: BranchWideDiscount | null;
  submitting: boolean;
  onClose: () => void;
  onSubmitItems: (
    reservationId: number | string,
    lines: PreorderCartLine[]
  ) => Promise<void> | void;
}

export default function AddReservationItemsModal({
  reservation,
  categories,
  menuItems,
  branchWideDiscount,
  submitting,
  onClose,
  onSubmitItems,
}: AddReservationItemsModalProps) {
  const [menuTypeFilter, setMenuTypeFilter] = useState<'all' | 'single' | 'combo'>('all');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [menuSearch, setMenuSearch] = useState<string>('');
  const [lines, setLines] = useState<PreorderCartLine[]>([]);

  const [detailInspectItem, setDetailInspectItem] = useState<BranchMenuChoice | null>(null);
  const [customizingItem, setCustomizingItem] = useState<BranchMenuChoice | null>(null);
  const [draftAddonIds, setDraftAddonIds] = useState<number[]>([]);
  const [draftLineQty, setDraftLineQty] = useState<number>(1);
  const [draftLineNotes, setDraftLineNotes] = useState<string>('');
  const [addonValidationError, setAddonValidationError] = useState<string | null>(null);

  if (!reservation) return null;

  const getEffectivePrice = (item: BranchMenuChoice) =>
    Number(item.effective_price_lkr ?? item.price ?? 0);
  const getOriginalPrice = (item: BranchMenuChoice) =>
    Number(item.original_price_lkr ?? item.price ?? 0);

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

    const effPrice = getEffectivePrice(item);
    const origPrice = getOriginalPrice(item);

    setLines((prev) => {
      const idx = prev.findIndex(
        (l) => l.branch_menu_item_id === Number(item.id) && l.addons.length === 0 && !l.notes
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: copy[idx].quantity + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          uid: `add-${item.id}-${Date.now()}`,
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

    setLines((prev) => [
      ...prev,
      {
        uid: `add-${customizingItem.id}-${Date.now()}`,
        branch_menu_item_id: Number(customizingItem.id),
        name: customizingItem.name,
        item_type: customizingItem.item_type || 'single',
        original_unit_price_lkr: getOriginalPrice(customizingItem),
        unit_price_lkr: getEffectivePrice(customizingItem),
        discount_badge: customizingItem.discount_badge || null,
        addons: chosenAddons,
        quantity: draftLineQty,
        notes: draftLineNotes.trim(),
      },
    ]);

    setCustomizingItem(null);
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

  const addedTotalLkr = lines.reduce((sum, line) => {
    const addonsSum = line.addons.reduce((a, o) => a + o.price_lkr, 0);
    return sum + (line.unit_price_lkr + addonsSum) * line.quantity;
  }, 0);

  const addedSavingsLkr = lines.reduce((sum, line) => {
    const diff = Math.max(0, line.original_unit_price_lkr - line.unit_price_lkr);
    return sum + diff * line.quantity;
  }, 0);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reservation || lines.length === 0) return;
    await onSubmitItems(reservation.id, lines);
    setLines([]);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
        <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
          <h3 className="text-sm font-extrabold">
            Add Menu Items • {reservation.reservation_code} ({reservation.customer_name})
          </h3>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs max-h-[84vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              Inspect dish details, check active branch discounts, and customize add-ons in LKR.
            </span>

            <div className="flex gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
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
                    : 'bg-slate-100 text-slate-700'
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
                      : 'bg-slate-100 text-slate-700'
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
            <div className="bg-slate-50 border-2 border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-extrabold text-slate-900">{detailInspectItem.name}</h4>
                  <p className="text-xs font-extrabold text-[#0F7626]">
                    {formatLkr(getEffectivePrice(detailInspectItem))}
                    {detailInspectItem.discount_badge && (
                      <span className="ml-2 line-through text-slate-400 font-semibold">
                        {formatLkr(getOriginalPrice(detailInspectItem))}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailInspectItem(null)}
                  className="text-xs font-bold text-slate-500 cursor-pointer"
                >
                  ✕ Close
                </button>
              </div>
              {detailInspectItem.description && (
                <p className="text-xs text-slate-600">{detailInspectItem.description}</p>
              )}
              {detailInspectItem.combo_items && detailInspectItem.combo_items.length > 0 && (
                <ul className="list-disc list-inside text-[11px] text-slate-700">
                  {detailInspectItem.combo_items.map((ci) => (
                    <li key={ci.id}>
                      {ci.quantity || 1}x {ci.name}
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleAddMenuItemClick(detailInspectItem)}
                  className="px-4 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  {detailInspectItem.addon_groups && detailInspectItem.addon_groups.length > 0
                    ? 'Customize Add-Ons +'
                    : '+ Add Item'}
                </button>
              </div>
            </div>
          )}

          {customizingItem && (
            <div className="bg-slate-50 border-2 border-[#0F7626] rounded-2xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-extrabold text-slate-900">
                  Customize {customizingItem.name} • {formatLkr(getEffectivePrice(customizingItem))}
                </h4>
                <button
                  type="button"
                  onClick={() => setCustomizingItem(null)}
                  className="text-xs font-bold text-slate-500 cursor-pointer"
                >
                  ✕ Cancel
                </button>
              </div>

              {addonValidationError && (
                <p className="text-[11px] font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-xl">
                  {addonValidationError}
                </p>
              )}

              <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
                {(customizingItem.addon_groups || []).map((grp) => {
                  const isSingle =
                    grp.selection_type === 'single' || Number(grp.max_select) === 1;
                  return (
                    <div key={grp.id} className="border border-slate-200 bg-white rounded-xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-slate-800 text-xs">{grp.name}</span>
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
                              <span>{optPrice > 0 ? `+${formatLkr(optPrice)}` : 'Free'}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftLineQty((q) => Math.max(1, q - 1))}
                    className="w-7 h-7 rounded-lg border border-slate-300 bg-white font-bold cursor-pointer"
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
                    placeholder="Kitchen note..."
                    value={draftLineNotes}
                    onChange={(e) => setDraftLineNotes(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-[11px] w-44"
                  />
                </div>
                <button
                  type="button"
                  onClick={confirmCustomizedLine}
                  className="px-4 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold text-xs cursor-pointer"
                >
                  Add Item
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
            {filteredCatalog.map((mi) => {
              const hasAddons = Array.isArray(mi.addon_groups) && mi.addon_groups.length > 0;
              const effPrice = getEffectivePrice(mi);
              const origPrice = getOriginalPrice(mi);
              return (
                <div
                  key={mi.id}
                  className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                          mi.item_type === 'combo'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-white text-slate-700 border border-slate-200'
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
                        <span className="text-[10px] font-semibold text-slate-400">• Add-ons</span>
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
                      className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-[11px] font-bold cursor-pointer"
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

          {lines.length > 0 && (
            <div className="bg-green-50/60 border border-green-200 rounded-2xl p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase text-[#0F7626]">
                  Items to Add ({lines.length})
                </span>
                <div className="flex items-center gap-2">
                  {addedSavingsLkr > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold">
                      Saved {formatLkr(addedSavingsLkr)}
                    </span>
                  )}
                  <span className="text-xs font-extrabold text-slate-900">
                    Added Total: {formatLkr(addedTotalLkr)}
                  </span>
                </div>
              </div>

              <div className="divide-y divide-green-100">
                {lines.map((line) => {
                  const addonsSum = line.addons.reduce((s, a) => s + a.price_lkr, 0);
                  const lineTotal = (line.unit_price_lkr + addonsSum) * line.quantity;
                  return (
                    <div key={line.uid} className="py-1.5 flex items-start justify-between gap-2">
                      <div className="text-[11px]">
                        <span className="font-extrabold text-slate-900">
                          {line.quantity}x {line.name}
                        </span>
                        <span className="ml-2 font-bold text-[#0F7626]">{formatLkr(lineTotal)}</span>
                        {line.addons.length > 0 && (
                          <p className="text-[10px] text-slate-600">
                            Add-ons: {line.addons.map((a) => `${a.name} (+${formatLkr(a.price_lkr)})`).join(', ')}
                          </p>
                        )}
                        {line.notes && (
                          <p className="text-[10px] text-amber-700">Note: {line.notes}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((item) => item.uid !== line.uid))}
                        className="text-[11px] font-bold text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={lines.length === 0 || submitting}
              className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer disabled:opacity-40"
            >
              Save Items to Order
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}