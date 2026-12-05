'use client';

import React from 'react';

export interface ConfirmDialogConfig {
  title: string;
  description: string;
  detailText?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  onConfirm: () => void | Promise<void>;
}

export function SubmittingBlurOverlay({
  active,
  label = 'Saving changes to server...',
}: {
  active: boolean;
  label?: string;
}) {
  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-md transition-opacity"
      role="status"
      aria-live="polite"
    >
      <div className="bg-white/95 border border-slate-200 rounded-3xl px-7 py-6 shadow-2xl flex flex-col items-center gap-3.5 max-w-xs w-full text-center">
        <div className="relative flex items-center justify-center">
          <div className="h-11 w-11 rounded-full border-4 border-green-100 border-t-[#0F7626] animate-spin" />
        </div>
        <div>
          <p className="text-xs font-extrabold text-slate-900">{label}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Please wait while we sync with the backend...
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ConfirmDialog({
  config,
  onClose,
  busy = false,
}: {
  config: ConfirmDialogConfig | null;
  onClose: () => void;
  busy?: boolean;
}) {
  if (!config) return null;

  const isDanger = config.variant === 'danger';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-sm"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`px-6 py-4 flex items-center justify-between ${
            isDanger
              ? 'bg-gradient-to-r from-red-700 to-red-600 text-white'
              : 'bg-gradient-to-r from-[#0B5A1C] to-[#0F7626] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center text-xs font-extrabold">
              {isDanger ? '!' : '✓'}
            </span>
            <h3 className="text-sm font-extrabold">{config.title}</h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="text-white/80 hover:text-white text-sm font-bold disabled:opacity-40 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          <p className="text-slate-700 leading-relaxed font-medium">
            {config.description}
          </p>

          {config.detailText && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-800 break-all">
              {config.detailText}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold disabled:opacity-40 cursor-pointer"
            >
              {config.cancelLabel || 'Cancel'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void config.onConfirm();
              }}
              className={`px-5 py-2.5 rounded-xl text-white font-extrabold shadow-sm disabled:opacity-50 cursor-pointer ${
                isDanger
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-[#0F7626] hover:bg-[#0B5A1C]'
              }`}
            >
              {busy ? 'Processing...' : config.confirmLabel || 'Confirm'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}