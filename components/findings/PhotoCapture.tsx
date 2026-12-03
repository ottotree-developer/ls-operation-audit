"use client";

import { useRef, useState } from "react";
import { resizeImageFile } from "@/lib/offline/image";
import { savePhotoBlob } from "@/lib/offline/repository";
import { PhotoCropDialog } from "./PhotoCropDialog";

export function PhotoCapture({
  previewUrl,
  onCaptured,
}: {
  previewUrl?: string;
  onCaptured: (blobId: string, previewUrl: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [cropping, setCropping] = useState(false);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const compressed = await resizeImageFile(file);
      const blobId = await savePhotoBlob(compressed);
      onCaptured(blobId, URL.createObjectURL(compressed));
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleChange}
        className="hidden"
      />
      {previewUrl ? (
        <div className="space-y-2">
          <div className="rounded-md border border-border bg-neutral-100 flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Finding photo"
              className="w-auto max-w-full h-auto max-h-80 object-contain rounded-md"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setCropping(true)}
              className="flex-1 rounded-md border border-border py-2 text-xs font-semibold"
            >
              Crop / Adjust
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="flex-1 rounded-md border border-border py-2 text-xs font-semibold disabled:opacity-60"
            >
              {busy ? "Processing…" : "Retake"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="w-full h-32 rounded-md border-2 border-dashed border-border text-sm text-neutral-500 flex items-center justify-center"
        >
          {busy ? "Processing…" : "Tap to take photo"}
        </button>
      )}
      {cropping && previewUrl && (
        <PhotoCropDialog
          src={previewUrl}
          onCancel={() => setCropping(false)}
          onSave={async (blob) => {
            const blobId = await savePhotoBlob(blob);
            onCaptured(blobId, URL.createObjectURL(blob));
            setCropping(false);
          }}
        />
      )}
    </div>
  );
}
