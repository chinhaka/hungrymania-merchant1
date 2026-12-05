'use client';

import React from 'react';
import {
  formatLkr,
  type ReservationStatus,
  type TableReservationRecord,
} from './types';

interface CustomerProfileModalProps {
  reservation: TableReservationRecord | null;
  canEdit: boolean;
  canUnlockTerminalStatus?: boolean;
  onClose: () => void;
  onStatusChange: (
    rec: TableReservationRecord,
    nextStatus: ReservationStatus
  ) => Promise<void> | void;
}

export default function CustomerProfileModal({
  reservation,
  canEdit,
  onClose,
  onStatusChange,
}: CustomerProfileModalProps) {
  if (!reservation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
        <div className="bg-slate-900 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-green-400">
              Customer Profile Before Order Confirmation
            </p>
            <h3 className="text-sm font-extrabold">
              {reservation.customer_name} • {reservation.reservation_code}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-800 max-h-[82vh] overflow-y-auto">
          {/* Account & Rating Summary */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                  reservation.is_registered_user
                    ? 'bg-blue-100 text-blue-800'
                    : 'bg-purple-100 text-purple-800'
                }`}
              >
                {reservation.is_registered_user
                  ? `Registered Account #${reservation.user_id}`
                  : 'Guest Customer (Not Registered)'}
              </span>

              {reservation.is_registered_user &&
              reservation.customer_rating_avg != null ? (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                  Avg Rating: ★ {Number(reservation.customer_rating_avg).toFixed(1)} (
                  {reservation.customer_rating_count ?? 1} rated)
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                  {reservation.customer_rating != null
                    ? `This Booking: ★ ${reservation.customer_rating}/5`
                    : 'No Prior Rating'}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
              <div>
                <span className="text-slate-500">Booking Name:</span>{' '}
                <strong className="text-slate-900">{reservation.customer_name}</strong>
              </div>
              <div>
                <span className="text-slate-500">Phone:</span>{' '}
                <strong className="text-slate-900">{reservation.customer_phone}</strong>
              </div>
              <div>
                <span className="text-slate-500">Email:</span>{' '}
                <strong className="text-slate-900">
                  {reservation.customer_email || '—'}
                </strong>
              </div>
              <div>
                <span className="text-slate-500">Party &amp; Slot:</span>{' '}
                <strong className="text-slate-900">
                  {reservation.party_size} Guests • {reservation.reservation_date}{' '}
                  {reservation.reservation_time}
                </strong>
              </div>
              {reservation.is_registered_user && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500">Account User:</span>{' '}
                  <strong className="text-slate-900">
                    {reservation.registered_user_name || 'User'} (
                    {reservation.registered_user_email || '—'})
                  </strong>
                </div>
              )}
            </div>

            {reservation.special_notes && (
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <strong>Customer Note:</strong> {reservation.special_notes}
              </p>
            )}
          </div>

          {/* Order / Pre-Order Items */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900">
                Order / Pre-Order Items ({reservation.items?.length || 0})
              </span>
              <span className="font-extrabold text-[#0F7626]">
                {formatLkr(reservation.preorder_total_lkr)}
              </span>
            </div>

            {reservation.items && reservation.items.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {reservation.items.map((item) => (
                  <div
                    key={item.id}
                    className="py-1.5 flex items-start justify-between gap-2 text-[11px]"
                  >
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
                        <p className="text-[10px] text-amber-700">Note: {item.notes}</p>
                      )}
                    </div>
                    <span className="font-bold text-slate-900 shrink-0">
                      {formatLkr(item.line_total_lkr)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">No food items attached yet.</p>
            )}
          </div>

          {/* Confirm Action Before Closing */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
            >
              Close
            </button>
            {canEdit && reservation.status !== 'confirmed' && (
              <button
                type="button"
                onClick={async () => {
                  await onStatusChange(reservation, 'confirmed');
                  onClose();
                }}
                className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
              >
                ✓ Confirm Order
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  // this is test
}

