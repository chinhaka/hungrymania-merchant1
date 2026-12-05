'use client';

import React from 'react';
import { formatLkr, type TableReservationRecord } from './types';

interface ReservationBillModalProps {
  reservation: TableReservationRecord | null;
  branchName: string;
  onClose: () => void;
}

export default function ReservationBillModal({
  reservation,
  branchName,
  onClose,
}: ReservationBillModalProps) {
  if (!reservation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
      <div
        id="printable-reservation-bill"
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8"
      >
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between no-print">
          <h3 className="text-sm font-extrabold">
            Reservation Bill • {reservation.reservation_code}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-800">
          <div className="text-center border-b border-dashed border-slate-300 pb-3">
            <p className="text-base font-extrabold text-slate-900">{branchName}</p>
            <p className="text-[11px] text-slate-500 uppercase font-bold mt-0.5">
              Completed Order &amp; Dining Bill
            </p>
          </div>

          <div className="space-y-1 text-[11px]">
            <div className="flex justify-between">
              <span className="text-slate-500">Booking Code:</span>
              <span className="font-extrabold">{reservation.reservation_code}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Customer:</span>
              <span className="font-bold">{reservation.customer_name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Phone / Guests:</span>
              <span className="font-bold">
                {reservation.customer_phone} • {reservation.party_size} Guests
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Table / Date:</span>
              <span className="font-bold">
                {reservation.assigned_table_number
                  ? `Table ${reservation.assigned_table_number}`
                  : 'N/A'}{' '}
                • {reservation.reservation_date} {reservation.reservation_time}
              </span>
            </div>
          </div>

          <div className="border-t border-b border-dashed border-slate-300 py-3 space-y-2">
            {reservation.items && reservation.items.length > 0 ? (
              reservation.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">
                      {item.quantity}x {item.item_name_snapshot}
                    </p>
                    {item.addons && item.addons.length > 0 && (
                      <p className="text-[10px] text-slate-500">
                        + {item.addons.map((a) => a.name).join(', ')}
                      </p>
                    )}
                    {item.notes && (
                      <p className="text-[10px] text-slate-500">Note: {item.notes}</p>
                    )}
                  </div>
                  <span className="font-bold text-slate-900 shrink-0">
                    {formatLkr(item.line_total_lkr)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-slate-500 text-center py-2">No food items on this booking.</p>
            )}
          </div>

          <div className="flex items-center justify-between text-sm font-extrabold text-slate-900">
            <span>Total Amount (LKR)</span>
            <span>{formatLkr(reservation.preorder_total_lkr)}</span>
          </div>

          <div className="pt-3 flex justify-end gap-2 no-print">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-2 rounded-xl bg-[#0F7626] text-white font-extrabold cursor-pointer"
            >
              Print Bill
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}