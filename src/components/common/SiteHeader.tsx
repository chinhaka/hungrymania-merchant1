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
      <header className="bg-white border-b border-amber-500/20 sticky top-0 z-30 shadow-2xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center shrink-0">
            <img
              src="/images/hungrymania-logo.webp"
              alt="HungryMania"
              className="h-9 sm:h-10 w-auto object-contain"
            />
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-3">
            {showHowItWorks && (
              <Link
                href="/#how-it-works"
                className="hidden sm:inline-block text-xs font-bold text-slate-700 hover:text-[#0F7626] px-2.5 py-1.5 transition"
              >
                How It Works
              </Link>
            )}

            {hasToken ? (
              <Link
                href="/admin"
                className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-bold transition shadow-2xs"
              >
                {userName ? `Dashboard (${userName})` : 'Go to Dashboard'}
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setLoginOpen(true)}
                  className="px-4 py-2 rounded-xl border border-[#F59E0B] bg-amber-50/70 hover:bg-amber-100/80 text-[#0F7626] text-xs font-bold transition cursor-pointer"
                >
                  Login
                </button>
                <Link
                  href="/register/restaurant"
                  className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-bold transition shadow-2xs"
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