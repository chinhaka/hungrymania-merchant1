'use client';

import React, { useState } from 'react';

const IMAGE_BASE_URL =
  process.env.NEXT_PUBLIC_IMAGE_BASE_URL ||
  'https://admin.hungrymania.com/uploads/';

export interface TimeSlot {
  open: string;
  close: string;
}

export interface DaySchedule {
  closed: boolean;
  slots: TimeSlot[];
}

export type WeeklySchedule = Record<string, DaySchedule>;

export interface BranchUserAccount {
  id: number | string;
  name: string;
  email: string;
  role_id: number;
  created_at?: string;
}

export interface RestaurantInfo {
  id: number | string;
  name: string;
  registration_number?: string | null;
  email?: string | null;
  phone?: string | null;
  logo?: string | null;
}

export interface PreviewBranchRecord {
  id: number | string;
  name: string;
  city_id?: number | string | null;
  address: string;
  phone: string;
  email?: string | null;
  open_time?: string | null;
  close_time?: string | null;
  opening_hours?: WeeklySchedule | string | null;
  supports_pickup?: boolean | number;
  supports_booking?: boolean | number;
  image_1?: string | null;
  image_2?: string | null;
  image_3?: string | null;
  image_4?: string | null;
  image_5?: string | null;
  branch_admin?: BranchUserAccount | null;
  branch_managers?: BranchUserAccount[];
}

const DAYS_ORDER = [
  { key: 'sunday', label: 'Sunday' },
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
] as const;

export function resolveUploadUrl(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const cleanBase = IMAGE_BASE_URL.replace(/\/+$/, '');
  const cleanPath = path.replace(/^\/+/, '');
  if (cleanPath.startsWith('uploads/')) {
    const origin = cleanBase.replace(/\/uploads$/, '');
    return `${origin}/${cleanPath}`;
  }
  return `${cleanBase}/${cleanPath}`;
}

function parseScheduleForPreview(
  raw: PreviewBranchRecord['opening_hours'],
  fallbackOpen = '08:00',
  fallbackClose = '22:00'
): WeeklySchedule {
  const result: WeeklySchedule = {};
  let parsed: Record<string, Partial<DaySchedule>> | null = null;

  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  } else if (raw && typeof raw === 'object') {
    parsed = raw as Record<string, Partial<DaySchedule>>;
  }

  DAYS_ORDER.forEach((d) => {
    const item = parsed?.[d.key];
    if (item) {
      result[d.key] = {
        closed: Boolean(item.closed),
        slots:
          Array.isArray(item.slots) && item.slots.length > 0
            ? item.slots.map((s) => ({
                open: s?.open || fallbackOpen || '08:00',
                close: s?.close || fallbackClose || '22:00',
              }))
            : [{ open: fallbackOpen || '08:00', close: fallbackClose || '22:00' }],
      };
    } else {
      result[d.key] = {
        closed: false,
        slots: [{ open: fallbackOpen || '08:00', close: fallbackClose || '22:00' }],
      };
    }
  });

  return result;
}

