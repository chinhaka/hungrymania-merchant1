'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

export interface MerchantSessionUser {
  id?: number | string;
  name?: string;
  email?: string;
  role_id?: number;
  role_name?: string | null;
  restaurant_id?: number | string | null;
  branch_id?: number | string | null;
  restaurant_name?: string | null;
  branch_name?: string | null;
  city?: string | null;
}

export interface StoredMerchantSession {
  scope?: 'chain' | 'branch' | string;
  role_id?: number | null;
  role_name?: string | null;
  restaurant_id?: number | string | null;
  branch_id?: number | string | null;
  restaurant_name?: string | null;
  branch_name?: string | null;
  city?: string | null;
  restaurant?: {
    id?: number | string | null;
    name?: string | null;
    city?: string | null;
  } | null;
  branch?: {
    id?: number | string | null;
    name?: string | null;
    city?: string | null;
  } | null;
  user?: MerchantSessionUser | null;
}

interface NavItem {
  label: string;
  href: string;
  badge?: string;
  icon: React.ReactNode;
}

function getRoleName(roleId?: number | null, explicitName?: string | null): string {
  if (explicitName && explicitName.trim() !== '') {
    return explicitName.trim();
  }
  switch (Number(roleId ?? 0)) {
    case 25:
      return 'Chain Admin';
    case 26:
      return 'Chain Manager';
    case 27:
      return 'Chain Staff';
    case 50:
      return 'Branch Admin';
    case 51:
      return 'Branch Manager';
    case 52:
      return 'Branch Staff';
    default:
      return 'Merchant User';
  }
}

function GridIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M3 9l1.5-5h15L21 9" />
      <path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" />
      <path d="M5 12v8h14v-8" />
    </svg>
  );
}

function MenuBookIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function TableIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M3 10h18" />
      <path d="M5 10v9" />
      <path d="M19 10v9" />
      <path d="M8 10V6h8v4" />
    </svg>
  );
}

function CalendarCheckIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M9 16l2 2 4-4" />
    </svg>
  );
}

function ReceiptIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M4 2v20l3-2 3 2 3-2 3 2 3-2 1 1V2l-1 1-3-1-3 1-3-1-3 1-3-1z" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <circle cx="7" cy="7" r="1" />
    </svg>
  );
}

function MegaphoneIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z" />
      <path d="M16 8.5a5 5 0 0 1 0 7" />
    </svg>
  );
}

function StarIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}

function FlagIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" />
      <line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function UserCircleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="10" r="3" />
      <path d="M6.5 18.5a7 7 0 0 1 11 0" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

