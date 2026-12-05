'use client';

import React, { useRef, useState } from 'react';

interface DragDropImageZoneProps {
  label: string;
  hint?: string;
  previewUrl?: string | null;
  canEdit: boolean;
  aspectClass?: string;
  onFileSelected: (file: File) => void;
}

export default function DragDropImageZone({
  label,
  hint = 'PNG, JPG, or WEBP up to 5MB',
  previewUrl,
  canEdit,
  aspectClass = 'h-32',
  onFileSelected,
}: DragDropImageZoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (!canEdit) return;
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onFileSelected(file);
    }
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-extrabold text-slate-800">{label}</span>
      <div
        onClick={() => canEdit && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (canEdit) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed transition overflow-hidden flex flex-col items-center justify-center p-4 text-center ${aspectClass} ${
          dragging
            ? 'border-[#0F7626] bg-green-50/70'
            : 'border-slate-300 bg-slate-50 hover:border-[#0F7626] hover:bg-slate-100/60'
        } ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
      >
        {previewUrl ? (
          <>
            <img
              src={previewUrl}
              alt={label}
              className="absolute inset-0 w-full h-full object-cover"
            />
            {canEdit && (
              <div className="relative z-10 px-3 py-1.5 rounded-xl bg-slate-900/80 text-white text-[11px] font-extrabold">
                Drop image or click to replace
              </div>
            )}
          </>
        ) : (
          <div className="space-y-1">
            <div className="text-lg">📷</div>
            <p className="text-xs font-extrabold text-slate-700">
              Drag &amp; drop here, or{' '}
              <span className="text-[#0F7626] underline">browse</span>
            </p>
            <p className="text-[10px] text-slate-500">{hint}</p>
          </div>
        )}

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileSelected(file);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}