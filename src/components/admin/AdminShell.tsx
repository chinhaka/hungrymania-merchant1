'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getMenuForRole, ROLE_LABELS } from '@/config/adminMenu';
import { AuthUser, logoutAndRedirect } from '@/lib/auth';

interface AdminShellProps {
  user: AuthUser;
  children: React.ReactNode;
}

export default function AdminShell({ user, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const menuItems = getMenuForRole(user.role_id);
  const roleLabel = ROLE_LABELS[user.role_id] || `Role #${user.role_id}`;
  const isChainScope = user.role_id >= 25 && user.role_id <= 49;

  const handleLogout = async () => {
    setLoggingOut(true);
    await logoutAndRedirect((target) => router.replace(target));
  };

  const renderNavContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-slate-200">
        <Link href="/" className="text-xs font-semibold text-[#1B873D] hover:underline">
          &larr; View Storefront
        </Link>
        <div className="mt-2 text-base font-extrabold text-slate-900">HungryMania Admin</div>
        <div className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-green-50 text-[#1B873D] border border-green-200">
          {roleLabel}
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const isActive =
            item.href === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition ${
                isActive
                  ? 'bg-[#1B873D] text-white shadow-xs'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span>{item.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md uppercase ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {item.scope}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3 bg-slate-50/70">
        <div className="text-xs">
          <div className="font-bold text-slate-900 truncate">{user.name}</div>
          <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
          <div className="text-[11px] text-slate-600 mt-1 font-medium">
            {isChainScope
              ? user.restaurant_name || 'Chain Workspace'
              : user.branch_name || 'Branch Workspace'}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition disabled:opacity-50 cursor-pointer"
        >
          {loggingOut ? 'Logging out...' : 'Logout'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full shadow-xl z-10">
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700"
            >
              ☰ Menu
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
                {isChainScope ? 'Chain Control Center' : 'Branch Operations'}
              </h1>
              <p className="text-[11px] text-slate-500">
                Signed in as {roleLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            {loggingOut ? 'Logging out...' : 'Logout'}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}