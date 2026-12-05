'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import BranchPreviewModal, {
  resolveUploadUrl,
  type BranchUserAccount,
  type DaySchedule,
  type PreviewBranchRecord,
  type RestaurantInfo,
  type TimeSlot,
  type WeeklySchedule,
} from '@/components/admin/BranchPreviewModal';
import BranchAccountsModal from '@/components/admin/BranchAccountsModal';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

interface CityItem {
  id: number | string;
  name: string;
  district_name?: string;
}

interface DistrictItem {
  id: number | string;
  name: string;
  cities?: CityItem[];
}

interface BranchFormState {
  name: string;
  city_id: string | number;
  address: string;
  phone: string;
  email: string;
  open_time: string;
  close_time: string;
  opening_hours: WeeklySchedule;
  supports_pickup: boolean;
  supports_booking: boolean;
  existingImages: string[];
  newImages: File[];
  admin_name: string;
  admin_email: string;
  admin_password: string;
  admin_password_confirmation: string;
}

const DAYS_OF_WEEK = [
  { key: 'sunday', label: 'Sunday' },
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
] as const;

function createDefaultSchedule(): WeeklySchedule {
  const schedule: WeeklySchedule = {};
  DAYS_OF_WEEK.forEach((d) => {
    schedule[d.key] = {
      closed: false,
      slots: [{ open: '08:00', close: '22:00' }],
    };
  });
  return schedule;
}

function parseBranchSchedule(
  raw: PreviewBranchRecord['opening_hours'],
  fallbackOpen = '08:00',
  fallbackClose = '22:00'
): WeeklySchedule {
  const base = createDefaultSchedule();
  if (!raw) {
    DAYS_OF_WEEK.forEach((d) => {
      base[d.key] = {
        closed: false,
        slots: [{ open: fallbackOpen || '08:00', close: fallbackClose || '22:00' }],
      };
    });
    return base;
  }

  let parsed: Record<string, Partial<DaySchedule>> | null = null;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  } else if (typeof raw === 'object') {
    parsed = raw as Record<string, Partial<DaySchedule>>;
  }

  if (!parsed) return base;

  DAYS_OF_WEEK.forEach((d) => {
    const item = parsed?.[d.key];
    if (item) {
      const validSlots =
        Array.isArray(item.slots) && item.slots.length > 0
          ? item.slots.map((s) => ({
              open: s?.open || fallbackOpen || '08:00',
              close: s?.close || fallbackClose || '22:00',
            }))
          : [{ open: fallbackOpen || '08:00', close: fallbackClose || '22:00' }];

      base[d.key] = {
        closed: Boolean(item.closed),
        slots: validSlots,
      };
    }
  });

  return base;
}

function createEmptyBranchForm(): BranchFormState {
  return {
    name: '',
    city_id: '',
    address: '',
    phone: '',
    email: '',
    open_time: '08:00',
    close_time: '22:00',
    opening_hours: createDefaultSchedule(),
    supports_pickup: true,
    supports_booking: true,
    existingImages: [],
    newImages: [],
    admin_name: '',
    admin_email: '',
    admin_password: '',
    admin_password_confirmation: '',
  };
}

