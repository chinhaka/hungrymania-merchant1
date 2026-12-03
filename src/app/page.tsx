'use client';

import { useState } from 'react';
import Link from 'next/link';
import SiteHeader from '@/components/common/SiteHeader';
import LoginModal from '@/components/auth/LoginModal';

export default function HomePage() {
  const [loginOpen, setLoginOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <SiteHeader showHowItWorks />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-gradient-to-br from-[#146C30] via-[#1B873D] to-[#125828] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-[11px] font-bold tracking-wide">
                <span>Smart Dining &amp; Restaurant Platform</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
                Great meals, effortless pickups, and seamless table bookings.
              </h1>

              <p className="text-sm sm:text-base text-green-100 max-w-2xl leading-relaxed">
                HungryMania connects diners with single restaurants and multi-branch
                networks—letting guests browse menus, check pickup and seating
                availability, and book tables while giving restaurant teams a unified
                operations workspace.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/register/restaurant"
                  className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold transition shadow-md"
                >
                  Register Your Restaurant &rarr;
                </Link>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="px-6 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/30 text-white text-xs sm:text-sm font-bold transition cursor-pointer"
                >
                  Partner &amp; Staff Login
                </button>
              </div>
            </div>

            {/* Smart Brand Summary Card */}
            <div className="lg:col-span-5">
              <div className="bg-white text-slate-900 rounded-3xl p-6 shadow-xl border border-green-900/10 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#1B873D]">
                      Built for Modern Restaurants
                    </p>
                    <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                      Single &amp; Multi-Branch Ready
                    </h2>
                  </div>
                  <span className="text-2xl">🍽️</span>
                </div>

                <div className="space-y-3.5 text-xs">
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-base">🛍️</span>
                    <div>
                      <div className="font-extrabold text-slate-900">
                        Pickup Ready Workflows
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Configure pickup support per branch and keep ordering
                        controls clear for guests and staff.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-base">🪑</span>
                    <div>
                      <div className="font-extrabold text-slate-900">
                        Table &amp; Seat Management
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Enable table bookings at registration and manage tables and
                        seating capacity in the admin portal.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <span className="text-base">👥</span>
                    <div>
                      <div className="font-extrabold text-slate-900">
                        Chain &amp; Branch Role Access
                      </div>
                      <p className="text-slate-600 mt-0.5">
                        Dedicated permissions for chain admins, managers, and
                        staff alongside branch teams.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100">
                  <span className="text-slate-500 font-medium">
                    Already onboarded?
                  </span>
                  <div className="flex items-center gap-3 font-bold">
                    <button
                      type="button"
                      onClick={() => setLoginOpen(true)}
                      className="text-[#1B873D] hover:underline cursor-pointer"
                    >
                      Login
                    </button>
                    <span className="text-slate-300">|</span>
                    <Link
                      href="/register/restaurant"
                      className="text-slate-700 hover:underline"
                    >
                      Register
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature / Brand Details Section */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-extrabold uppercase tracking-wider text-[#1B873D]">
              Why HungryMania
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Everything your restaurant needs from day one
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-2">
              Start with a single restaurant or launch a multi-branch network with
              custom opening hours, service flags, menus, and team accounts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-2">
              <div className="text-xs font-extrabold text-[#1B873D] uppercase">
                01 • Onboarding
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Fast Restaurant Setup
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Register a single restaurant or chain (up to 3 branches at signup),
                upload brand logos and branch photos, set weekly opening slots, and
                toggle pickup or booking support.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-2">
              <div className="text-xs font-extrabold text-[#1B873D] uppercase">
                02 • Operations
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Menus, Tables &amp; Offers
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Organize menus, configure dining tables and seating capacity, run
                discounts and promotions, and keep every branch aligned.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-2">
              <div className="text-xs font-extrabold text-[#1B873D] uppercase">
                03 • Access Control
              </div>
              <h3 className="text-base font-extrabold text-slate-900">
                Team &amp; Role Management
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Manage chain-level and branch-level accounts with clear role
                boundaries so the right people handle daily operations.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <span className="font-extrabold text-slate-800">HungryMania</span> —
            Smart Restaurant &amp; Dining Platform
          </div>
          <div className="flex items-center gap-5 font-semibold">
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="hover:text-[#1B873D] transition cursor-pointer"
            >
              Login
            </button>
            <Link
              href="/register/restaurant"
              className="hover:text-[#1B873D] transition"
            >
              Register Restaurant
            </Link>
            <Link href="/admin" className="hover:text-[#1B873D] transition">
              Admin Portal
            </Link>
          </div>
        </div>
      </footer>

      <LoginModal isOpen={loginOpen} onClose={() => setLoginOpen(false)} />
    </div>
  );
}