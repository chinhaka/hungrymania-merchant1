'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatLkr } from '@/components/admin/reservations/types';

export interface BillOrderItem {
  id: number | string;
  item_name_snapshot: string;
  quantity: number;
  unit_price_lkr: number;
  original_unit_price_lkr?: number | null;
  discount_amount_lkr?: number | null;
  addons_total_lkr?: number;
  addons?: { id?: number | string; name: string; price_lkr: number }[];
  line_total_lkr: number;
  notes?: string | null;
}

export interface BillOrderPayment {
  id: number | string;
  payment_method: string;
  amount_lkr: number;
  reference_no?: string | null;
  notes?: string | null;
  paid_at?: string | null;
}

export interface BillOrderData {
  id: number | string;
  order_code: string;
  reservation_code?: string | null;
  table_number?: string | null;
  table_area?: string | null;
  order_type: string;
  source?: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  payment_method?: string | null;
  payment_status: string;
  subtotal_lkr: number;
  discount_lkr?: number;
  total_amount_lkr: number;
  paid_amount_lkr?: number;
  balance_due_lkr?: number;
  notes?: string | null;
  created_at?: string | null;
  items?: BillOrderItem[];
  payments?: BillOrderPayment[];
}

export type BillPaperSize = '80mm' | '56mm' | 'standard' | 'a4' | 'a5';

interface OrderDetailsAndBillModalProps {
  order: BillOrderData | null;
  branchName: string;
  branchAddress?: string | null;
  branchPhone?: string | null;
  loggedInUserName: string;
  initialTab?: 'details' | 'bill';
  onClose: () => void;
}