function WeeklyHoursEditor({
  schedule,
  onChange,
}: {
  schedule: WeeklySchedule;
  onChange: (updatedSchedule: WeeklySchedule) => void;
}) {
  const safeSchedule = schedule || createDefaultSchedule();

  const toggleClosed = (dayKey: string, checked: boolean) => {
    const current = safeSchedule[dayKey] || {
      closed: false,
      slots: [{ open: '08:00', close: '22:00' }],
    };
    onChange({
      ...safeSchedule,
      [dayKey]: {
        ...current,
        closed: checked,
        slots:
          current.slots && current.slots.length > 0
            ? current.slots
            : [{ open: '08:00', close: '22:00' }],
      },
    });
  };

  const addSlot = (dayKey: string) => {
    const current = safeSchedule[dayKey] || {
      closed: false,
      slots: [{ open: '08:00', close: '22:00' }],
    };
    const existing =
      current.slots && current.slots.length > 0
        ? current.slots
        : [{ open: '08:00', close: '22:00' }];
    const last = existing[existing.length - 1];

    onChange({
      ...safeSchedule,
      [dayKey]: {
        ...current,
        closed: false,
        slots: [
          ...existing,
          { open: last?.open || '09:00', close: last?.close || '17:00' },
        ],
      },
    });
  };

  const removeSlot = (dayKey: string, slotIndex: number) => {
    const current = safeSchedule[dayKey];
    if (!current || !current.slots || current.slots.length <= 1) return;

    onChange({
      ...safeSchedule,
      [dayKey]: {
        ...current,
        slots: current.slots.filter((_, idx) => idx !== slotIndex),
      },
    });
  };

  const updateSlotTime = (
    dayKey: string,
    slotIndex: number,
    field: keyof TimeSlot,
    val: string
  ) => {
    const current = safeSchedule[dayKey] || {
      closed: false,
      slots: [{ open: '08:00', close: '22:00' }],
    };
    const existing =
      current.slots && current.slots.length > 0
        ? current.slots
        : [{ open: '08:00', close: '22:00' }];

    onChange({
      ...safeSchedule,
      [dayKey]: {
        ...current,
        slots: existing.map((slot, idx) =>
          idx === slotIndex ? { ...slot, [field]: val } : slot
        ),
      },
    });
  };

  return (
    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
      <div>
        <h4 className="text-xs font-extrabold text-slate-900">
          Opening &amp; Closing Hours
        </h4>
        <p className="text-[11px] text-slate-500">
          Mark a day as Closed or use + to add split shifts
        </p>
      </div>

      <div className="divide-y divide-slate-200/80 bg-white rounded-xl border border-slate-200 px-3.5">
        {DAYS_OF_WEEK.map((day) => {
          const dayData = safeSchedule[day.key] || {
            closed: false,
            slots: [{ open: '08:00', close: '22:00' }],
          };
          const slots =
            dayData.slots && dayData.slots.length > 0
              ? dayData.slots
              : [{ open: '08:00', close: '22:00' }];

          return (
            <div
              key={day.key}
              className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
            >
              <div className="w-32 shrink-0 space-y-1">
                <div className="text-xs font-extrabold text-slate-900">
                  {day.label}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(dayData.closed)}
                    onChange={(e) => toggleClosed(day.key, e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-[#0F7626]"
                  />
                  <span>Closed</span>
                </label>
              </div>

              <div className="flex-1 space-y-2">
                {slots.map((slot, slotIdx) => (
                  <div key={slotIdx} className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="-top-2 left-2 bg-white px-1 text-[9px] font-semibold text-slate-500 absolute">
                        Opens at
                      </span>
                      <input
                        type="time"
                        disabled={Boolean(dayData.closed)}
                        required={!dayData.closed}
                        value={slot.open || '08:00'}
                        onChange={(e) =>
                          updateSlotTime(day.key, slotIdx, 'open', e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </div>

                    <div className="relative flex-1">
                      <span className="-top-2 left-2 bg-white px-1 text-[9px] font-semibold text-slate-500 absolute">
                        Closes at
                      </span>
                      <input
                        type="time"
                        disabled={Boolean(dayData.closed)}
                        required={!dayData.closed}
                        value={slot.close || '22:00'}
                        onChange={(e) =>
                          updateSlotTime(day.key, slotIdx, 'close', e.target.value)
                        }
                        className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-400"
                      />
                    </div>

                    {slotIdx === 0 && (
                      <button
                        type="button"
                        disabled={Boolean(dayData.closed)}
                        onClick={() => addSlot(day.key)}
                        title="Add another time slot"
                        className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-green-50 hover:text-[#0F7626] disabled:opacity-35 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        +
                      </button>
                    )}

                    {slotIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => removeSlot(day.key, slotIdx)}
                        title="Remove time slot"
                        className="w-7 h-7 rounded-lg border border-red-100 bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SearchableCitySelect({
  districts,
  value,
  onChange,
}: {
  districts: DistrictItem[];
  value: string | number;
  onChange: (cityId: string | number) => void;
}) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);

  const allCities: CityItem[] = districts.flatMap((d) =>
    (d.cities || []).map((c) => ({ ...c, district_name: d.name }))
  );

  const filteredCities =
    query === ''
      ? allCities
      : allCities.filter(
          (c) =>
            c.name.toLowerCase().includes(query.toLowerCase()) ||
            (c.district_name || '').toLowerCase().includes(query.toLowerCase())
        );

  const selectedCity = allCities.find((c) => String(c.id) === String(value));

  return (
    <div className="relative">
      <input
        type="text"
        placeholder="Type to search city (e.g. Colombo)..."
        value={
          isOpen
            ? query
            : selectedCity
              ? `${selectedCity.name} (${selectedCity.district_name || ''})`
              : query
        }
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => {
          setIsOpen(true);
          setQuery('');
        }}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900 bg-white"
      />
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-slate-300 rounded-xl shadow-lg max-h-52 overflow-y-auto">
          {filteredCities.length > 0 ? (
            filteredCities.map((city) => (
              <div
                key={city.id}
                onClick={() => {
                  onChange(city.id);
                  setQuery('');
                  setIsOpen(false);
                }}
                className="px-3.5 py-2 text-xs text-slate-800 hover:bg-green-50 hover:text-[#0F7626] cursor-pointer flex justify-between items-center"
              >
                <span className="font-semibold">{city.name}</span>
                <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                  {city.district_name}
                </span>
              </div>
            ))
          ) : (
            <div className="px-3.5 py-2.5 text-xs text-slate-500 text-center">
              No cities found matching &quot;{query}&quot;
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function DragDropImageUploader({
  existingImages,
  newImages,
  onExistingChange,
  onNewChange,
  maxImages = 5,
  label = 'Branch Photos',
}: {
  existingImages: string[];
  newImages: File[];
  onExistingChange: (updated: string[]) => void;
  onNewChange: (updated: File[]) => void;
  maxImages?: number;
  label?: string;
}) {
  const [dragOver, setDragOver] = useState(false);
  const totalCount = existingImages.length + newImages.length;

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const remaining = Math.max(0, maxImages - totalCount);
    const validFiles = Array.from(files)
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, remaining);
    if (validFiles.length > 0) {
      onNewChange([...newImages, ...validFiles]);
    }
  };

  const removeExisting = (idx: number) => {
    onExistingChange(existingImages.filter((_, i) => i !== idx));
  };

  const moveExisting = (idx: number, dir: number) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= existingImages.length) return;
    const copy = [...existingImages];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onExistingChange(copy);
  };

  const removeNew = (idx: number) => {
    onNewChange(newImages.filter((_, i) => i !== idx));
  };

  const moveNew = (idx: number, dir: number) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= newImages.length) return;
    const copy = [...newImages];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onNewChange(copy);
  };

  return (
    <div className="space-y-2.5">
      <label className="block text-xs font-extrabold text-slate-800">
        {label}{' '}
        <span className="text-slate-400 font-normal">
          ({totalCount}/{maxImages})
        </span>
      </label>

      {totalCount < maxImages && (
        <div
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            handleFiles(e.dataTransfer.files);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragOver(false);
          }}
          className={`border-2 border-dashed rounded-2xl p-5 text-center transition cursor-pointer ${
            dragOver
              ? 'border-[#0F7626] bg-green-50/80'
              : 'border-slate-300 bg-white hover:border-slate-400'
          }`}
        >
          <input
            type="file"
            multiple
            accept="image/*"
            id="branch-modal-images"
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />
          <label
            htmlFor="branch-modal-images"
            className="cursor-pointer flex flex-col items-center justify-center space-y-1.5"
          >
            <div className="w-9 h-9 rounded-full bg-green-100 text-[#0F7626] flex items-center justify-center font-bold text-sm">
              +
            </div>
            <p className="text-xs font-semibold text-slate-700">
              Drag &amp; drop photos here, or{' '}
              <span className="text-[#0F7626] underline">browse files</span>
            </p>
            <p className="text-[10px] text-slate-400">
              PNG, JPG, WEBP up to 3MB (max {maxImages})
            </p>
          </label>
        </div>
      )}

      {(existingImages.length > 0 || newImages.length > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
          {existingImages.map((path, idx) => {
            const src = resolveUploadUrl(path);
            return (
              <div
                key={`ex-${idx}-${path}`}
                className="relative group bg-white border border-slate-300 rounded-xl overflow-hidden"
              >
                {src && (
                  <img
                    src={src}
                    alt={`Saved photo ${idx + 1}`}
                    className="h-20 w-full object-cover"
                  />
                )}
                <span className="absolute top-1 left-1 bg-black/70 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                  #{idx + 1}
                </span>
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => moveExisting(idx, -1)}
                      className="bg-white text-slate-900 px-1.5 py-1 rounded text-[11px] font-bold"
                    >
                      &larr;
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeExisting(idx)}
                    className="bg-red-600 text-white px-1.5 py-1 rounded text-[11px] font-bold"
                  >
                    ✕
                  </button>
                  {idx < existingImages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => moveExisting(idx, 1)}
                      className="bg-white text-slate-900 px-1.5 py-1 rounded text-[11px] font-bold"
                    >
                      &rarr;
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {newImages.map((file, idx) => {
            const previewUrl = URL.createObjectURL(file);
            return (
              <div
                key={`new-${idx}-${file.name}`}
                className="relative group bg-white border border-green-400 rounded-xl overflow-hidden"
              >
                <img
                  src={previewUrl}
                  alt={`New upload ${idx + 1}`}
                  className="h-20 w-full object-cover"
                />
                <span className="absolute top-1 left-1 bg-[#0F7626] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">
                  New #{existingImages.length + idx + 1}
                </span>
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => moveNew(idx, -1)}
                      className="bg-white text-slate-900 px-1.5 py-1 rounded text-[11px] font-bold"
                    >
                      &larr;
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeNew(idx)}
                    className="bg-red-600 text-white px-1.5 py-1 rounded text-[11px] font-bold"
                  >
                    ✕
                  </button>
                  {idx < newImages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => moveNew(idx, 1)}
                      className="bg-white text-slate-900 px-1.5 py-1 rounded text-[11px] font-bold"
                    >
                      &rarr;
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function BranchesClient() {
  const [roleId, setRoleId] = useState<number>(25);
  const [assignedBranchId, setAssignedBranchId] = useState<string | number | null>(null);
  const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(null);
  const [branches, setBranches] = useState<PreviewBranchRecord[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingBranch, setEditingBranch] = useState<PreviewBranchRecord | null>(null);
  const [form, setForm] = useState<BranchFormState>(createEmptyBranchForm());
  const [saving, setSaving] = useState<boolean>(false);

  const [previewBranch, setPreviewBranch] = useState<PreviewBranchRecord | null>(null);
  const [accountsBranch, setAccountsBranch] = useState<PreviewBranchRecord | null>(null);

  const canFullAccess = roleId === 25 || roleId === 26;
  const isViewOnly = roleId === 27;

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

    setRoleId(Number(merchant.role_id ?? storedUser?.role_id ?? 25));
    setAssignedBranchId(merchant.branch_id ?? storedUser?.branch_id ?? null);
  }, []);

  useEffect(() => {
    async function loadCities() {
      try {
        const res = await fetch(`${API_URL}/cities`);
        const contentType = res.headers.get('content-type');
        if (!contentType || !contentType.includes('application/json')) return;
        const data = await res.json();
        if (data.status && Array.isArray(data.districts)) {
          setDistricts(data.districts);
        }
      } catch {
        // Ignore optional city lookup failure
      }
    }
    loadCities();
  }, []);

  const cityLookupMap = useMemo(() => {
    const map = new Map<string, string>();
    districts.forEach((d) => {
      (d.cities || []).forEach((c) => {
        map.set(String(c.id), `${c.name} (${d.name})`);
      });
    });
    return map;
  }, [districts]);

  const fetchBranches = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    try {
      const res = await fetch(`${API_URL}/branches`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      if (!res.ok) {
        throw new Error(`Could not load branches (${res.status}).`);
      }

      const data = await res.json();
      if (data.restaurant) {
        setRestaurant(data.restaurant);
      }
      const list: PreviewBranchRecord[] = Array.isArray(data)
        ? data
        : data.branches || data.data || [];

      setBranches(list);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Failed to fetch branches.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const visibleBranches =
    isViewOnly && assignedBranchId != null
      ? branches.filter((b) => String(b.id) === String(assignedBranchId))
      : branches;

  const openCreateModal = () => {
    if (!canFullAccess) return;
    setEditingBranch(null);
    setForm(createEmptyBranchForm());
    setModalOpen(true);
  };

  const openEditModal = (branch: PreviewBranchRecord) => {
    if (!canFullAccess) return;
    const openT = branch.open_time || '08:00';
    const closeT = branch.close_time || '22:00';
    const existingImgs = [
      branch.image_1,
      branch.image_2,
      branch.image_3,
      branch.image_4,
      branch.image_5,
    ].filter((p): p is string => Boolean(p));

    setEditingBranch(branch);
    setForm({
      name: branch.name || '',
      city_id: branch.city_id ?? '',
      address: branch.address || '',
      phone: branch.phone || '',
      email: branch.email || '',
      open_time: openT,
      close_time: closeT,
      opening_hours: parseBranchSchedule(branch.opening_hours, openT, closeT),
      supports_pickup: Boolean(branch.supports_pickup),
      supports_booking: Boolean(branch.supports_booking),
      existingImages: existingImgs,
      newImages: [],
      admin_name: branch.branch_admin?.name || '',
      admin_email: branch.branch_admin?.email || '',
      admin_password: '',
      admin_password_confirmation: '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canFullAccess) return;

    if (!editingBranch) {
      if (form.admin_password !== form.admin_password_confirmation) {
        setError('Branch admin passwords do not match.');
        return;
      }
      if (form.newImages.length === 0) {
        setError('Please upload at least 1 photo for the new branch.');
        return;
      }
    }

    setSaving(true);
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    const firstOpenDay = DAYS_OF_WEEK.map((d) => form.opening_hours[d.key]).find(
      (day) => day && !day.closed && day.slots && day.slots.length > 0
    );
    const fallbackOpen = firstOpenDay?.slots[0]?.open || form.open_time || '08:00';
    const fallbackClose = firstOpenDay?.slots[0]?.close || form.close_time || '22:00';

    try {
      const payload = new FormData();
      payload.append('name', form.name);
      payload.append('city_id', String(form.city_id ?? ''));
      payload.append('address', form.address);
      payload.append('phone', form.phone);
      payload.append('email', form.email);
      payload.append('open_time', fallbackOpen);
      payload.append('close_time', fallbackClose);
      payload.append('opening_hours', JSON.stringify(form.opening_hours));
      payload.append('supports_pickup', form.supports_pickup ? '1' : '0');
      payload.append('supports_booking', form.supports_booking ? '1' : '0');

      if (editingBranch) {
        payload.append('_method', 'PUT');
        payload.append('existing_images', JSON.stringify(form.existingImages));
      } else {
        payload.append('admin_name', form.admin_name);
        payload.append('admin_email', form.admin_email);
        payload.append('admin_password', form.admin_password);
        payload.append(
          'admin_password_confirmation',
          form.admin_password_confirmation
        );
      }

      form.newImages.forEach((file) => {
        payload.append('images[]', file);
      });

      const url = editingBranch
        ? `${API_URL}/branches/${editingBranch.id}`
        : `${API_URL}/branches`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: payload,
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save branch.');
      }

      setModalOpen(false);
      setNotice(
        editingBranch
          ? 'Branch updated successfully.'
          : 'New branch and branch admin account created successfully.'
      );
      await fetchBranches();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAccountsUpdated = (
    branchId: number | string,
    admin: BranchUserAccount | null,
    managers: BranchUserAccount[]
  ) => {
    setBranches((prev) =>
      prev.map((b) =>
        String(b.id) === String(branchId)
          ? { ...b, branch_admin: admin, branch_managers: managers }
          : b
      )
    );
    setAccountsBranch((prev) =>
      prev && String(prev.id) === String(branchId)
        ? { ...prev, branch_admin: admin, branch_managers: managers }
        : prev
    );
  };

  const restaurantLogoUrl = resolveUploadUrl(restaurant?.logo);

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          {restaurantLogoUrl && (
            <img
              src={restaurantLogoUrl}
              alt={restaurant?.name || 'Restaurant Logo'}
              className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          )}
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              {restaurant?.name || 'Branch Directory'}
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
              {isViewOnly ? 'Branch Details (View Only)' : 'Branches & Accounts'}
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {isViewOnly
                ? 'View-only access for role 27: preview branch & restaurant details.'
                : 'Manage branch details, dynamic weekly hours, photos, and each branch’s Admin (1) & Managers (up to 3).'}
            </p>
          </div>
        </div>

        {canFullAccess && (
          <button
            type="button"
            onClick={openCreateModal}
            className="px-5 py-2.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold transition shadow-2xs shrink-0 cursor-pointer"
          >
            + Add Branch
          </button>
        )}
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

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : visibleBranches.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center text-xs text-slate-500">
          No branches found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleBranches.map((branch) => {
            const photos = [
              branch.image_1,
              branch.image_2,
              branch.image_3,
              branch.image_4,
              branch.image_5,
            ]
              .map(resolveUploadUrl)
              .filter((u): u is string => Boolean(u));

            const managersCount = branch.branch_managers?.length ?? 0;

            return (
              <div
                key={branch.id}
                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-2xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {branch.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {branch.address}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {branch.phone}
                        {branch.email ? ` • ${branch.email}` : ''}
                      </p>
                    </div>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-green-50 text-[#0F7626] border border-[#0F7626]/20 shrink-0">
                      {isViewOnly ? 'View Only' : 'Active'}
                    </span>
                  </div>

                  {photos.length > 0 && (
                    <div className="grid grid-cols-5 gap-2">
                      {photos.map((src, idx) => (
                        <img
                          key={idx}
                          src={src}
                          alt={`${branch.name} photo ${idx + 1}`}
                          className="h-14 w-full rounded-xl object-cover border border-slate-200"
                        />
                      ))}
                    </div>
                  )}

                  <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-3.5 py-2.5 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-slate-700">Admin: </span>
                      <span className="text-slate-900 font-semibold">
                        {branch.branch_admin
                          ? `${branch.branch_admin.name} (${branch.branch_admin.email})`
                          : 'Unassigned'}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-[#B45309] font-extrabold text-[10px]">
                      Managers: {managersCount}/3
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-700">
                    <span>
                      {branch.open_time || '08:00'} - {branch.close_time || '22:00'}
                    </span>
                    <span>•</span>
                    <span className="text-[#0F7626] font-bold">
                      {branch.supports_pickup ? 'Pickups On' : 'Pickups Off'}
                    </span>
                    <span>•</span>
                    <span className="text-[#B45309] font-bold">
                      {branch.supports_booking ? 'Seats On' : 'Seats Off'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewBranch(branch)}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer"
                    >
                      Preview
                    </button>

                    {canFullAccess && (
                      <>
                        <button
                          type="button"
                          onClick={() => setAccountsBranch(branch)}
                          className="px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[#B45309] text-xs font-bold transition cursor-pointer"
                        >
                          Admin &amp; Managers
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(branch)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 hover:border-[#0F7626] hover:text-[#0F7626] text-xs font-bold transition cursor-pointer"
                        >
                          Edit
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BranchPreviewModal
        open={previewBranch !== null}
        onClose={() => setPreviewBranch(null)}
        branch={previewBranch}
        restaurant={restaurant}
        cityLabel={
          previewBranch?.city_id != null
            ? cityLookupMap.get(String(previewBranch.city_id))
            : undefined
        }
        canManage={canFullAccess}
        onEditBranch={(b) => openEditModal(b)}
        onManageAccounts={(b) => setAccountsBranch(b)}
      />

      {canFullAccess && (
        <BranchAccountsModal
          open={accountsBranch !== null}
          onClose={() => setAccountsBranch(null)}
          branch={accountsBranch}
          onAccountsUpdated={handleAccountsUpdated}
        />
      )}

      {canFullAccess && modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto"
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingBranch ? `Edit ${editingBranch.name}` : 'Add Branch'}
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold disabled:opacity-40 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSave}
              className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Branch Name
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Colombo Branch"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    City
                  </label>
                  <SearchableCitySelect
                    districts={districts}
                    value={form.city_id}
                    onChange={(cityId) => setForm({ ...form, city_id: cityId })}
                  />
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. 412/A Main Street"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="0112345678"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="branch@spiceroute.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-900"
                  />
                </div>
              </div>

              <WeeklyHoursEditor
                schedule={form.opening_hours}
                onChange={(updatedSchedule) =>
                  setForm({ ...form, opening_hours: updatedSchedule })
                }
              />

              <div className="bg-white border border-slate-300 rounded-2xl p-4 space-y-2">
                <div>
                  <h4 className="font-extrabold text-slate-900">
                    Branch Service Options
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Select whether pickups and seat bookings are supported at this branch
                  </p>
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.supports_pickup}
                      onChange={(e) =>
                        setForm({ ...form, supports_pickup: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                    />
                    <span>Pickups Available</span>
                  </label>

                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.supports_booking}
                      onChange={(e) =>
                        setForm({ ...form, supports_booking: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                    />
                    <span>Seats Available (Table Booking)</span>
                  </label>
                </div>
              </div>

              <DragDropImageUploader
                existingImages={form.existingImages}
                newImages={form.newImages}
                onExistingChange={(updated) =>
                  setForm({ ...form, existingImages: updated })
                }
                onNewChange={(updated) => setForm({ ...form, newImages: updated })}
                maxImages={5}
                label={
                  editingBranch
                    ? 'Branch Photos (Up to 5)'
                    : 'Branch Photos (At least 1 required, up to 5)'
                }
              />

              {!editingBranch && (
                <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
                  <div>
                    <h4 className="font-extrabold text-slate-900">
                      Branch Administrator Account (1 Required)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Creates the primary Branch Admin (Role 50). Up to 3 Branch Managers can be added via &quot;Admin &amp; Managers&quot;.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Branch Admin Name
                      </label>
                      <input
                        type="text"
                        required
                        value={form.admin_name}
                        onChange={(e) =>
                          setForm({ ...form, admin_name: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Branch Admin Email
                      </label>
                      <input
                        type="email"
                        required
                        value={form.admin_email}
                        onChange={(e) =>
                          setForm({ ...form, admin_email: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        value={form.admin_password}
                        onChange={(e) =>
                          setForm({ ...form, admin_password: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-extrabold text-slate-800 mb-1">
                        Confirm Password
                      </label>
                      <input
                        type="password"
                        required
                        value={form.admin_password_confirmation}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            admin_password_confirmation: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-3 flex justify-end gap-2.5 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Branch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SubmittingBlurOverlay
        active={saving}
        label={
          editingBranch
            ? 'Updating branch details...'
            : 'Creating branch & admin account...'
        }
      />
    </div>
  );
}