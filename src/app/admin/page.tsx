// src/app/admin/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMenuForRole, ROLE_LABELS } from '@/config/adminMenu';
import { AuthUser, getStoredUser } from '@/lib/auth';

interface ExtraOverviewModule {
  key: string;
  label: string;
  href: string;
  scope: 'chain' | 'branch' | 'account';
  description: string;
}

const EXTRA_MODULES: ExtraOverviewModule[] = [
  {
    key: 'reviews',
    label: 'Reviews',
    href: '/admin/reviews',
    scope: 'branch',
    description: 'Manage customer reviews and ratings',
  },
  {
    key: 'reports',
    label: 'Reports',
    href: '/admin/reports',
    scope: 'branch',
    description: 'Filter reported issues, notify restaurants, and resolve duplicate cases',
  },
  {
    key: 'teams',
    label: 'Teams & Roles',
    href: '/admin/teams',
    scope: 'chain',
    description: 'Manage 1 Admin, up to 3 Managers, and up to 3 Staff accounts',
  },
  {
    key: 'profile',
    label: 'Profile',
    href: '/admin/profile',
    scope: 'account',
    description: 'View logged-in user details and change your password',
  },
];

export default function AdminOverviewPage() {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
  }, []);

  if (!user) return null;

  const baseSections = getMenuForRole(user.role_id).filter(
    (item) => item.key !== 'overview'
  );

  const existingHrefs = new Set(baseSections.map((item) => item.href));
  const mergedSections = [
    ...baseSections,
    ...EXTRA_MODULES.filter((mod) => !existingHrefs.has(mod.href)).map(
      (mod) => ({
        key: mod.key,
        label: mod.label,
        href: mod.href,
        scope: mod.scope,
        description: mod.description,
      })
    ),
  ];

  const roleTitle = ROLE_LABELS[user.role_id] || 'Merchant Account';

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            Welcome back, {user.name}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Account Role:{' '}
            <span className="font-bold text-slate-700">{roleTitle}</span>
          </p>
        </div>

        <Link
          href="/admin/profile"
          className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition"
        >
          My Profile &amp; Password
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {mergedSections.map((section) => {
          const customDesc =
            'description' in section && section.description
              ? section.description
              : `Open ${section.label.toLowerCase()} module`;

          return (
            <Link
              key={section.key}
              href={section.href}
              className="bg-white rounded-2xl border border-slate-200 hover:border-[#1B873D] p-5 transition shadow-2xs block"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-slate-900">
                  {section.label}
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                  {section.scope}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-2">{customDesc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}