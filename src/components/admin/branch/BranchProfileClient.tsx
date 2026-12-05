'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { SubmittingBlurOverlay } from '@/components/admin/ConfirmDialog';
import { getMasterOptions } from '@/lib/restaurantMasterData';
import BranchImagesUploader from './BranchImagesUploader';
import BranchMapPicker from './BranchMapPicker';
import OptionIcon from './OptionIcon';
import {
  BranchProfileData,
  BranchSummary,
  CityOption,
  DAYS_OF_WEEK,
  MasterOptionItem,
  OpeningHoursMap,
  PAYMENT_METHOD_OPTIONS,
} from './types';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

function buildDefaultHours(open = '08:00', close = '22:00'): OpeningHoursMap {
  const map: OpeningHoursMap = {};
  for (const day of DAYS_OF_WEEK) {
    map[day] = {
      closed: false,
      slots: [{ open, close }],
    };
  }
  return map;
}

function requestPositionWithRetry(
  options: PositionOptions
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

function parseInitialCuisines(b: BranchProfileData): string[] {
  if (Array.isArray(b.cuisines) && b.cuisines.length > 0) {
    return b.cuisines.map((c) => String(c).trim()).filter(Boolean);
  }
  if (b.cuisine_label && String(b.cuisine_label).trim()) {
    return String(b.cuisine_label)
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);
  }
  return [];
}

