'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SiteHeader from '@/components/common/SiteHeader';
import LoginModal from '@/components/auth/LoginModal';

const IMAGE_BASE_URL =
  process.env.NEXT_PUBLIC_IMAGE_BASE_URL ||
  'https://admin.hungrymania.com/uploads/';

function CheckBadgeIcon() {
  return (
    <svg
      className="w-7 h-7 text-[#0F7626]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg
      className="w-6 h-6 text-[#D97706]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 21h18" />
      <path d="M5 21V7l8-4v18" />
      <path d="M19 21V11l-6-4" />
      <path d="M9 9v.01" />
      <path d="M9 12v.01" />
      <path d="M9 15v.01" />
      <path d="M9 18v.01" />
    </svg>
  );
}

function LoginArrowIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      <polyline points="10 17 15 12 10 7" />
      <line x1="15" y1="12" x2="3" y2="12" />
    </svg>
  );
}

function HomeOutlineIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

export default function RestaurantRegistrationSuccessPage() {
  const router = useRouter();
  const [summary, setSummary] = useState(null);
  const [loginOpen, setLoginOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedData = sessionStorage.getItem(
      'hungrymenia_registered_restaurant'
    );
    if (!storedData) {
      router.replace('/');
      return;
    }

    try {
      setSummary(JSON.parse(storedData));
    } catch (e) {
      console.error('Failed to parse registration summary', e);
      router.replace('/');
    }
  }, [router]);

  if (!summary) {
    return (
      <div className="min-h-screen bg-amber-50/30 flex items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-amber-200 border-t-[#0F7626]" />
      </div>
    );
  }

  const { restaurant, createdBranches } = summary;

  const getImageUrl = (path) => {
    if (!path) return null;
    return path.startsWith('http') ? path : `${IMAGE_BASE_URL}${path}`;
  };

  const handleGoHome = () => {
    router.push('/');
  };

  const primaryTitle =
    restaurant?.name || createdBranches?.[0]?.name || 'Your Restaurant';

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/40 via-slate-50 to-green-50/30 text-slate-900 flex flex-col">
      <SiteHeader />

      <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Confirmation Card with Logo Green + Amber Accents */}
          <section className="bg-white rounded-3xl overflow-hidden shadow-2xs border border-amber-500/25">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#0F7626] via-[#1B873D] to-[#F59E0B]" />
            <div className="p-7 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-green-50 border border-[#0F7626]/25 flex items-center justify-center shrink-0">
                  <CheckBadgeIcon />
                </div>
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 text-[#B45309] border border-amber-300/70">
                    Onboarding Confirmed
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1.5">
                    Registration Complete
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-xl leading-relaxed">
                    <span className="font-bold text-[#0F7626]">
                      {primaryTitle}
                    </span>{' '}
                    is now registered on HungryMania. Review your business and
                    branch summary below or log in to open your workspace.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="inline-flex items-center justify-center gap-2 bg-[#0F7626] hover:bg-[#0B5A1C] text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-2xs transition cursor-pointer"
                >
                  <LoginArrowIcon />
                  <span>Login</span>
                </button>

                <button
                  type="button"
                  onClick={handleGoHome}
                  className="inline-flex items-center justify-center gap-2 bg-amber-50 hover:bg-amber-100 text-[#92400E] border border-amber-300 px-4 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer"
                >
                  <HomeOutlineIcon />
                  <span>Home</span>
                </button>
              </div>
            </div>
          </section>

          {/* Restaurant / Brand Summary Card */}
          {restaurant && (
            <section className="bg-white rounded-3xl p-6 shadow-2xs border border-slate-200/90 space-y-5">
              <div className="flex items-center justify-between border-b border-amber-100 pb-3.5">
                <h2 className="text-xs font-extrabold text-[#0F7626] uppercase tracking-wider">
                  Restaurant Profile
                </h2>
                <span className="text-[11px] font-bold text-[#B45309] bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  Account Summary
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
                {restaurant.logo ? (
                  <img
                    src={getImageUrl(restaurant.logo) || ''}
                    alt={`${restaurant.name || 'Restaurant'} Logo`}
                    className="w-20 h-20 object-cover rounded-2xl border border-amber-200 bg-amber-50/40 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                    <BuildingIcon />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs w-full">
                  <div>
                    <span className="text-slate-400 font-medium block">
                      Restaurant Name
                    </span>
                    <p className="font-bold text-slate-900 text-sm mt-0.5">
                      {restaurant.name || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">
                      Registration No.
                    </span>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {restaurant.registration_number || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">
                      Business Email
                    </span>
                    <p className="font-bold text-slate-900 mt-0.5 break-all">
                      {restaurant.email || 'N/A'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 font-medium block">
                      Business Phone
                    </span>
                    <p className="font-bold text-slate-900 mt-0.5">
                      {restaurant.phone || 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Registered Branches Summary */}
          <section className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                Registered Branches ({createdBranches?.length || 0})
              </h2>
              <Link
                href="/"
                className="text-xs font-bold text-[#0F7626] hover:underline"
              >
                Back to Home
              </Link>
            </div>

            {createdBranches &&
              createdBranches.map((branch, idx) => {
                const photos = [
                  branch.image_1,
                  branch.image_2,
                  branch.image_3,
                  branch.image_4,
                  branch.image_5,
                ].filter(Boolean);

                return (
                  <div
                    key={idx}
                    className="bg-white rounded-3xl p-6 shadow-2xs border border-slate-200/90 hover:border-amber-400/70 transition space-y-4"
                  >
                    <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        Branch #{idx + 1}: {branch.name}
                      </h3>
                      <span className="bg-green-50 text-[#0F7626] text-[11px] font-bold px-3 py-1 rounded-full border border-[#0F7626]/25">
                        Active
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                      <div>
                        <span className="text-slate-400 font-medium block">
                          Address
                        </span>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {branch.address}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">
                          Contact Phone
                        </span>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {branch.phone}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400 font-medium block">
                          Operating Hours
                        </span>
                        <p className="font-bold text-slate-900 mt-0.5">
                          {branch.open_time || '08:00'} -{' '}
                          {branch.close_time || '22:00'}
                        </p>
                      </div>
                    </div>

                    {photos.length > 0 && (
                      <div className="pt-2">
                        <span className="text-xs font-bold text-slate-700 block mb-2">
                          Branch Photos
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                          {photos.map((photo, pIdx) => (
                            <img
                              key={pIdx}
                              src={getImageUrl(photo) || ''}
                              alt={`Branch ${idx + 1} Photo ${pIdx + 1}`}
                              className="h-20 w-full object-cover rounded-xl border border-amber-200/80"
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </section>
        </div>
      </main>

      <LoginModal isOpen={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}