function formatPaymentLabel(method: string): string {
  return method
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDateTimeLabel(raw?: string | null): string {
  if (!raw) return '—';
  const parsed = new Date(raw.replace(' ', 'T'));
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getPaperContainerClass(paperSize: BillPaperSize): string {
  switch (paperSize) {
    case '56mm':
      return 'w-[220px] max-w-full text-[10px] p-2.5';
    case '80mm':
      return 'w-[302px] max-w-full text-[11px] p-3.5';
    case 'standard':
      return 'w-[340px] max-w-full text-xs p-4';
    case 'a5':
      return 'w-full max-w-[460px] text-xs p-5';
    case 'a4':
      return 'w-full max-w-[640px] text-xs p-6';
    default:
      return 'w-[302px] max-w-full text-[11px] p-3.5';
  }
}

function getPageCssSize(paperSize: BillPaperSize): string {
  switch (paperSize) {
    case '56mm':
      return '56mm auto';
    case '80mm':
      return '80mm auto';
    case 'standard':
      return '80mm auto';
    case 'a5':
      return 'A5 portrait';
    case 'a4':
      return 'A4 portrait';
    default:
      return '80mm auto';
  }
}

export default function OrderDetailsAndBillModal({
  order,
  branchName,
  branchAddress,
  branchPhone,
  loggedInUserName,
  initialTab = 'details',
  onClose,
}: OrderDetailsAndBillModalProps) {
  const [mounted, setMounted] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'details' | 'bill'>(initialTab);
  const [paperSize, setPaperSize] = useState<BillPaperSize>('80mm');
  const [bwMode, setBwMode] = useState<boolean>(true);
  const [showLogo, setShowLogo] = useState<boolean>(true);
  const [showAddons, setShowAddons] = useState<boolean>(true);
  const [showPayments, setShowPayments] = useState<boolean>(true);
  const [showNotes, setShowNotes] = useState<boolean>(true);
  const [printedAtLabel, setPrintedAtLabel] = useState<string>('');

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, order?.id]);

  useEffect(() => {
    if (!order) return;
    setPrintedAtLabel(
      new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }, [order, activeTab]);

  if (!order) return null;

  const items = Array.isArray(order.items) ? order.items : [];
  const payments = Array.isArray(order.payments) ? order.payments : [];

  const computedItemsSum = items.reduce(
    (sum, it) => sum + Number(it.line_total_lkr || 0),
    0
  );
  const rawSubtotal = Number(
    order.subtotal_lkr ?? (computedItemsSum > 0 ? computedItemsSum : order.total_amount_lkr ?? 0)
  );
  const orderDiscount = Number(order.discount_lkr ?? 0);
  const inferredDiscount =
    orderDiscount > 0
      ? orderDiscount
      : rawSubtotal > Number(order.total_amount_lkr ?? rawSubtotal)
        ? Math.max(0, rawSubtotal - Number(order.total_amount_lkr ?? rawSubtotal))
        : 0;

  const discountedTotal = Number(
    order.total_amount_lkr ?? Math.max(0, rawSubtotal - inferredDiscount)
  );
  const paidAmount = Number(
    order.paid_amount_lkr ?? payments.reduce((sum, p) => sum + Number(p.amount_lkr || 0), 0)
  );
  const balanceDue = Number(
    order.balance_due_lkr ?? Math.max(0, discountedTotal - paidAmount)
  );

  function triggerPrint() {
    setPrintedAtLabel(
      new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  }

  const billSheetContent = (
    <div
      className={`hm-print-bill-root bg-white text-black border border-slate-300 shadow-sm ${
        bwMode ? 'grayscale contrast-125' : ''
      } ${getPaperContainerClass(paperSize)}`}
    >
      <div className="text-center border-b border-dashed border-black pb-3 space-y-1">
        {showLogo && (
          <div className="flex justify-center mb-1">
            <img
              src="/images/hungrymania-logo.webp"
              alt="HungryMania"
              className="h-8 w-auto object-contain grayscale contrast-200"
            />
          </div>
        )}
        <p className="font-extrabold uppercase tracking-wide">{branchName}</p>
        {branchAddress && <p className="text-[10px]">{branchAddress}</p>}
        {branchPhone && <p className="text-[10px]">Tel: {branchPhone}</p>}
        <p className="text-[10px] font-bold pt-1">
          BILL / RECEIPT • {order.order_code}
        </p>
      </div>

      <div className="py-2.5 border-b border-dashed border-black space-y-0.5 text-[10px]">
        <div className="flex justify-between gap-2">
          <span>Order Created:</span>
          <span className="font-bold text-right">
            {formatDateTimeLabel(order.created_at)}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Printed At:</span>
          <span className="font-bold text-right">{printedAtLabel}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Issued By:</span>
          <span className="font-bold text-right">{loggedInUserName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Customer:</span>
          <span className="font-bold text-right">{order.customer_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Phone:</span>
          <span className="text-right">{order.customer_phone}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Mode / Status:</span>
          <span className="uppercase font-bold text-right">
            {order.order_type} • {order.status}
          </span>
        </div>
        {order.table_number && (
          <div className="flex justify-between gap-2">
            <span>Table:</span>
            <span className="font-bold text-right">{order.table_number}</span>
          </div>
        )}
        {order.reservation_code && (
          <div className="flex justify-between gap-2">
            <span>Reservation:</span>
            <span className="text-right">{order.reservation_code}</span>
          </div>
        )}
      </div>

      <div className="py-2.5 border-b border-dashed border-black space-y-2">
        {items.map((item) => {
          const addons = Array.isArray(item.addons) ? item.addons : [];
          const hasOriginal =
            item.original_unit_price_lkr != null &&
            Number(item.original_unit_price_lkr) > Number(item.unit_price_lkr);

          return (
            <div key={item.id} className="space-y-0.5">
              <div className="flex items-start justify-between gap-2 font-bold">
                <span>
                  {item.quantity}x {item.item_name_snapshot}
                </span>
                <span className="shrink-0">{formatLkr(item.line_total_lkr)}</span>
              </div>
              {hasOriginal && (
                <p className="text-[10px] pl-3">
                  Orig: {formatLkr(Number(item.original_unit_price_lkr))} ea → Disc:{' '}
                  {formatLkr(item.unit_price_lkr)} ea
                </p>
              )}
              {showAddons && addons.length > 0 && (
                <p className="text-[10px] pl-3">
                  + {addons.map((a) => a.name).join(', ')}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="py-2.5 border-b border-dashed border-black space-y-1">
        <div className="flex justify-between">
          <span>Original Subtotal</span>
          <span>{formatLkr(rawSubtotal)}</span>
        </div>
        {inferredDiscount > 0 && (
          <div className="flex justify-between font-bold">
            <span>Discount / Savings</span>
            <span>-{formatLkr(inferredDiscount)}</span>
          </div>
        )}
        <div className="flex justify-between font-extrabold text-sm pt-1 border-t border-black">
          <span>DISCOUNTED TOTAL</span>
          <span>{formatLkr(discountedTotal)}</span>
        </div>
      </div>

      {showPayments && (
        <div className="py-2.5 border-b border-dashed border-black space-y-1 text-[10px]">
          <p className="font-extrabold uppercase">Payments</p>
          {payments.length > 0 ? (
            payments.map((p) => (
              <div key={p.id} className="flex justify-between gap-2">
                <span>
                  {formatPaymentLabel(p.payment_method)}
                  {p.reference_no ? ` (#${p.reference_no})` : ''}
                </span>
                <span className="font-bold">{formatLkr(p.amount_lkr)}</span>
              </div>
            ))
          ) : (
            <div className="flex justify-between">
              <span>Status: {order.payment_status}</span>
              <span>Paid: {formatLkr(paidAmount)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold pt-0.5">
            <span>Paid Amount</span>
            <span>{formatLkr(paidAmount)}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>Balance Due</span>
            <span>{formatLkr(balanceDue)}</span>
          </div>
        </div>
      )}

      {showNotes && order.notes && (
        <div className="py-2 border-b border-dashed border-black text-[10px]">
          <span className="font-bold">Note: </span>
          <span>{order.notes}</span>
        </div>
      )}

      <div className="pt-3 text-center space-y-1 text-[10px]">
        {inferredDiscount > 0 && (
          <p className="font-extrabold">You saved {formatLkr(inferredDiscount)}!</p>
        )}
        <p className="font-bold">Thank you for dining with HungryMania!</p>
        <p className="font-extrabold tracking-wide">Design by codezeylan.com</p>
      </div>
    </div>
  );

  return (
    <>
      <style jsx global>{`
        @media print {
          @page {
            size: ${getPageCssSize(paperSize)};
            margin: 6mm;
          }
          body > *:not([data-hm-print-portal='true']) {
            display: none !important;
          }
          [data-hm-print-portal='true'] {
            display: block !important;
            position: static !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
          }
          [data-hm-print-portal='true'] .hm-print-bill-root {
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 auto !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            border: none !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      {mounted &&
        activeTab === 'bill' &&
        createPortal(
          <div data-hm-print-portal="true" className="hidden print:block">
            {billSheetContent}
          </div>,
          document.body
        )}

      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 overflow-y-auto print:hidden">
        <div className="w-full max-w-4xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-6">
          <div className="bg-[#0F7626] px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-lg bg-white/15 text-[11px] font-extrabold">
                  {order.order_code}
                </span>
                {order.reservation_code && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-black/20 text-[11px] font-bold">
                    Res: {order.reservation_code}
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-full bg-white text-[#0F7626] text-[10px] font-extrabold uppercase">
                  {order.status}
                </span>
                <span className="text-[11px] text-white/90 font-semibold">
                  Created: {formatDateTimeLabel(order.created_at)}
                </span>
              </div>
              <h3 className="text-sm sm:text-base font-extrabold mt-1">
                {activeTab === 'details'
                  ? `Order Details & Payments • ${order.customer_name}`
                  : `Print Bill Preview • ${order.order_code}`}
              </h3>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex bg-black/20 p-1 rounded-xl text-xs font-extrabold">
                <button
                  type="button"
                  onClick={() => setActiveTab('details')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    activeTab === 'details'
                      ? 'bg-white text-[#0F7626]'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  Order &amp; Payments
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bill')}
                  className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                    activeTab === 'bill'
                      ? 'bg-white text-[#0F7626]'
                      : 'text-white/90 hover:text-white'
                  }`}
                >
                  🖨️ Print Bill
                </button>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          {activeTab === 'details' ? (
            <div className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Customer Info
                  </span>
                  <p className="font-extrabold text-slate-900 text-sm">
                    {order.customer_name}
                  </p>
                  <p className="text-slate-700 font-semibold">{order.customer_phone}</p>
                  {order.customer_email && (
                    <p className="text-slate-600">{order.customer_email}</p>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Order Context
                  </span>
                  <p className="font-extrabold text-slate-900 uppercase">
                    Type: {order.order_type}
                  </p>
                  <p className="text-slate-700">
                    Branch: <span className="font-bold">{branchName}</span>
                  </p>
                  <p className="text-slate-700">
                    Created:{' '}
                    <span className="font-bold">
                      {formatDateTimeLabel(order.created_at)}
                    </span>
                  </p>
                  {order.table_number && (
                    <p className="text-slate-700">
                      Table: <span className="font-bold">{order.table_number}</span>{' '}
                      {order.table_area ? `(${order.table_area})` : ''}
                    </p>
                  )}
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Pricing &amp; Payment Summary
                  </span>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Original Subtotal:</span>
                    <span className="font-semibold text-slate-700">
                      {formatLkr(rawSubtotal)}
                    </span>
                  </div>
                  {inferredDiscount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-emerald-700 font-bold">Discount Applied:</span>
                      <span className="font-extrabold text-emerald-700">
                        -{formatLkr(inferredDiscount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-800 font-extrabold">Discounted Total:</span>
                    <span className="font-extrabold text-slate-900">
                      {formatLkr(discountedTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total Paid:</span>
                    <span className="font-extrabold text-[#0F7626]">
                      {formatLkr(paidAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-slate-200">
                    <span className="font-extrabold text-slate-800">Balance Due:</span>
                    <span
                      className={`font-extrabold ${
                        balanceDue > 0 ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      {formatLkr(balanceDue)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-extrabold text-slate-900">
                    Ordered Items ({items.length})
                  </span>
                  <span className="text-[11px] text-slate-600 font-semibold">
                    Subtotal: {formatLkr(rawSubtotal)}
                    {inferredDiscount > 0
                      ? ` • Discount: -${formatLkr(inferredDiscount)} • Net: ${formatLkr(discountedTotal)}`
                      : ''}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="p-4 text-slate-500 text-center">No line items recorded.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 bg-white">
                          <th className="py-2.5 px-4 font-extrabold">Item</th>
                          <th className="py-2.5 px-4 font-extrabold text-center">Qty</th>
                          <th className="py-2.5 px-4 font-extrabold text-right">Unit Price</th>
                          <th className="py-2.5 px-4 font-extrabold text-right">
                            Discounted Total
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {items.map((item) => {
                          const addons = Array.isArray(item.addons) ? item.addons : [];
                          const hasOriginal =
                            item.original_unit_price_lkr != null &&
                            Number(item.original_unit_price_lkr) >
                              Number(item.unit_price_lkr);

                          return (
                            <tr key={item.id}>
                              <td className="py-2.5 px-4">
                                <p className="font-bold text-slate-900">
                                  {item.item_name_snapshot}
                                </p>
                                {addons.length > 0 && (
                                  <p className="text-[11px] text-slate-500">
                                    Add-ons:{' '}
                                    {addons
                                      .map(
                                        (a) =>
                                          `${a.name}${
                                            Number(a.price_lkr || 0) > 0
                                              ? ` (+${formatLkr(Number(a.price_lkr))})`
                                              : ''
                                          }`
                                      )
                                      .join(', ')}
                                  </p>
                                )}
                                {item.notes && (
                                  <p className="text-[11px] text-amber-700">
                                    Note: {item.notes}
                                  </p>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-center font-bold text-slate-800">
                                {item.quantity}
                              </td>
                              <td className="py-2.5 px-4 text-right text-slate-700">
                                {hasOriginal && (
                                  <span className="line-through text-slate-400 mr-1.5 text-[11px]">
                                    {formatLkr(Number(item.original_unit_price_lkr))}
                                  </span>
                                )}
                                <span className="font-semibold text-slate-900">
                                  {formatLkr(item.unit_price_lkr)}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-extrabold text-slate-900">
                                {formatLkr(item.line_total_lkr)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">
                    Payment Transactions ({payments.length})
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                    {order.payment_status}
                  </span>
                </div>

                {payments.length === 0 ? (
                  <p className="p-4 text-slate-500 text-center">
                    No payments recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 bg-white"
                      >
                        <div>
                          <span className="font-extrabold text-slate-900">
                            {formatPaymentLabel(p.payment_method)}
                          </span>
                          {p.reference_no && (
                            <span className="ml-2 text-[11px] text-slate-500">
                              Ref: {p.reference_no}
                            </span>
                          )}
                          {p.notes && (
                            <span className="ml-2 text-[11px] text-slate-500">
                              • {p.notes}
                            </span>
                          )}
                        </div>
                        <span className="font-extrabold text-[#0F7626]">
                          {formatLkr(p.amount_lkr)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {order.notes && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-amber-900">
                  <span className="font-extrabold">Order Notes: </span>
                  <span>{order.notes}</span>
                </div>
              )}

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('bill')}
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  🖨️ Open Print Bill
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-extrabold text-slate-900 block">
                      Printer Type &amp; Paper Size
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Choose thermal roll (80mm, 56mm, standard) or sheet (A4, A5).
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { key: '80mm', label: '80mm Thermal' },
                        { key: '56mm', label: '56mm Thermal' },
                        { key: 'standard', label: 'Standard Receipt' },
                        { key: 'a5', label: 'A5 Sheet' },
                        { key: 'a4', label: 'A4 Sheet' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPaperSize(opt.key)}
                        className={`px-3 py-1.5 rounded-xl font-extrabold cursor-pointer ${
                          paperSize === opt.key
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-300 text-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 font-extrabold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bwMode}
                        onChange={(e) => setBwMode(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Black &amp; White Mode</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showLogo}
                        onChange={(e) => setShowLogo(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>HungryMania Logo</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showAddons}
                        onChange={(e) => setShowAddons(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Item Add-Ons</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showPayments}
                        onChange={(e) => setShowPayments(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Payment Breakdown</span>
                    </label>

                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showNotes}
                        onChange={(e) => setShowNotes(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span>Order Notes</span>
                    </label>
                  </div>

                  <button
                    type="button"
                    onClick={triggerPrint}
                    className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                  >
                    🖨️ Print Now ({paperSize.toUpperCase()})
                  </button>
                </div>
              </div>

              <div className="bg-slate-200/70 rounded-2xl p-4 sm:p-6 flex justify-center overflow-x-auto">
                {billSheetContent}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}