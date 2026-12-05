'use client';

import React, { Suspense } from 'react';
import OrdersClient from '@/components/admin/orders/OrdersClient';

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#f3f6f4]">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      }
    >
      <OrdersClient />
    </Suspense>
  );
}