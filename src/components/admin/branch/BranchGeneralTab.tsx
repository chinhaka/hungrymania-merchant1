'use client';

import React, { useState } from 'react';
import { getMasterOptions } from '@/lib/restaurantMasterData';
import DragDropImageZone from './DragDropImageZone';
import BranchMapPicker from './BranchMapPicker';
import OptionIcon from './OptionIcon';
import { CityOption, MasterOptionItem, PAYMENT_METHOD_OPTIONS } from './types';

interface BranchGeneralTabProps {
  canEdit: boolean;
  name: string;
  setName: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  cuisines?: string[];
  setCuisines?: React.Dispatch<React.SetStateAction<string[]>>;
  cuisineLabel?: string;
  setCuisineLabel?: (v: string) => void;
  priceRangeLabel?: string;
  setPriceRangeLabel?: (v: string) => void;
  priceTier?: string;
  setPriceTier?: (v: string) => void;
  website?: string;
  setWebsite?: (v: string) => void;
  socialLinks?: Record<string, string>;
  setSocialLinks?: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  supportsBooking: boolean;
  setSupportsBooking: (v: boolean) => void;
  supportsPickup: boolean;
  setSupportsPickup: (v: boolean) => void;

  logoUrl: string;
  coverPhotoUrl: string;
  galleryPhotos: string[];
  setGalleryPhotos: React.Dispatch<React.SetStateAction<string[]>>;
  onUploadMedia: (slot: 'logo' | 'cover' | 'gallery', file: File) => void;

  phone: string;
  setPhone: (v: string) => void;
  email: string;
  setEmail: (v: string) => void;
  whatsappNumber: string;
  setWhatsappNumber: (v: string) => void;

  emailVerified: boolean;
  whatsappVerified: boolean;
  emailOtpSent: boolean;
  emailOtpCode: string;
  setEmailOtpCode: (v: string) => void;
  waOtpSent: boolean;
  waOtpCode: string;
  setWaOtpCode: (v: string) => void;
  onSendOtp: (channel: 'email' | 'whatsapp') => void;
  onConfirmOtp: (channel: 'email' | 'whatsapp') => void;

  cities: CityOption[];
  cityId: string;
  setCityId: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  address: string;
  setAddress: (v: string) => void;
  latitude: string;
  setLatitude: (v: string) => void;
  longitude: string;
  setLongitude: (v: string) => void;
  googlePlaceId: string;
  setGooglePlaceId: (v: string) => void;
  googleMapsUrl: string;
  setGoogleMapsUrl: (v: string) => void;
  onUseCurrentGps: () => void;

  facilities?: string[];
  setFacilities?: React.Dispatch<React.SetStateAction<string[]>>;
  amenities?: string[];
  setAmenities?: React.Dispatch<React.SetStateAction<string[]>>;
  paymentMethods: string[];
  setPaymentMethods: React.Dispatch<React.SetStateAction<string[]>>;
  dietaryOptions?: string[];
  setDietaryOptions?: React.Dispatch<React.SetStateAction<string[]>>;
  onSubmit: (e: React.FormEvent) => void;
}

