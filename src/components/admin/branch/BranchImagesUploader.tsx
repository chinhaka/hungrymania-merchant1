'use client';

import React, { useRef, useState } from 'react';
import { resolveBranchImageSrc } from './types';

interface BranchImagesUploaderProps {
  images: (string | null)[];
  canEdit: boolean;
  onUploadFiles: (files: File[], slotIndex?: number) => void;
  onRemoveSlot: (slotIndex: number) => void;
}

export default function BranchImagesUploader({
  images,
  canEdit,
  onUploadFiles,
  onRemoveSlot,
}: BranchImagesUploaderProps) {
  const dropInputRef = useRef<HTMLInputElement | null>(null);
  const slotInputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [dragging, setDragging] = useState(false);

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    if (!canEdit) return;
    const files = Array.from(e.dataTransfer.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    if (files.length > 0) {
      onUploadFiles(files.slice(0, 5));
    }
  }

  return (
    <div className="space-y-4">
      <div
        onClick={() => canEdit && dropInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (canEdit) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-5 text-center transition ${
          dragging
            ? 'border-[#0F7626] bg-green-50/70'
            : 'border-slate-300 bg-slate-50 hover:border-[#0F7626]'
        } ${canEdit ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <div className="text-lg">🖼️</div>
        <p className="text-xs font-extrabold text-slate-800 mt-1">
          Drag &amp; drop branch photos here, or{' '}
          <span className="text-[#0F7626] underline">select files</span> (up to 5: image_1 to image_5)
        </p>
        <p className="text-[11px] text-slate-500 mt-0.5">
          JPG, PNG, or WEBP up to 3MB each
        </p>
        <input
          ref={dropInputRef}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            if (files.length > 0) onUploadFiles(files.slice(0, 5));
            e.target.value = '';
          }}
        />
      </div>

      {/* 5 Slots showing already uploaded images */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[0, 1, 2, 3, 4].map((idx) => {
          const rawVal = images[idx] || null;
          const previewSrc = resolveBranchImageSrc(rawVal);

          return (
            <div
              key={`branch-img-slot-${idx + 1}`}
              className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-600">
                <span>image_{idx + 1}</span>
                {rawVal && canEdit && (
                  <button
                    type="button"
                    onClick={() => onRemoveSlot(idx)}
                    className="text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div
                onClick={() => canEdit && slotInputRefs.current[idx]?.click()}
                className={`relative h-28 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center ${
                  canEdit ? 'cursor-pointer hover:border-[#0F7626]' : ''
                }`}
              >
                {previewSrc ? (
                  <img
                    src={previewSrc}
                    alt={`Branch image ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] font-bold text-slate-400">
                    {canEdit ? '+ Upload' : 'Empty'}
                  </span>
                )}
              </div>

              <input
                ref={(el) => {
                  slotInputRefs.current[idx] = el;
                }}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadFiles([file], idx + 1);
                  e.target.value = '';
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}