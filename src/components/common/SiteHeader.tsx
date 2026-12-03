'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AUTH_TOKEN_KEY, AuthUser, getStoredUser } from '@/lib/auth';
import LoginModal from '@/components/auth/LoginModal';

interface SiteHeaderProps {
  showHowItWorks?: boolean;
}

export default function SiteHeader({ showHowItWorks = false }: SiteHeaderProps) {
  const [hasToken, setHasToken] = useState(false);
  const [userName, setUserName] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const syncAuthState = () => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    const storedUser = getStoredUser();
    setHasToken(Boolean(token));
    setUserName(storedUser?.name || null);
  };

  useEffect(() => {
    syncAuthState();
    window.addEventListener('storage', syncAuthState);
    return () => window.removeEventListener('storage', syncAuthState);
  }, []);

  const handleLoginSuccess = (user: AuthUser | null) => {
    setHasToken(true);
    setUserName(user?.name || getStoredUser()?.name || null);
  };

  return (
    <>
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#1B873D] text-white font-extrabold text-sm flex items-center justify-center shadow-2xs">
              HM
            </span>
            <div>
              <span className="text-base font-extrabold tracking-tight text-slate-900">
                HungryMania
              </span>
              <span className="block text-[10px] font-semibold text-slate-500 -mt-0.5">
                Discover • Pickup • Reserve
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-3">
            {showHowItWorks && (
              <Link
                href="/#how-it-works"
                className="hidden sm:inline-block text-xs font-bold text-slate-600 hover:text-[#1B873D] px-2.5 py-1.5 transition"
              >
                How It Works
              </Link>
            )}

            {hasToken ? (
              <Link
                href="/admin"
                className="px-4 py-2 rounded-xl bg-[#1B873D] hover:bg-[#146C30] text-white text-xs font-bold transition shadow-2xs"
              >
                {userName ? `Dashboard (${userName})` : 'Go to Dashboard'}
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Login
                </button>
                <Link
                  href="/register/restaurant"
                  className="px-4 py-2 rounded-xl bg-[#1B873D] hover:bg-[#146C30] text-white text-xs font-bold transition shadow-2xs"
                >
                  Register
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
      />
    </>
  );
}