export default function AdminDashboardShell({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSession] = useState<StoredMerchantSession | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      router.replace('/');
      return;
    }

    const storedUser = getStoredUser();
    let parsedMerchant: StoredMerchantSession = {};
    try {
      const raw = localStorage.getItem('hungrymenia_merchant_session');
      if (raw) parsedMerchant = JSON.parse(raw);
    } catch {
      parsedMerchant = {};
    }

    const roleId = Number(parsedMerchant.role_id ?? storedUser?.role_id ?? 50);
    const scope =
      parsedMerchant.scope ||
      (roleId > 0 && roleId < 50 ? 'chain' : 'branch');

    setSession({
      ...parsedMerchant,
      role_id: roleId,
      scope,
      restaurant_id:
        parsedMerchant.restaurant_id ??
        parsedMerchant.restaurant?.id ??
        storedUser?.restaurant_id ??
        null,
      branch_id:
        parsedMerchant.branch_id ??
        parsedMerchant.branch?.id ??
        storedUser?.branch_id ??
        null,
      restaurant_name:
        parsedMerchant.restaurant_name ??
        parsedMerchant.restaurant?.name ??
        parsedMerchant.user?.restaurant_name ??
        storedUser?.restaurant_name ??
        null,
      branch_name:
        parsedMerchant.branch_name ??
        parsedMerchant.branch?.name ??
        parsedMerchant.user?.branch_name ??
        storedUser?.branch_name ??
        null,
      city:
        parsedMerchant.city ??
        parsedMerchant.restaurant?.city ??
        parsedMerchant.branch?.city ??
        parsedMerchant.user?.city ??
        (storedUser as { city?: string | null } | null)?.city ??
        null,
      user: parsedMerchant.user || storedUser || null,
    });
  }, [router]);

  const handleLogout = async () => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem(AUTH_TOKEN_KEY)
        : null;

    if (token) {
      try {
        await fetch(`${API_URL}/logout`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
      } catch {
        // Proceed with local cleanup even if network call fails
      }
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem('hungrymenia_user');
      localStorage.removeItem('hungrymenia_merchant_session');
    }

    router.replace('/');
  };

  const roleId = Number(session?.role_id ?? 25);
  const isChainScope = session?.scope === 'chain' || (roleId >= 25 && roleId <= 49);
  const isBranchViewOnly = isChainScope && roleId === 27;
  const hasFullChainAccess = isChainScope && (roleId === 25 || roleId === 26);

  const navItems: NavItem[] = isChainScope
    ? [
        { label: 'Overview', href: '/admin', icon: <GridIcon /> },
        {
          label: 'Branches',
          href: '/admin/branches',
          badge: isBranchViewOnly ? 'View Only' : undefined,
          icon: <StoreIcon />,
        },
        { label: 'Chain Menus', href: '/admin/menus', icon: <MenuBookIcon /> },
        { label: 'Discounts', href: '/admin/discounts', icon: <TagIcon /> },
        { label: 'Promotions', href: '/admin/promotions', icon: <MegaphoneIcon /> },
        { label: 'Reviews', href: '/admin/reviews', icon: <StarIcon /> },
        { label: 'Reports', href: '/admin/reports', icon: <FlagIcon /> },
        ...(hasFullChainAccess
          ? [{ label: 'Teams & Roles', href: '/admin/teams', icon: <UsersIcon /> }]
          : []),
        { label: 'Profile', href: '/admin/profile', icon: <UserCircleIcon /> },
      ]
    : [
        { label: 'Overview', href: '/admin', icon: <GridIcon /> },
        { label: 'Branch Profile', href: '/admin/branch', icon: <StoreIcon /> },
        { label: 'Branch Menu', href: '/admin/menus', icon: <MenuBookIcon /> },
        { label: 'Manage Tables', href: '/admin/tables', icon: <TableIcon /> },
        { label: 'Reservations', href: '/admin/reservations', icon: <CalendarCheckIcon /> },
        { label: 'Orders', href: '/admin/orders', icon: <ReceiptIcon /> },
        { label: 'Discounts', href: '/admin/discounts', icon: <TagIcon /> },
        { label: 'Promotions', href: '/admin/promotions', icon: <MegaphoneIcon /> },
        { label: 'Reviews', href: '/admin/reviews', icon: <StarIcon /> },
        { label: 'Reports', href: '/admin/reports', icon: <FlagIcon /> },
        { label: 'Branch Team', href: '/admin/teams', icon: <UsersIcon /> },
        { label: 'Profile', href: '/admin/profile', icon: <UserCircleIcon /> },
      ];

  const userName = session?.user?.name || 'Merchant User';
  const roleName = getRoleName(
    roleId,
    session?.role_name || session?.user?.role_name
  );
  const restaurantName =
    session?.restaurant_name ||
    session?.restaurant?.name ||
    session?.branch_name ||
    session?.branch?.name ||
    session?.user?.restaurant_name ||
    session?.user?.branch_name ||
    'HungryMania Partner';
  const cityName =
    session?.city ||
    session?.restaurant?.city ||
    session?.branch?.city ||
    session?.user?.city ||
    '';

  const headerTitle =
    title || (isChainScope ? 'Chain Management Portal' : 'Branch Operations Portal');
  const headerSubtitle =
    subtitle ||
    (isBranchViewOnly
      ? 'View-only branch access enabled for your role'
      : isChainScope
        ? 'Manage your branches, chain menus, and team'
        : 'Manage your menu, tables, reservations, orders, and branch settings');

  const SidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
        <Link href="/admin" className="flex items-center">
          <img
            src="/images/hungrymania-logo.webp"
            alt="HungryMania"
            className="h-8 w-auto object-contain"
          />
        </Link>
        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-100 text-[#B45309] border border-amber-300/60">
          {isChainScope ? 'Chain' : 'Branch'}
        </span>
      </div>

      <div className="px-4 py-3.5 border-b border-slate-100 bg-slate-50/70">
        <p className="text-xs font-extrabold text-slate-900 truncate">
          {restaurantName}
        </p>
        {cityName && (
          <p className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
            {cityName}
          </p>
        )}
        <p className="text-[11px] text-slate-500 truncate mt-1">
          {userName} · <span className="font-bold text-[#0F7626]">{roleName}</span>
        </p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                isActive
                  ? 'bg-[#0F7626] text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-green-50/70 hover:text-[#0F7626]'
              }`}
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                    isActive
                      ? 'bg-amber-300 text-slate-950'
                      : 'bg-amber-100 text-[#B45309]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-100 space-y-1.5">
        <Link
          href="/"
          className="flex items-center justify-center w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
        >
          View Public Site
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition cursor-pointer"
        >
          <LogoutIcon />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );


  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex">
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/50"
          onClick={() => setMobileOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()}>{SidebarContent}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                {headerTitle}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                {headerSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isBranchViewOnly && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-[#B45309] border border-amber-300/70">
                View Only
              </span>
            )}
            <span className="hidden md:inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-800 border border-slate-200">
              {restaurantName}
              {cityName ? ` · ${cityName}` : ''}
            </span>
            <span className="hidden sm:inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold bg-green-50 text-[#0F7626] border border-[#0F7626]/20">
              {userName} · {roleName}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}