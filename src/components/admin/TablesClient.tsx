'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import ConfirmDialog, {
  SubmittingBlurOverlay,
  type ConfirmDialogConfig,
} from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

interface BranchOption {
  id: number | string;
  name: string;
  slug?: string;
}

interface BranchTableRecord {
  id: number | string;
  table_number: string;
  name?: string | null;
  area: string;
  min_capacity: number;
  capacity: number;
  seating_material?: string | null;
  lighting_condition?: string | null;
  qr_token: string;
  qr_url?: string;
  is_reservable_online?: boolean | number;
  status: 'available' | 'occupied' | 'reserved' | 'inactive';
}

const AREA_PRESETS = [
  'Indoor AC Hall',
  'Outdoor Garden',
  'Rooftop Terrace',
  'Private VIP Room',
  'Window Side',
  'Courtyard Patio',
];

const SEATING_PRESETS = [
  'Cushioned Booth / Sofa',
  'Solid Wood Chairs',
  'Rattan / Outdoor Patio',
  'Leather Armchairs',
  'High Bar Stools',
];

const LIGHTING_PRESETS = [
  'Warm Ambient / Dim',
  'Bright Natural Daylight',
  'Candlelit / Romantic',
  'Standard Indoor Lighting',
  'Evening Fairy Lights',
];

