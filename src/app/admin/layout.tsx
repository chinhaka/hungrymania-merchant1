// src/app/admin/layout.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AdminShell from '@/components/admin/AdminShell';
import { AuthUser, fetchCurrentUser, getAuthToken, getStoredUser } from '@/lib/auth';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    async function guard() {
      const token = getAuthToken();
      if (!token) {
        router.replace('/');
        return;
      }

      const current = await fetchCurrentUser();
      if (!active) return;

      if (!current) {
        router.replace('/');
        return;
      }

      setUser(current);
      setChecking(false);
    }

    guard();
    return () => {
      active = false;
    };
  }, [router]);

  if (checking && !user) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600">
        Loading workspace...
      </div>
    );
  }

  if (!user) return null;

  return <AdminShell user={user}>{children}</AdminShell>;
}