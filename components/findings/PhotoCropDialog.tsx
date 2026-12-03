"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type DragMode = "move" | "nw" | "ne" | "sw" | "se";

const MIN_SIZE = 0.1;
const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 };

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not export the photo."))),
      "image/jpeg",
      0.85
    );
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the photo."));
    img.src = src;
  });
}

/** Crop (drag the box/corners) and rotate a photo. Works on a local blob URL, so it's fully offline. */
export function PhotoCropDialog({
  src,
  onSave,
  onCancel,
}: {
  src: string;
  onSave: (blob: Blob) => Promise<void> | void;
  onCancel: () => void;
}) {
  const [workingSrc, setWorkingSrc] = useState(src);
  const [rect, setRect] = useState<Rect>(FULL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const imgRef = useRef<HTMLImageElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: DragMode; startX: number; startY: number; start: Rect } | null>(null);
  const createdUrls = useRef<string[]>([]);

  useEffect(() => {
    const urls = createdUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  async function rotate() {
    setError("");
    try {
      const img = await loadImage(workingSrc);
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalHeight;
      canvas.height = img.naturalWidth;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, 0, 0);
      const url = URL.createObjectURL(await canvasToBlob(canvas));
      createdUrls.current.push(url);
      setWorkingSrc(url);
      setRect(FULL);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate the photo.");
    }
  }

  function startDrag(mode: DragMode, e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { mode, startX: e.clientX, startY: e.clientY, start: rect };
  }

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    const d = drag.current;
    const box = boxRef.current;
    if (!d || !box) return;
    const bounds = box.getBoundingClientRect();
    const dx = (e.clientX - d.startX) / bounds.width;
    const dy = (e.clientY - d.startY) / bounds.height;
    const s = d.start;

    if (d.mode === "move") {
      setRect({
        ...s,
        x: clamp(s.x + dx, 0, 1 - s.w),
        y: clamp(s.y + dy, 0, 1 - s.h),
      });
      return;
    }

    let left = s.x;
    let top = s.y;
    let right = s.x + s.w;
    let bottom = s.y + s.h;
    if (d.mode === "nw" || d.mode === "sw") left = clamp(s.x + dx, 0, right - MIN_SIZE);
    if (d.mode === "ne" || d.mode === "se") right = clamp(s.x + s.w + dx, left + MIN_SIZE, 1);
    if (d.mode === "nw" || d.mode === "ne") top = clamp(s.y + dy, 0, bottom - MIN_SIZE);
    if (d.mode === "sw" || d.mode === "se") bottom = clamp(s.y + s.h + dy, top + MIN_SIZE, 1);
    setRect({ x: left, y: top, w: right - left, h: bottom - top });
  }, []);

  const onPointerUp = useCallback(() => {
    drag.current = null;
  }, []);

  async function handleSave() {
    setBusy(true);
    setError("");
    try {
      const img = await loadImage(workingSrc);
      const sx = Math.round(rect.x * img.naturalWidth);
      const sy = Math.round(rect.y * img.naturalHeight);
      const sw = Math.max(1, Math.round(rect.w * img.naturalWidth));
      const sh = Math.max(1, Math.round(rect.h * img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      await onSave(await canvasToBlob(canvas));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the photo.");
      setBusy(false);
    }
  }

  const handle = "absolute w-7 h-7 bg-white border-2 border-brand rounded-full touch-none";

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-semibold">Crop / Adjust Photo</p>
        <button type="button" onClick={rotate} disabled={busy} className="text-sm font-medium underline">
          Rotate 90°
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-4">
        <div
          ref={boxRef}
          className="relative inline-block touch-none select-none"
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={workingSrc}
            alt="Photo to crop"
            draggable={false}
            className="block max-w-full max-h-[70vh] w-auto h-auto"
          />
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute bg-black/55 left-0 right-0 top-0" style={{ height: `${rect.y * 100}%` }} />
            <div
              className="absolute bg-black/55 left-0 right-0 bottom-0"
              style={{ height: `${(1 - rect.y - rect.h) * 100}%` }}
            />
            <div
              className="absolute bg-black/55 left-0"
              style={{ top: `${rect.y * 100}%`, height: `${rect.h * 100}%`, width: `${rect.x * 100}%` }}
            />
            <div
              className="absolute bg-black/55 right-0"
              style={{
                top: `${rect.y * 100}%`,
                height: `${rect.h * 100}%`,
                width: `${(1 - rect.x - rect.w) * 100}%`,
              }}
            />
          </div>
          <div
            onPointerDown={(e) => startDrag("move", e)}
            className="absolute border-2 border-white touch-none cursor-move"
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.w * 100}%`,
              height: `${rect.h * 100}%`,
            }}
          >
            <div onPointerDown={(e) => startDrag("nw", e)} className={`${handle} -top-3.5 -left-3.5`} />
            <div onPointerDown={(e) => startDrag("ne", e)} className={`${handle} -top-3.5 -right-3.5`} />
            <div onPointerDown={(e) => startDrag("sw", e)} className={`${handle} -bottom-3.5 -left-3.5`} />
            <div onPointerDown={(e) => startDrag("se", e)} className={`${handle} -bottom-3.5 -right-3.5`} />
          </div>
        </div>
      </div>

      <div className="px-4 py-3 space-y-2">
        <p className="text-xs text-neutral-400 text-center">
          Drag the box to move it, drag the corner dots to resize.
        </p>
        {error && <p className="text-sm text-red-400 text-center">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setRect(FULL)}
            disabled={busy}
            className="flex-1 rounded-md border border-neutral-500 text-white py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 rounded-md border border-neutral-500 text-white py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={busy}
            className="flex-1 rounded-md bg-brand text-white py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