export default function TablesClient() {
  const [roleId, setRoleId] = useState<number>(25);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [activeBranchName, setActiveBranchName] = useState<string>('');

  const [tables, setTables] = useState<BranchTableRecord[]>([]);
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving...');
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Locked Table Add/Edit Modal
  const [tableModalOpen, setTableModalOpen] = useState<boolean>(false);
  const [editingTable, setEditingTable] = useState<BranchTableRecord | null>(null);
  const [tblNumber, setTblNumber] = useState('');
  const [tblName, setTblName] = useState('');
  const [tblArea, setTblArea] = useState('Indoor AC Hall');
  const [tblMinCap, setTblMinCap] = useState('1');
  const [tblCapacity, setTblCapacity] = useState('4');
  const [tblMaterial, setTblMaterial] = useState('Cushioned Booth / Sofa');
  const [tblLighting, setTblLighting] = useState('Warm Ambient / Dim');
  const [tblOnline, setTblOnline] = useState(true);
  const [tblStatus, setTblStatus] = useState<'available' | 'occupied' | 'reserved' | 'inactive'>('available');

  // Locked Printable QR Sticker Modal
  const [qrModalTable, setQrModalTable] = useState<BranchTableRecord | null>(null);
  const [qrStickerDataUrl, setQrStickerDataUrl] = useState<string>('');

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

  const fetchTables = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const qs = selectedBranchId
      ? `?branch_id=${encodeURIComponent(selectedBranchId)}`
      : '';

    try {
      const res = await fetch(`${API_URL}/tables-reservations${qs}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load branch tables.');
      }

      const list = Array.isArray(data.branches) ? data.branches : [];
      setBranches(list);
      if (!selectedBranchId && data.branch_id != null) {
        setSelectedBranchId(String(data.branch_id));
      }
      setActiveBranchName(data.active_branch?.name || '');
      setTables(Array.isArray(data.tables) ? data.tables : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch tables.');
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId]);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  // Generate high-res printable QR table card PNG
  useEffect(() => {
    if (!qrModalTable) {
      setQrStickerDataUrl('');
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const scanUrl =
          qrModalTable.qr_url ||
          `https://hungrymania.com/r/${selectedBranchId || 'branch'}/table/${qrModalTable.qr_token}`;

        const qrCanvas = document.createElement('canvas');
        await QRCode.toCanvas(qrCanvas, scanUrl, {
          width: 460,
          margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });

        const card = document.createElement('canvas');
        card.width = 640;
        card.height = 840;
        const ctx = card.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, card.width, card.height);

        ctx.fillStyle = '#0F7626';
        ctx.fillRect(0, 0, card.width, 125);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 30px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('HUNGRYMANIA', card.width / 2, 58);
        ctx.font = '600 18px sans-serif';
        ctx.fillText(activeBranchName || 'Scan for Menu & Table Ordering', card.width / 2, 95);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 46px sans-serif';
        ctx.fillText(`TABLE ${qrModalTable.table_number}`, card.width / 2, 195);

        ctx.fillStyle = '#475569';
        ctx.font = '600 20px sans-serif';
        ctx.fillText(
          `${qrModalTable.area} • ${qrModalTable.min_capacity}–${qrModalTable.capacity} Seats`,
          card.width / 2,
          232
        );

        ctx.drawImage(qrCanvas, (card.width - 460) / 2, 265, 460, 460);

        ctx.fillStyle = '#0F7626';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText('SCAN QR TO VIEW MENU & ORDER', card.width / 2, 770);

        ctx.fillStyle = '#64748b';
        ctx.font = '15px sans-serif';
        ctx.fillText(qrModalTable.qr_token, card.width / 2, 804);

        if (!cancelled) {
          setQrStickerDataUrl(card.toDataURL('image/png'));
        }
      } catch {
        // ignore QR canvas error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [qrModalTable, activeBranchName, selectedBranchId]);

  function openTableModal(existing?: BranchTableRecord) {
    setEditingTable(existing || null);
    setTblNumber(existing?.table_number || '');
    setTblName(existing?.name || '');
    setTblArea(existing?.area || 'Indoor AC Hall');
    setTblMinCap(String(existing?.min_capacity ?? 1));
    setTblCapacity(String(existing?.capacity ?? 4));
    setTblMaterial(existing?.seating_material || 'Cushioned Booth / Sofa');
    setTblLighting(existing?.lighting_condition || 'Warm Ambient / Dim');
    setTblOnline(existing ? Boolean(existing.is_reservable_online) : true);
    setTblStatus(existing?.status || 'available');
    setTableModalOpen(true);
  }

  async function executeSaveTable() {
    setConfirmConfig(null);
    setSubmitting(true);
    setSubmitLabel(editingTable ? 'Updating table...' : 'Creating table & QR code...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const url = editingTable
        ? `${API_URL}/tables/${editingTable.id}`
        : `${API_URL}/tables`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          table_number: tblNumber,
          name: tblName,
          area: tblArea,
          min_capacity: Number(tblMinCap),
          capacity: Number(tblCapacity),
          seating_material: tblMaterial,
          lighting_condition: tblLighting,
          is_reservable_online: tblOnline,
          status: tblStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save table.');
      }

      setTableModalOpen(false);
      setNotice(editingTable ? 'Table updated.' : 'Table created with QR code.');
      await fetchTables();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleTableSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (Number(tblCapacity) < Number(tblMinCap)) {
      setError('Max seating capacity must be greater than or equal to minimum seating capacity.');
      return;
    }

    if (editingTable) {
      setConfirmConfig({
        title: 'Confirm Table Update',
        description: 'Save changes to this branch table?',
        detailText: `Table ${tblNumber} • ${tblArea} (${tblMinCap}–${tblCapacity} seats)`,
        confirmLabel: 'Confirm & Update',
        variant: 'primary',
        onConfirm: executeSaveTable,
      });
    } else {
      void executeSaveTable();
    }
  }

  function requestDeleteTable(tbl: BranchTableRecord) {
    setConfirmConfig({
      title: 'Delete Branch Table?',
      description: 'Remove this table and deactivate its QR sticker?',
      detailText: `Table ${tbl.table_number} (${tbl.area})`,
      confirmLabel: 'Yes, Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Deleting table...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(`${API_URL}/tables/${tbl.id}`, {
            method: 'DELETE',
            headers: {
              Accept: 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
          });
          const data = await res.json();
          if (!res.ok || data.status === false) {
            throw new Error(data.message || 'Failed to delete table.');
          }
          setNotice('Table deleted.');
          await fetchTables();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  function downloadQrSticker() {
    if (!qrStickerDataUrl || !qrModalTable) return;
    const link = document.createElement('a');
    link.href = qrStickerDataUrl;
    link.download = `HungryMania-Table-${qrModalTable.table_number}-QR.png`;
    link.click();
  }

  function printQrSticker() {
    if (!qrStickerDataUrl || !qrModalTable) return;
    const win = window.open('', '_blank', 'width=700,height=900');
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Print Table ${qrModalTable.table_number} QR</title></head>
        <body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;">
          <img src="${qrStickerDataUrl}" style="width:360px;height:auto;border:1px solid #cbd5e1;border-radius:16px;" onload="window.print();window.close();" />
        </body>
      </html>
    `);
    win.document.close();
  }

  const distinctAreas = Array.from(new Set(tables.map((t) => t.area).filter(Boolean)));
  const visibleTables =
    areaFilter === 'all' ? tables : tables.filter((t) => t.area === areaFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
            Branch Floor Plan &amp; Printable QR Codes
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Manage Branch Tables ({tables.length})
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Configure seating capacity, table area, seating material, lighting conditions, and printable table QR stickers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isChainAdmin && branches.length > 0 && (
            <select
              value={selectedBranchId}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                setAreaFilter('all');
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
            Go to Live Reservations →
          </Link>

          {canEdit && (
            <button
              type="button"
              onClick={() => openTableModal()}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
            >
              + Add Table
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

      {/* Area Filter */}
      {distinctAreas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAreaFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
              areaFilter === 'all'
                ? 'bg-[#0F7626] text-white'
                : 'bg-white border border-slate-200 text-slate-700'
            }`}
          >
            All Areas ({tables.length})
          </button>
          {distinctAreas.map((area) => (
            <button
              key={area}
              type="button"
              onClick={() => setAreaFilter(area)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                areaFilter === area
                  ? 'bg-[#0F7626] text-white'
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              {area} ({tables.filter((t) => t.area === area).length})
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : visibleTables.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-2">
          <p className="text-sm font-extrabold text-slate-800">No tables added yet</p>
          <p className="text-xs text-slate-500">
            Click &ldquo;+ Add Table&rdquo; to create your first branch table and generate its printable QR sticker.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleTables.map((tbl) => (
            <div
              key={tbl.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase text-[#0F7626]">
                      {tbl.area}
                    </span>
                    <h3 className="text-base font-extrabold text-slate-900">
                      Table {tbl.table_number}
                      {tbl.name ? ` — ${tbl.name}` : ''}
                    </h3>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      tbl.status === 'available'
                        ? 'bg-green-100 text-[#0F7626]'
                        : tbl.status === 'occupied'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {tbl.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 border border-slate-100 rounded-2xl p-3">
                  <div>
                    <span className="text-slate-400 font-semibold block">Seating Capacity</span>
                    <span className="font-extrabold text-slate-800">
                      Min {tbl.min_capacity} – Max {tbl.capacity} Guests
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Online Booking</span>
                    <span className="font-extrabold text-slate-800">
                      {tbl.is_reservable_online ? 'Enabled' : 'Walk-in Only'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Seating Material</span>
                    <span className="font-bold text-slate-700">
                      {tbl.seating_material || 'Standard'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 font-semibold block">Lighting</span>
                    <span className="font-bold text-slate-700">
                      {tbl.lighting_condition || 'Standard'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                <button
                  type="button"
                  onClick={() => setQrModalTable(tbl)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold cursor-pointer"
                >
                  QR Code &amp; Print
                </button>

                {canEdit && (
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openTableModal(tbl)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteTable(tbl)}
                      className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 font-bold text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Locked Add / Edit Branch Table Modal */}
      {tableModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
          <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingTable ? `Edit Table ${editingTable.table_number}` : 'Add Branch Table'}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setTableModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleTableSubmit} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Table Number / Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. T-01"
                    value={tblNumber}
                    onChange={(e) => setTblNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Table Label / Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Garden Corner Booth"
                    value={tblName}
                    onChange={(e) => setTblName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Area of the Table *
                  </label>
                  <input
                    type="text"
                    list="table-area-presets"
                    required
                    value={tblArea}
                    onChange={(e) => setTblArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                  <datalist id="table-area-presets">
                    {AREA_PRESETS.map((a) => (
                      <option key={a} value={a} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Min Seating Capacity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={tblMinCap}
                    onChange={(e) => setTblMinCap(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Max Seating Capacity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    required
                    value={tblCapacity}
                    onChange={(e) => setTblCapacity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Seating Material
                  </label>
                  <input
                    type="text"
                    list="seating-material-presets"
                    placeholder="e.g. Cushioned Booth / Wooden Chairs"
                    value={tblMaterial}
                    onChange={(e) => setTblMaterial(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                  <datalist id="seating-material-presets">
                    {SEATING_PRESETS.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Lighting Conditions
                  </label>
                  <input
                    type="text"
                    list="lighting-condition-presets"
                    placeholder="e.g. Warm Ambient / Natural Daylight"
                    value={tblLighting}
                    onChange={(e) => setTblLighting(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                  <datalist id="lighting-condition-presets">
                    {LIGHTING_PRESETS.map((l) => (
                      <option key={l} value={l} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Table Status
                  </label>
                  <select
                    value={tblStatus}
                    onChange={(e) =>
                      setTblStatus(
                        e.target.value as 'available' | 'occupied' | 'reserved' | 'inactive'
                      )
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="available">Available</option>
                    <option value="reserved">Reserved</option>
                    <option value="occupied">Occupied</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer pt-4">
                  <input
                    type="checkbox"
                    checked={tblOnline}
                    onChange={(e) => setTblOnline(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                  />
                  <span>Allow Online Reservations</span>
                </label>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setTableModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                >
                  {editingTable ? 'Confirm & Update' : 'Save Table & Generate QR'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Locked Printable Table QR Sticker Modal */}
      {qrModalTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                Table {qrModalTable.table_number} QR Sticker
              </h3>
              <button
                type="button"
                onClick={() => setQrModalTable(null)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 text-center">
              {qrStickerDataUrl && (
                <img
                  src={qrStickerDataUrl}
                  alt={`QR Code for Table ${qrModalTable.table_number}`}
                  className="w-64 mx-auto rounded-2xl border border-slate-200 shadow-sm"
                />
              )}
              <p className="text-[11px] text-slate-500 break-all">
                {qrModalTable.qr_url}
              </p>
              <div className="flex justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={downloadQrSticker}
                  className="px-4 py-2 rounded-xl bg-[#0F7626] text-white text-xs font-extrabold cursor-pointer"
                >
                  Download PNG
                </button>
                <button
                  type="button"
                  onClick={printQrSticker}
                  className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-extrabold cursor-pointer"
                >
                  Print Sticker
                </button>
                <button
                  type="button"
                  onClick={() => setQrModalTable(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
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