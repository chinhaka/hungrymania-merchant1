// src/app/admin/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMenuForRole, ROLE_LABELS } from '@/config/adminMenu';
import { AuthUser, getStoredUser } from '@/lib/auth';

export default function AdminOverviewPage() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  if (!user) return null;

  const sections = getMenuForRole(user.role_id).filter(
    (item) => item.key !== 'overview'
  );

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h2 className="text-base font-extrabold text-slate-900">
          Welcome back, {user.name}
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Role: <span className="font-bold text-slate-700">{ROLE_LABELS[user.role_id]}</span>{' '}
          (ID: {user.role_id})
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sections.map((section) => (
          <Link
            key={section.key}
            href={section.href}
            className="bg-white rounded-2xl border border-slate-200 hover:border-[#1B873D] p-5 transition shadow-2xs block"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">
                {section.label}
              </span>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                {section.scope}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              Open {section.label.toLowerCase()} module
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}