export default function BranchGeneralTab(props: BranchGeneralTabProps) {
  const {
    canEdit,
    name,
    setName,
    description,
    setDescription,
    cuisines,
    setCuisines,
    cuisineLabel = '',
    setCuisineLabel,
    priceRangeLabel = '',
    setPriceRangeLabel,
    priceTier = '',
    setPriceTier,
    website = '',
    setWebsite,
    socialLinks = {},
    setSocialLinks,
    supportsBooking,
    setSupportsBooking,
    supportsPickup,
    setSupportsPickup,
    logoUrl,
    coverPhotoUrl,
    galleryPhotos,
    setGalleryPhotos,
    onUploadMedia,
    phone,
    setPhone,
    email,
    setEmail,
    whatsappNumber,
    setWhatsappNumber,
    emailVerified,
    whatsappVerified,
    emailOtpSent,
    emailOtpCode,
    setEmailOtpCode,
    waOtpSent,
    waOtpCode,
    setWaOtpCode,
    onSendOtp,
    onConfirmOtp,
    cities,
    cityId,
    setCityId,
    city,
    setCity,
    address,
    setAddress,
    latitude,
    setLatitude,
    longitude,
    setLongitude,
    googlePlaceId,
    setGooglePlaceId,
    googleMapsUrl,
    setGoogleMapsUrl,
    onUseCurrentGps,
    facilities = [],
    setFacilities,
    amenities = [],
    setAmenities,
    paymentMethods,
    setPaymentMethods,
    dietaryOptions = [],
    setDietaryOptions,
    onSubmit,
  } = props;

  const [openSection, setOpenSection] = useState<string>('identity');
  const [localCuisines, setLocalCuisines] = useState<string[]>(() =>
    cuisineLabel
      ? cuisineLabel
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  );

  const activeCuisines = cuisines ?? localCuisines;
  const activeSetCuisines = setCuisines ?? setLocalCuisines;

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

  function toggleKeyInSetter(
    setter: React.Dispatch<React.SetStateAction<string[]>> | undefined,
    id: string
  ) {
    if (!canEdit || !setter) return;
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleCuisineKey(key: string) {
    if (!canEdit) return;
    activeSetCuisines((prev) => {
      const next = prev.includes(key)
        ? prev.filter((item) => item !== key)
        : [...prev, key];
      setCuisineLabel?.(next.join(','));
      return next;
    });
  }

  function toggleServiceKey(key: string) {
    if (!canEdit) return;
    if (key === 'table_booking') {
      setSupportsBooking(!supportsBooking);
    } else if (key === 'pickup') {
      setSupportsPickup(!supportsPickup);
    }
  }

  const cleanWaDigits = whatsappNumber.replace(/\D+/g, '');
  const whatsappDirectLink = cleanWaDigits
    ? `https://wa.me/${cleanWaDigits}?text=${encodeURIComponent(
        `Hello ${name || 'Branch'}, verifying our HungryMania branch profile.`
      )}`
    : null;

  return (
    <form onSubmit={onSubmit} className="space-y-4 text-xs">
      {/* Accordion 1: Basic Identity & Pricing */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'identity' ? '' : 'identity')}
          className="w-full px-6 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              1. Basic Identity, Pricing &amp; Description
            </h3>
            <p className="text-[11px] text-slate-500">
              Branch name, price tier/range &amp; description
            </p>
          </div>
          <span className="text-slate-500 font-extrabold">
            {openSection === 'identity' ? '▲' : '▼'}
          </span>
        </button>

        {openSection === 'identity' && (
          <div className="p-6 space-y-4 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                <label className="block font-bold text-slate-700 mb-1">Price Range</label>
                <select
                  disabled={!canEdit || !setPriceRangeLabel}
                  value={priceRangeLabel}
                  onChange={(e) => {
                    const key = e.target.value;
                    setPriceRangeLabel?.(key);
                    const matched = priceRangeOptions.find((item) => item.key === key);
                    if (matched?.tier_key && setPriceTier) {
                      setPriceTier(matched.tier_key);
                    }
                  }}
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
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Price Tier</label>
                <select
                  disabled={!canEdit || !setPriceTier}
                  value={priceTier}
                  onChange={(e) => setPriceTier?.(e.target.value)}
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
                Branch Description
              </label>
              <textarea
                rows={3}
                disabled={!canEdit}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell diners about ambiance, signature dishes, parking, and seating..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
              />
            </div>
          </div>
        )}
      </div>

      {/* Accordion 2: Logo, Cover & Gallery */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'media' ? '' : 'media')}
          className="w-full px-6 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              2. Logo, Cover Photo &amp; Gallery
            </h3>
            <p className="text-[11px] text-slate-500">
              Drag &amp; drop branch branding images and interior/food photos
            </p>
          </div>
          <span className="text-slate-500 font-extrabold">
            {openSection === 'media' ? '▲' : '▼'}
          </span>
        </button>

        {openSection === 'media' && (
          <div className="p-6 space-y-5 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <DragDropImageZone
                label="Branch Logo"
                hint="Square PNG/JPG/WEBP (recommended 400x400)"
                previewUrl={logoUrl}
                canEdit={canEdit}
                aspectClass="h-36"
                onFileSelected={(file) => onUploadMedia('logo', file)}
              />
              <DragDropImageZone
                label="Branch Cover Banner"
                hint="Wide landscape image (recommended 1200x500)"
                previewUrl={coverPhotoUrl}
                canEdit={canEdit}
                aspectClass="h-36"
                onFileSelected={(file) => onUploadMedia('cover', file)}
              />
            </div>

            <div className="space-y-3">
              <DragDropImageZone
                label={`Gallery Photos (${galleryPhotos.length})`}
                hint="Drop a photo to add it to your branch gallery"
                canEdit={canEdit}
                aspectClass="h-24"
                onFileSelected={(file) => onUploadMedia('gallery', file)}
              />

              {galleryPhotos.length > 0 && (
                <div className="flex flex-wrap gap-3 pt-1">
                  {galleryPhotos.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white w-28 h-20"
                    >
                      <img
                        src={url}
                        alt={`Gallery ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() =>
                            setGalleryPhotos((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Accordion 3: Contact Info, Website, Social Links & Verification */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'contact' ? '' : 'contact')}
          className="w-full px-6 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              3. Contact Details, Social Links &amp; Verification
            </h3>
            <p className="text-[11px] text-slate-500">
              Phone, email, WhatsApp, website, social links &amp; OTP verification
            </p>
          </div>
          <span className="text-slate-500 font-extrabold">
            {openSection === 'contact' ? '▲' : '▼'}
          </span>
        </button>

        {openSection === 'contact' && (
          <div className="p-6 space-y-5 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
                  disabled={!canEdit || !setWebsite}
                  value={website}
                  onChange={(e) => setWebsite?.(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {socialOptions.map((opt) => (
                <div key={opt.key}>
                  <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 mb-1">
                    <OptionIcon icon={opt.icon} fallback="🔗" />
                    <span>{opt.label}</span>
                  </label>
                  <input
                    type="url"
                    disabled={!canEdit || !setSocialLinks}
                    value={socialLinks[opt.key] || ''}
                    onChange={(e) =>
                      setSocialLinks?.((prev) => ({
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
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
                      onClick={() => onSendOtp('email')}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-extrabold cursor-pointer"
                    >
                      {emailOtpSent ? 'Resend Code' : 'Send Email OTP'}
                    </button>
                    {emailOtpSent && (
                      <>
                        <input
                          type="text"
                          placeholder="6-digit OTP"
                          value={emailOtpCode}
                          onChange={(e) => setEmailOtpCode(e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white w-28 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => onConfirmOtp('email')}
                          className="px-3 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                        >
                          Verify
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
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
                      onClick={() => onSendOtp('whatsapp')}
                      className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-extrabold cursor-pointer"
                    >
                      {waOtpSent ? 'Resend Code' : 'Generate WhatsApp OTP'}
                    </button>
                    {whatsappDirectLink && (
                      <a
                        href={whatsappDirectLink}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 font-extrabold"
                      >
                        Open WhatsApp ↗
                      </a>
                    )}
                    {waOtpSent && (
                      <>
                        <input
                          type="text"
                          placeholder="6-digit OTP"
                          value={waOtpCode}
                          onChange={(e) => setWaOtpCode(e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white w-28 font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => onConfirmOtp('whatsapp')}
                          className="px-3 py-1.5 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
                        >
                          Verify
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Accordion 4: City, Address & Interactive Google Map Pin */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'location' ? '' : 'location')}
          className="w-full px-6 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              4. City, Address &amp; Google Map Location
            </h3>
            <p className="text-[11px] text-slate-500">
              Select city, street address, and pin exact branch location on the map
            </p>
          </div>
          <span className="text-slate-500 font-extrabold">
            {openSection === 'location' ? '▲' : '▼'}
          </span>
        </button>

        {openSection === 'location' && (
          <div className="p-6 space-y-4 border-t border-slate-200">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  City *
                </label>
                {cities.length > 0 ? (
                  <select
                    disabled={!canEdit}
                    value={cityId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCityId(nextId);
                      const found = cities.find((c) => String(c.id) === nextId);
                      if (found) setCity(found.name);
                    }}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                  >
                    <option value="">-- Select City --</option>
                    {cities.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Select or enter city"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                  />
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="No. 12, Main Street..."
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
                  placeholder="6.9271000"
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
                  placeholder="79.8612000"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Google Place ID (Optional)
                </label>
                <input
                  type="text"
                  disabled={!canEdit}
                  value={googlePlaceId}
                  onChange={(e) => setGooglePlaceId(e.target.value)}
                  placeholder="ChIJ..."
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
                  placeholder="https://www.google.com/maps?q=..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900"
                />
              </div>
            </div>

            <BranchMapPicker
              latitude={latitude}
              longitude={longitude}
              googleMapsUrl={googleMapsUrl}
              canEdit={canEdit}
              onSelectCoordinates={(lat, lng, url) => {
                setLatitude(lat);
                setLongitude(lng);
                setGoogleMapsUrl(url);
              }}
              onUseCurrentGps={onUseCurrentGps}
            />
          </div>
        )}
      </div>

      {/* Accordion 5: Services, Cuisines, Facilities, Amenities, Payment Methods & Dietary Options */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setOpenSection(openSection === 'payments' ? '' : 'payments')}
          className="w-full px-6 py-4 flex items-center justify-between text-left bg-slate-50/70 hover:bg-slate-100/70 cursor-pointer"
        >
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              5. Services, Cuisines, Facilities, Amenities, Payment Methods &amp; Dietary Options
            </h3>
            <p className="text-[11px] text-slate-500">
              {selectedServices.length} services · {activeCuisines.length} cuisines ·{' '}
              {facilities.length} facilities · {amenities.length} amenities ·{' '}
              {paymentMethods.length} payments · {dietaryOptions.length} dietary
            </p>
          </div>
          <span className="text-slate-500 font-extrabold">
            {openSection === 'payments' ? '▲' : '▼'}
          </span>
        </button>

        {openSection === 'payments' && (
          <div className="p-6 border-t border-slate-200 space-y-6">
            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Services</h4>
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

            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Cuisines</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {cuisineOptions.map((item) => {
                  const selected = activeCuisines.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleCuisineKey(item.key)}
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

            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Facilities</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {facilityOptions.map((item) => {
                  const selected = facilities.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeyInSetter(setFacilities, item.key)}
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

            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Amenities</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {amenityOptions.map((item) => {
                  const selected = amenities.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeyInSetter(setAmenities, item.key)}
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

            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Payment Methods</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {PAYMENT_METHOD_OPTIONS.map((pm) => {
                  const selected = paymentMethods.includes(pm.key);
                  return (
                    <button
                      key={pm.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeyInSetter(setPaymentMethods, pm.key)}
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

            <div>
              <h4 className="font-extrabold text-slate-800 mb-2.5">Dietary Options</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {dietaryMasterOptions.map((item) => {
                  const selected = dietaryOptions.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => toggleKeyInSetter(setDietaryOptions, item.key)}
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
        )}
      </div>

      {canEdit && (
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer shadow-xs"
          >
            Save All Branch Changes
          </button>
        </div>
      )}
    </form>
  );
}