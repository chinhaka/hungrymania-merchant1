import React, { Suspense } from 'react';
import ReportsClient from '@/components/admin/reports/ReportsClient';

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      }
    >
      <ReportsClient />
    </Suspense>
  );
}