export default function BranchPreviewModal({
  open,
  onClose,
  branch,
  restaurant,
  cityLabel,
  canManage,
  onEditBranch,
  onManageAccounts,
}: {
  open: boolean;
  onClose: () => void;
  branch: PreviewBranchRecord | null;
  restaurant: RestaurantInfo | null;
  cityLabel?: string;
  canManage?: boolean;
  onEditBranch?: (branch: PreviewBranchRecord) => void;
  onManageAccounts?: (branch: PreviewBranchRecord) => void;
}) {
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);

  if (!open || !branch) return null;

  const photos = [
    branch.image_1,
    branch.image_2,
    branch.image_3,
    branch.image_4,
    branch.image_5,
  ]
    .map(resolveUploadUrl)
    .filter((u): u is string => Boolean(u));

  const activePhoto = photos[selectedPhotoIdx] || photos[0] || null;
  const restaurantLogo = resolveUploadUrl(restaurant?.logo);
  const schedule = parseScheduleForPreview(
    branch.opening_hours,
    branch.open_time || '08:00',
    branch.close_time || '22:00'
  );
  const managers = branch.branch_managers || [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#0B5A1C] to-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-green-200">
              Restaurant &amp; Branch Live Preview
            </span>
            <h3 className="text-base font-extrabold">{branch.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-bold flex items-center justify-center cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto text-xs">
          {/* Restaurant Identity Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {restaurantLogo ? (
                <img
                  src={restaurantLogo}
                  alt={restaurant?.name || 'Restaurant Logo'}
                  className="w-14 h-14 rounded-2xl object-cover border border-slate-200 bg-white shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-green-100 text-[#0F7626] font-extrabold text-base flex items-center justify-center shrink-0">
                  {(restaurant?.name || branch.name || 'R').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F7626]">
                  Parent Restaurant Info
                </span>
                <h4 className="text-sm font-extrabold text-slate-900">
                  {restaurant?.name || 'Restaurant Profile'}
                </h4>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 mt-0.5">
                  {restaurant?.registration_number && (
                    <span>Reg #: {restaurant.registration_number}</span>
                  )}
                  {restaurant?.email && <span>{restaurant.email}</span>}
                  {restaurant?.phone && <span>{restaurant.phone}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                  branch.supports_pickup
                    ? 'bg-green-100 text-[#0F7626]'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {branch.supports_pickup ? 'Pickups Available' : 'No Pickup'}
              </span>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                  branch.supports_booking
                    ? 'bg-amber-100 text-[#B45309]'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                {branch.supports_booking ? 'Table Booking Available' : 'No Booking'}
              </span>
            </div>
          </div>

          {/* Photo Gallery */}
          {photos.length > 0 && (
            <div className="space-y-2.5">
              {activePhoto && (
                <img
                  src={activePhoto}
                  alt={branch.name}
                  className="w-full h-56 sm:h-64 object-cover rounded-2xl border border-slate-200"
                />
              )}
              {photos.length > 1 && (
                <div className="grid grid-cols-5 gap-2">
                  {photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedPhotoIdx(idx)}
                      className={`rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                        selectedPhotoIdx === idx
                          ? 'border-[#0F7626]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`Thumbnail ${idx + 1}`}
                        className="h-14 w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Branch Location & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-slate-200 rounded-2xl p-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Branch Location
              </p>
              <p className="font-bold text-slate-900 mt-1">{branch.address}</p>
              {cityLabel && (
                <p className="text-[11px] text-slate-500 mt-0.5">{cityLabel}</p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Branch Contact
              </p>
              <p className="font-bold text-slate-900 mt-1">{branch.phone}</p>
              {branch.email && (
                <p className="text-[11px] text-slate-500 mt-0.5">{branch.email}</p>
              )}
            </div>
          </div>

          {/* Weekly Opening Hours */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <h4 className="text-xs font-extrabold text-slate-900">
              Weekly Opening &amp; Closing Schedule
            </h4>
            <div className="divide-y divide-slate-100">
              {DAYS_ORDER.map((day) => {
                const info = schedule[day.key];
                return (
                  <div
                    key={day.key}
                    className="py-2 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold text-slate-800">{day.label}</span>
                    {info?.closed ? (
                      <span className="text-red-600 font-bold">Closed</span>
                    ) : (
                      <div className="flex flex-wrap justify-end gap-2">
                        {(info?.slots || []).map((slot, sIdx) => (
                          <span
                            key={sIdx}
                            className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-semibold"
                          >
                            {slot.open} – {slot.close}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Branch Admin & Managers Summary */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-extrabold text-slate-900">
                  Branch Leadership Accounts
                </h4>
                <p className="text-[11px] text-slate-500">
                  1 Branch Admin (Role 50) &amp; up to 3 Branch Managers (Role 51)
                </p>
              </div>
              {canManage && onManageAccounts && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onManageAccounts(branch);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-[#B45309] font-extrabold text-[11px] border border-amber-200 cursor-pointer"
                >
                  Manage Accounts
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-green-50/70 border border-green-200">
                <span className="text-[10px] font-extrabold uppercase text-[#0F7626]">
                  Branch Admin (1/1)
                </span>
                {branch.branch_admin ? (
                  <div className="mt-1">
                    <p className="font-extrabold text-slate-900">
                      {branch.branch_admin.name}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      {branch.branch_admin.email}
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Not assigned yet
                  </p>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-extrabold uppercase text-slate-600">
                  Branch Managers ({managers.length}/3)
                </span>
                {managers.length > 0 ? (
                  <ul className="mt-1 space-y-1.5">
                    {managers.map((mgr) => (
                      <li key={mgr.id} className="text-[11px]">
                        <span className="font-bold text-slate-900">{mgr.name}</span>{' '}
                        <span className="text-slate-500">({mgr.email})</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[11px] text-slate-500 mt-1">
                    No branch managers added yet
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5">
          {canManage && onEditBranch && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditBranch(branch);
              }}
              className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
            >
              Edit Branch Details
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
}