export default function BranchProfileClient() {
  const [roleId, setRoleId] = useState<number>(50);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [cities, setCities] = useState<CityOption[]>([]);

  const [name, setName] = useState<string>('');
  const [code, setCode] = useState<string>('');
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);
  const [priceRangeLabel, setPriceRangeLabel] = useState<string>('');
  const [priceTier, setPriceTier] = useState<string>('');
  const [about, setAbout] = useState<string>('');
  const [cityId, setCityId] = useState<string>('');
  const [city, setCity] = useState<string>('');
  const [address, setAddress] = useState<string>('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [googlePlaceId, setGooglePlaceId] = useState<string>('');
  const [googleMapsUrl, setGoogleMapsUrl] = useState<string>('');

  const [phone, setPhone] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');
  const [website, setWebsite] = useState<string>('');
  const [socialLinks, setSocialLinks] = useState<Record<string, string>>({});

  const [openTime, setOpenTime] = useState<string>('08:00');
  const [closeTime, setCloseTime] = useState<string>('22:00');
  const [openingHours, setOpeningHours] = useState<OpeningHoursMap>(() =>
    buildDefaultHours('08:00', '22:00')
  );

  const [branchImages, setBranchImages] = useState<(string | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ]);

  const [facilities, setFacilities] = useState<string[]>([]);
  const [amenities, setAmenities] = useState<string[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<string[]>([]);
  const [dietaryOptions, setDietaryOptions] = useState<string[]>([]);

  const [supportsBooking, setSupportsBooking] = useState<boolean>(true);
  const [supportsPickup, setSupportsPickup] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(true);

  const [emailVerified, setEmailVerified] = useState<boolean>(false);
  const [whatsappVerified, setWhatsappVerified] = useState<boolean>(false);
  const [verificationStatus, setVerificationStatus] = useState<string>('unverified');
  const [emailOtpSent, setEmailOtpSent] = useState<boolean>(false);
  const [emailOtpCode, setEmailOtpCode] = useState<string>('');
  const [waOtpSent, setWaOtpSent] = useState<boolean>(false);
  const [waOtpCode, setWaOtpCode] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving branch details...');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isChainAdmin = roleId === 25 || roleId === 26;
  const canEdit = roleId !== 27;

  const serviceOptions: MasterOptionItem[] = [
    {
      key: 'table_booking',
      label: 'Table Reservations / Booking',
      icon: 'calendar-check',
    },
    {
      key: 'pickup',
      label: 'Pickup / Takeaway Orders',
      icon: 'shopping-bag',
    },
  ];
  const facilityOptions = getMasterOptions('facilities') as MasterOptionItem[];
  const amenityOptions = getMasterOptions('amenities') as MasterOptionItem[];
  const dietaryMasterOptions = getMasterOptions('dietary_options') as MasterOptionItem[];
  const cuisineOptions = getMasterOptions('cuisines') as MasterOptionItem[];
  const priceRangeOptions = getMasterOptions('price_ranges') as MasterOptionItem[];
  const priceTierOptions = getMasterOptions('price_tiers') as MasterOptionItem[];
  const socialOptions = getMasterOptions('social_links') as MasterOptionItem[];

  const selectedServices = [
    ...(supportsBooking ? ['table_booking'] : []),
    ...(supportsPickup ? ['pickup'] : []),
  ];

  const hydrateBranch = useCallback((b: BranchProfileData) => {
    const oTime = b.open_time ? b.open_time.slice(0, 5) : '08:00';
    const cTime = b.close_time ? b.close_time.slice(0, 5) : '22:00';

    setName(b.name || '');
    setCode(b.code || '');
    setSelectedCuisines(parseInitialCuisines(b));
    setPriceRangeLabel(b.price_range_label || '');
    setPriceTier(b.price_tier || '');
    setAbout(b.about || b.description || '');
    setCityId(b.city_id != null ? String(b.city_id) : '');
    setCity(b.city || '');
    setAddress(b.address || '');
    setLatitude(b.latitude != null ? String(b.latitude) : '');
    setLongitude(b.longitude != null ? String(b.longitude) : '');
    setGooglePlaceId(b.google_place_id || '');
    setGoogleMapsUrl(b.google_maps_url || '');
    setPhone(b.phone || '');
    setEmail(b.email || '');
    setWhatsappNumber(b.whatsapp_number || b.whatsapp || '');
    setWebsite(b.website || '');
    setSocialLinks(
      b.social_links && typeof b.social_links === 'object' ? b.social_links : {}
    );
    setOpenTime(oTime);
    setCloseTime(cTime);
    setOpeningHours(
      b.opening_hours && typeof b.opening_hours === 'object'
        ? b.opening_hours
        : buildDefaultHours(oTime, cTime)
    );
    setBranchImages([
      b.image_1 || null,
      b.image_2 || null,
      b.image_3 || null,
      b.image_4 || null,
      b.image_5 || null,
    ]);
    setFacilities(Array.isArray(b.facilities) ? b.facilities : []);
    setAmenities(Array.isArray(b.amenities) ? b.amenities : []);
    setPaymentMethods(Array.isArray(b.payment_methods) ? b.payment_methods : []);
    setDietaryOptions(Array.isArray(b.dietary_options) ? b.dietary_options : []);
    setSupportsBooking(Boolean(b.supports_booking));
    setSupportsPickup(Boolean(b.supports_pickup));
    setIsActive(b.is_active !== undefined ? Boolean(b.is_active) : true);
    setEmailVerified(Boolean(b.email_verified));
    setWhatsappVerified(Boolean(b.whatsapp_verified));
    setVerificationStatus(b.verification_status || 'unverified');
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

  const fetchBranchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
    const params = new URLSearchParams();
    if (selectedBranchId) params.set('branch_id', selectedBranchId);

    try {
      const res = await fetch(`${API_URL}/branch-profile?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to load branch profile.');
      }

      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setCities(Array.isArray(data.cities) ? data.cities : []);
      if (!selectedBranchId && data.branch_id != null) {
        setSelectedBranchId(String(data.branch_id));
      }
      if (data.branch) {
        hydrateBranch(data.branch as BranchProfileData);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch branch profile.');
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId, hydrateBranch]);

  useEffect(() => {
    void fetchBranchProfile();
  }, [fetchBranchProfile]);

  function toggleServiceKey(key: string) {
    if (!canEdit) return;
    if (key === 'table_booking') {
      setSupportsBooking(!supportsBooking);
    } else if (key === 'pickup') {
      setSupportsPickup(!supportsPickup);
    }
  }

  function toggleKeySelection(
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    key: string
  ) {
    if (!canEdit) return;
    setter((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    setSubmitting(true);
    setSubmitLabel('Saving branch details...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const computedMapsUrl =
      googleMapsUrl.trim() ||
      (latitude.trim() && longitude.trim()
        ? `https://www.google.com/maps?q=${encodeURIComponent(
            `${latitude.trim()},${longitude.trim()}`
          )}`
        : '');

    const cuisineString = selectedCuisines.join(',');

    try {
      const res = await fetch(`${API_URL}/branch-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId ? Number(selectedBranchId) : null,
          name,
          code,
          cuisine_label: cuisineString || null,
          cuisines: selectedCuisines,
          price_range_label: priceRangeLabel || null,
          price_tier: priceTier || null,
          about,
          description: about,
          city_id: cityId ? Number(cityId) : null,
          city,
          address,
          latitude: latitude.trim() !== '' ? Number(latitude) : null,
          longitude: longitude.trim() !== '' ? Number(longitude) : null,
          google_place_id: googlePlaceId,
          google_maps_url: computedMapsUrl,
          phone,
          email,
          whatsapp: whatsappNumber,
          whatsapp_number: whatsappNumber,
          website,
          social_links: socialLinks,
          open_time: openTime,
          close_time: closeTime,
          opening_hours: openingHours,
          image_1: branchImages[0] || null,
          image_2: branchImages[1] || null,
          image_3: branchImages[2] || null,
          image_4: branchImages[3] || null,
          image_5: branchImages[4] || null,
          facilities,
          amenities,
          payment_methods: paymentMethods,
          dietary_options: dietaryOptions,
          supports_booking: supportsBooking,
          supports_pickup: supportsPickup,
          is_active: isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save branch details.');
      }
      if (data.branch) {
        hydrateBranch(data.branch as BranchProfileData);
      }
      setNotice(data.message || 'Branch details saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUploadBranchImages(files: File[], slotIndex?: number) {
    if (!canEdit || files.length === 0) return;
    setSubmitting(true);
    setSubmitLabel('Uploading branch images...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
    const formData = new FormData();
    if (selectedBranchId) formData.append('branch_id', selectedBranchId);
    if (slotIndex !== undefined) {
      formData.append('slot_index', String(slotIndex));
    }
    for (const file of files.slice(0, 5)) {
      formData.append('images[]', file);
    }

    try {
      const res = await fetch(`${API_URL}/branch-profile/images`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Image upload failed.');
      }
      if (data.branch) {
        hydrateBranch(data.branch as BranchProfileData);
      }
      setNotice(data.message || 'Branch images uploaded.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUseCurrentGps() {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported in this browser. Pick your location on the map.');
      return;
    }

    setSubmitting(true);
    setSubmitLabel('Detecting current location...');
    setError(null);
    setNotice(null);

    try {
      let pos: GeolocationPosition;
      try {
        pos = await requestPositionWithRetry({
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 30000,
        });
      } catch {
        pos = await requestPositionWithRetry({
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 0,
        });
      }

      const lat = pos.coords.latitude.toFixed(7);
      const lng = pos.coords.longitude.toFixed(7);
      setLatitude(lat);
      setLongitude(lng);
      setGoogleMapsUrl(`https://www.google.com/maps?q=${lat},${lng}`);
      setNotice(`Location set to ${lat}, ${lng}. Click Save Branch Profile to store.`);
    } catch (err: any) {
      if (err?.code === 1) {
        setError(
          'Location permission denied. Enable Location Services in browser/OS settings or click on the map to place the pin.'
        );
      } else {
        setError(
          'Could not resolve a current GPS fix. Click directly on the Google Map below to choose your branch location.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendOtp(channel: 'email' | 'whatsapp') {
    setSubmitting(true);
    setSubmitLabel(`Sending ${channel} verification code...`);
    setError(null);
    setNotice(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/branch-profile/verify/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId ? Number(selectedBranchId) : null,
          channel,
          target: channel === 'email' ? email : whatsappNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to send code.');
      }
      if (channel === 'email') {
        setEmailOtpSent(true);
        if (data.debug_otp) setEmailOtpCode(String(data.debug_otp));
      } else {
        setWaOtpSent(true);
        if (data.debug_otp) setWaOtpCode(String(data.debug_otp));
      }
      setNotice(data.message || 'Verification code sent.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Code request failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmOtp(channel: 'email' | 'whatsapp') {
    const code = channel === 'email' ? emailOtpCode.trim() : waOtpCode.trim();
    if (!code) return;
    setSubmitting(true);
    setSubmitLabel(`Verifying ${channel}...`);
    setError(null);
    setNotice(null);
    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/branch-profile/verify/confirm`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId ? Number(selectedBranchId) : null,
          channel,
          code,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Verification failed.');
      }
      if (data.branch) hydrateBranch(data.branch as BranchProfileData);
      if (channel === 'email') {
        setEmailOtpSent(false);
        setEmailOtpCode('');
      } else {
        setWaOtpSent(false);
        setWaOtpCode('');
      }
      setNotice(data.message || 'Verified!');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handlePriceRangeSelect(nextKey: string) {
    setPriceRangeLabel(nextKey);
    const matched = priceRangeOptions.find((item) => item.key === nextKey);
    if (matched?.tier_key) {
      setPriceTier(matched.tier_key);
    }
  }

  function toggleDayClosed(day: string) {
    if (!canEdit) return;
    setOpeningHours((prev) => {
      const currentDay = prev[day] || {
        closed: false,
        slots: [{ open: openTime, close: closeTime }],
      };
      return {
        ...prev,
        [day]: {
          ...currentDay,
          closed: !currentDay.closed,
          slots:
            currentDay.slots && currentDay.slots.length > 0
              ? currentDay.slots
              : [{ open: openTime, close: closeTime }],
        },
      };
    });
  }

  function updateDaySlot(day: string, field: 'open' | 'close', value: string) {
    if (!canEdit) return;
    setOpeningHours((prev) => {
      const currentDay = prev[day] || {
        closed: false,
        slots: [{ open: openTime, close: closeTime }],
      };
      const slots =
        currentDay.slots && currentDay.slots.length > 0
          ? [...currentDay.slots]
          : [{ open: openTime, close: closeTime }];
      slots[0] = { ...slots[0], [field]: value };
      return {
        ...prev,
        [day]: { ...currentDay, slots },
      };
    });
  }

  const cleanWaDigits = whatsappNumber.replace(/\D+/g, '');
  const whatsappDirectLink = cleanWaDigits
    ? `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
        `Hello ${name || 'Branch'}, verifying our HungryMania branch profile.`
      )}`
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
              Manage Branch Profile
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                verificationStatus === 'verified'
                  ? 'bg-green-100 text-[#0F7626]'
                  : verificationStatus === 'partial'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-700'
              }`}
            >
              {verificationStatus}
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            {name || 'Branch Details'}
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            Manage identity, cuisines &amp; pricing, services, facilities, amenities, payment methods, dietary options, social links, opening hours, and photos.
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
      ) : (
        <form onSubmit={handleSaveProfile} className="space-y-6 text-xs">
          {/* 1. Branch Identity, Pricing & Status */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              1. Branch Identity, Pricing &amp; Status
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Branch Name *
                </label>
                <input
                  type="text"
                  required
                  disabled={!canEdit}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Branch Code
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g. BR-01"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => canEdit && setIsActive((prev) => !prev)}
                  aria-pressed={isActive}
                  className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                    isActive
                      ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-extrabold">
                    <OptionIcon icon="check-circle-2" fallback="✓" />
                    <span>{isActive ? 'Active Branch' : 'Inactive Branch'}</span>
                  </span>
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                      isActive
                        ? 'bg-[#0F7626] text-white'
                        : 'border border-slate-300 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Price Range
                </label>
                <select
                  disabled={!canEdit}
                  value={priceRangeLabel}
                  onChange={(e) => handlePriceRangeSelect(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  <option value="">Select Price Range</option>
                  {priceRangeOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Price Tier
                </label>
                <select
                  disabled={!canEdit}
                  value={priceTier}
                  onChange={(e) => setPriceTier(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  <option value="">Select Price Tier</option>
                  {priceTierOptions.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.symbol} — {item.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                About / Description
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                placeholder="Branch overview, dining features, ambiance, or notes..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
              />
            </div>
          </div>

          {/* 2. Contact Info, Website & Verification */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900">
                2. Contact Information &amp; Website
              </h3>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+94 71 234 5678"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Branch Email
                </label>
                <input
                  type="email"
                  disabled={!canEdit}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="branch@hungrymania.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  WhatsApp Number
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+94 71 234 5678"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Website
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
              <h3 className="text-sm font-extrabold text-slate-900">
                3. Email &amp; WhatsApp Verification
              </h3>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">Email Verification</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      emailVerified
                        ? 'bg-green-100 text-[#0F7626]'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {emailVerified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
                {!emailVerified && canEdit && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSendOtp('email')}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-extrabold cursor-pointer"
                    >
                      {emailOtpSent ? 'Resend Code' : 'Send Email Code'}
                    </button>
                    {emailOtpSent && (
                      <>
                        <input
                          type="text"
                          placeholder="6-digit code"
                          value={emailOtpCode}
                          onChange={(e) => setEmailOtpCode(e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white w-28 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => void handleConfirmOtp('email')}
                          className="px-3 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                        >
                          Confirm
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">
                    WhatsApp Verification
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      whatsappVerified
                        ? 'bg-green-100 text-[#0F7626]'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {whatsappVerified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
                {!whatsappVerified && canEdit && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleSendOtp('whatsapp')}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-extrabold cursor-pointer"
                    >
                      {waOtpSent ? 'Resend Code' : 'Generate WhatsApp Code'}
                    </button>
                    {whatsappDirectLink && (
                      <a
                        href={whatsappDirectLink}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 font-extrabold"
                      >
                        WhatsApp ↗
                      </a>
                    )}
                    {waOtpSent && (
                      <>
                        <input
                          type="text"
                          placeholder="6-digit code"
                          value={waOtpCode}
                          onChange={(e) => setWaOtpCode(e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white w-28 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => void handleConfirmOtp('whatsapp')}
                          className="px-3 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                        >
                          Confirm
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. City Select, Address & Google Map Location */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              4. City, Address &amp; Google Map Location
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  City *
                </label>
                <select
                  required
                  disabled={!canEdit}
                  value={cityId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCityId(nextId);
                    const matched = cities.find((c) => String(c.id) === nextId);
                    if (matched) setCity(matched.name);
                  }}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                >
                  <option value="">Select City</option>
                  {cities.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Street Address *
                </label>
                <input
                  type="text"
                  required
                  disabled={!canEdit}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street address"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Latitude
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Longitude
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Google Place ID
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={googlePlaceId}
                  onChange={(e) => setGooglePlaceId(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Google Maps Link
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                />
              </div>
            </div>

            <BranchMapPicker
              latitude={latitude}
              longitude={longitude}
              googleMapsUrl={googleMapsUrl}
              canEdit={canEdit}
              onSelectCoordinates={(lat, lng, url, placeId) => {
                setLatitude(lat);
                setLongitude(lng);
                setGoogleMapsUrl(url);
                if (placeId) setGooglePlaceId(placeId);
              }}
              onUseCurrentGps={() => void handleUseCurrentGps()}
            />
          </div>

          {/* 5. Opening Hours */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                5. Opening Hours
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  Default Open / Close:
                </span>
                <input
                  type="time"
                  disabled={!canEdit}
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="px-2.5 py-1 rounded-xl border border-slate-300 bg-white font-bold"
                />
                <input
                  type="time"
                  disabled={!canEdit}
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="px-2.5 py-1 rounded-xl border border-slate-300 bg-white font-bold"
                />
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      setOpeningHours(buildDefaultHours(openTime, closeTime))
                    }
                    className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold cursor-pointer"
                  >
                    Apply to All Days
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {DAYS_OF_WEEK.map((day) => {
                const dayCfg = openingHours[day] || {
                  closed: false,
                  slots: [{ open: openTime, close: closeTime }],
                };
                const slot = dayCfg.slots?.[0] || {
                  open: openTime,
                  close: closeTime,
                };
                return (
                  <div
                    key={day}
                    className="p-3 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold capitalize text-slate-900">
                        {day}
                      </span>
                      <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={!canEdit}
                          checked={Boolean(dayCfg.closed)}
                          onChange={() => toggleDayClosed(day)}
                        />
                        <span>Closed</span>
                      </label>
                    </div>
                    {!dayCfg.closed && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="time"
                          disabled={!canEdit}
                          value={slot.open}
                          onChange={(e) =>
                            updateDaySlot(day, 'open', e.target.value)
                          }
                          className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold"
                        />
                        <span className="text-slate-400">-</span>
                        <input
                          type="time"
                          disabled={!canEdit}
                          value={slot.close}
                          onChange={(e) =>
                            updateDaySlot(day, 'close', e.target.value)
                          }
                          className="w-full px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6. Branch Photos (image_1 .. image_5 only) */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              6. Branch Photos (image_1 to image_5)
            </h3>

            <BranchImagesUploader
              images={branchImages}
              canEdit={canEdit}
              onUploadFiles={(files, slotIndex) =>
                void handleUploadBranchImages(files, slotIndex)
              }
              onRemoveSlot={(idx) =>
                setBranchImages((prev) =>
                  prev.map((img, i) => (i === idx ? null : img))
                )
              }
            />
          </div>

          {/* 7. Services, Cuisines, Facilities, Amenities, Payment Methods & Dietary Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3 md:col-span-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Services ({selectedServices.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {serviceOptions.map((item) => {
                  const selected = selectedServices.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleServiceKey(item.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={item.icon} fallback="🍽️" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3 md:col-span-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                Cuisines ({selectedCuisines.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {cuisineOptions.map((item) => {
                  const selected = selectedCuisines.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeySelection(setSelectedCuisines, item.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={item.icon} fallback="🍽️" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Facilities ({facilities.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {facilityOptions.map((item) => {
                  const selected = facilities.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeySelection(setFacilities, item.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={item.icon} fallback="🏢" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Amenities ({amenities.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {amenityOptions.map((item) => {
                  const selected = amenities.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeySelection(setAmenities, item.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={item.icon} fallback="✨" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Available Payment Methods ({paymentMethods.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {PAYMENT_METHOD_OPTIONS.map((pm) => {
                  const selected = paymentMethods.includes(pm.key);
                  return (
                    <button
                      key={pm.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeySelection(setPaymentMethods, pm.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={pm.icon} fallback="💳" />
                        <span>{pm.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">
                Dietary Options ({dietaryOptions.length} selected)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {dietaryMasterOptions.map((item) => {
                  const selected = dietaryOptions.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeySelection(setDietaryOptions, item.key)}
                      className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition cursor-pointer ${
                        selected
                          ? 'border-[#0F7626] bg-green-50/80 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 font-extrabold">
                        <OptionIcon icon={item.icon} fallback="🥗" />
                        <span>{item.label}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                          selected
                            ? 'bg-[#0F7626] text-white'
                            : 'border border-slate-300 text-transparent'
                        }`}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 8. Social Links */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              8. Social Links
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {socialOptions.map((opt) => (
                <div key={opt.key}>
                  <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 mb-1">
                    <OptionIcon icon={opt.icon} fallback="🔗" />
                    <span>{opt.label}</span>
                  </label>
                  <input
                    type="url"
                    disabled={!canEdit}
                    value={socialLinks[opt.key] || ''}
                    onChange={(e) =>
                      setSocialLinks((prev) => ({
                        ...prev,
                        [opt.key]: e.target.value,
                      }))
                    }
                    placeholder={opt.placeholder || `https://${opt.key}.com/...`}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                  />
                </div>
              ))}
            </div>
          </div>

          {canEdit && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer shadow-xs"
              >
                Save Branch Profile
              </button>
            </div>
          )}
        </form>
      )}

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}