"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Move,
  RotateCcw,
  RotateCw,
  Sun,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";

interface PhotoCropModalProps {
  open: boolean;
  initialImageUrl: string | null;
  onClose: () => void;
  onApply: (croppedDataUrl: string, rawDataUrl: string) => void;
}

const OUTPUT_W = 940;
const OUTPUT_H = 1410;
const FRAME_W = 260;
const FRAME_H = 390;

export function PhotoCropModal({
  open,
  initialImageUrl,
  onClose,
  onApply,
}: PhotoCropModalProps) {
  const [sourceUrl, setSourceUrl] = useState<string | null>(initialImageUrl);
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [imgError, setImgError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [rotation, setRotation] = useState(0);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [showGrid, setShowGrid] = useState(true);

  const normalizeDeg = (deg: number) =>
    ((((deg + 180) % 360) + 360) % 360) - 180;

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setSourceUrl(initialImageUrl);
      setImgError(null);
      setZoom(1);
      setOffsetX(0);
      setOffsetY(0);
      setRotation(0);
      setBrightness(100);
      setContrast(100);
    }
  }, [open, initialImageUrl]);

  useEffect(() => {
    if (!sourceUrl) {
      setImgEl(null);
      setImgError(null);
      return;
    }
    let cancelled = false;
    setImgError(null);
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setImgEl(img);
    };
    img.onerror = () => {
      if (!cancelled) {
        setImgEl(null);
        setImgError("Format gambar tidak didukung. Gunakan file JPG, PNG, atau WebP.");
      }
    };
    img.src = sourceUrl;
    return () => {
      cancelled = true;
    };
  }, [sourceUrl]);

  const drawCroppedToCanvas = (
    canvas: HTMLCanvasElement,
    targetW: number,
    targetH: number
  ) => {
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetW, targetH);

    if (!imgEl) return;

    const scaleRatio = targetW / FRAME_W;
    const baseScale = Math.max(
      targetW / imgEl.width,
      targetH / imgEl.height
    );
    const drawScale = baseScale * zoom;

    ctx.save();
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.translate(
      targetW / 2 + offsetX * scaleRatio,
      targetH / 2 + offsetY * scaleRatio
    );
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(drawScale, drawScale);
    ctx.drawImage(imgEl, -imgEl.width / 2, -imgEl.height / 2);
    ctx.restore();
  };

  useEffect(() => {
    if (!open || !previewCanvasRef.current) return;
    drawCroppedToCanvas(previewCanvasRef.current, FRAME_W * 2, FRAME_H * 2);
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      setOffsetX(Math.round(drag.origX + (e.clientX - drag.startX)));
      setOffsetY(Math.round(drag.origY + (e.clientY - drag.startY)));
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, []);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSourceUrl(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
        setRotation(0);
      }
    };
    reader.readAsDataURL(f);
    e.target.value = "";
  };

  const handleReset = () => {
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    setRotation(0);
    setBrightness(100);
    setContrast(100);
  };

  const handleConfirm = () => {
    if (!imgEl || !sourceUrl) return;
    const outCanvas = document.createElement("canvas");
    drawCroppedToCanvas(outCanvas, OUTPUT_W, OUTPUT_H);
    const croppedDataUrl = outCanvas.toDataURL("image/jpeg", 0.95);
    onApply(croppedDataUrl, sourceUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        style={{ boxShadow: "var(--cc-shadow-dialog)" }}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-[12px] border border-[var(--cc-border)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--cc-border)] px-6 py-4">
          <div>
            <h2 className="text-sm font-bold text-[var(--cc-fg)]">
              Atur Pas Foto Sebelum Ditempel ke Sertifikat
            </h2>
            <p className="text-[11px] text-[var(--cc-fg-muted)]">
              Rasio bingkai pas foto 470×705 (2:3) • Seret foto untuk memposisikan wajah
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] p-1.5 text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-6 sm:grid-cols-[auto_1fr]">
          {/* Interactive Crop Frame */}
          <div className="flex flex-col items-center gap-2.5">
            <div
              onPointerDown={(e) => {
                if (!imgEl) return;
                e.preventDefault();
                dragRef.current = {
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: offsetX,
                  origY: offsetY,
                };
              }}
              onWheel={(e) => {
                if (!imgEl) return;
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.08 : -0.08;
                setZoom((z) =>
                  Math.max(0.5, Math.min(3.5, Number((z + delta).toFixed(2))))
                );
              }}
              style={{ width: FRAME_W, height: FRAME_H }}
              className="relative cursor-move overflow-hidden rounded-[8px] border-2 border-[#fe6e00] bg-[var(--cc-surface-soft)] shadow-inner select-none"
              title="Seret untuk menggeser foto, scroll mouse untuk zoom"
            >
              <canvas
                ref={previewCanvasRef}
                className="block h-full w-full"
              />

              {showGrid && (
                <div className="pointer-events-none absolute inset-0">
                  <div className="absolute top-1/3 right-0 left-0 border-t border-dashed border-white/60" />
                  <div className="absolute top-2/3 right-0 left-0 border-t border-dashed border-white/60" />
                  <div className="absolute top-0 bottom-0 left-1/3 border-l border-dashed border-white/60" />
                  <div className="absolute top-0 bottom-0 left-2/3 border-l border-dashed border-white/60" />
                </div>
              )}

              {!imgEl && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center text-xs text-[var(--cc-fg-muted)]">
                  <Upload className="mb-2 h-6 w-6" />
                  <span>{imgError || "Pilih file foto"}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-2.5 py-1 font-medium text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
              >
                <Upload className="h-3.5 w-3.5" />
                Ganti File Foto
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className={`rounded-[6px] border px-2.5 py-1 font-medium ${
                  showGrid
                    ? "border-[#fe6e00] bg-[#fe6e00]/12 text-[#fe6e00]"
                    : "border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] text-[var(--cc-fg-muted)]"
                }`}
              >
                Garis Bantu
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>

          {/* Adjustment Sliders */}
          <div className="flex flex-col justify-between space-y-4 text-xs">
            <div className="space-y-3.5">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cc-fg)]">
                    <ZoomIn className="h-3.5 w-3.5 text-[#fe6e00]" />
                    Zoom (Perbesar / Perkecil)
                  </span>
                  <span className="font-mono font-bold text-[var(--cc-fg)]">
                    {Math.round(zoom * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={3.5}
                  step={0.02}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#fe6e00]"
                />
              </div>

              <div className="space-y-2 rounded-[8px] border border-[var(--cc-border)] bg-[var(--cc-surface-soft)] p-3">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cc-fg)]">
                  <Move className="h-3.5 w-3.5 text-[#fe6e00]" />
                  Posisi Foto (atau seret langsung)
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                      Geser Kiri/Kanan
                    </label>
                    <input
                      type="range"
                      min={-240}
                      max={240}
                      step={2}
                      value={offsetX}
                      onChange={(e) => setOffsetX(Number(e.target.value))}
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] text-[var(--cc-fg-muted)]">
                      Geser Atas/Bawah
                    </label>
                    <input
                      type="range"
                      min={-280}
                      max={280}
                      step={2}
                      value={offsetY}
                      onChange={(e) => setOffsetY(Number(e.target.value))}
                      className="w-full accent-[#fe6e00]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--cc-fg)]">
                    <RotateCw className="h-3.5 w-3.5 text-[#fe6e00]" />
                    Rotasi / Meluruskan
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRotation((r) => normalizeDeg(r - 90))
                      }
                      className="rounded-[4px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--cc-surface-soft)]"
                    >
                      -90°
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRotation((r) => normalizeDeg(r + 90))
                      }
                      className="rounded-[4px] border border-[var(--cc-border-strong)] bg-[var(--cc-surface-elevated)] px-2 py-0.5 text-[11px] font-medium hover:bg-[var(--cc-surface-soft)]"
                    >
                      +90°
                    </button>
                    <span className="min-w-10 text-right font-mono font-bold">
                      {rotation}°
                    </span>
                  </div>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                  className="w-full accent-[#fe6e00]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--cc-fg)]">
                      <Sun className="h-3.5 w-3.5 text-[#edb200]" />
                      Kecerahan
                    </span>
                    <span className="font-mono text-[11px]">
                      {brightness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={140}
                    step={2}
                    value={brightness}
                    onChange={(e) => setBrightness(Number(e.target.value))}
                    className="w-full accent-[#fe6e00]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="font-semibold text-[var(--cc-fg)]">
                      Kontras
                    </span>
                    <span className="font-mono text-[11px]">{contrast}%</span>
                  </div>
                  <input
                    type="range"
                    min={70}
                    max={140}
                    step={2}
                    value={contrast}
                    onChange={(e) => setContrast(Number(e.target.value))}
                    className="w-full accent-[#fe6e00]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--cc-border)] pt-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-9 items-center gap-1 rounded-[6px] border border-[var(--cc-border-strong)] px-3 font-semibold text-[var(--cc-fg)] hover:bg-[var(--cc-surface-soft)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 items-center rounded-[6px] border border-[var(--cc-border-strong)] px-3.5 font-semibold text-[var(--cc-fg-muted)] hover:bg-[var(--cc-surface-soft)]"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!imgEl}
                  onClick={handleConfirm}
                  className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[#fe6e00] px-4 font-semibold text-white transition hover:bg-[#ff6b00] disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  Terapkan ke Sertifikat
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
