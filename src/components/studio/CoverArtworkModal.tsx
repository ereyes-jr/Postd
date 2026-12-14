"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ImagePlus, Minus, Plus, RotateCcw, Trash2, X } from "lucide-react";
import {
  buildCoverImageFilterCss,
  buildCoverImageTransformCss,
  getCardFontStack,
  getCoverTextGlassCss,
  type CardFontId,
  type CoverFilterPreset,
  type CoverImageAdjustments,
  type CoverTextOverlay,
} from "@/lib/cardState";
import { COVER_IMAGE_GUIDELINES, inspectCoverImageFile } from "@/lib/imageUpload";
import { useEscapeKey } from "@/lib/useEscapeKey";
import type { CardTheme } from "@/themes/types";

interface CoverArtworkModalProps {
  open: boolean;
  onClose: () => void;
  theme: CardTheme;
  customCoverDataUrl?: string | null;
  coverAdjustments?: CoverImageAdjustments;
  onChangeAdjustments?: (next: CoverImageAdjustments) => void;
  coverText?: CoverTextOverlay;
  fontFamily?: CardFontId;
  recipient?: string;
  bulbCount?: number;
  hasCustomBulbs?: boolean;
  onUploadCover: (file: File) => void;
  onClearCover: () => void;
  onOpenCalibrator?: () => void;
}

const COVER_FILTER_PRESETS: Array<{ id: CoverFilterPreset; label: string }> = [
  { id: "none", label: "Original" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
  { id: "vintage", label: "Vintage" },
  { id: "bw", label: "B&W" },
];

export function CoverArtworkModal({
  open,
  onClose,
  theme,
  customCoverDataUrl,
  coverAdjustments,
  onChangeAdjustments,
  coverText,
  fontFamily,
  recipient,
  onUploadCover,
  onClearCover,
}: CoverArtworkModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [pastedNotice, setPastedNotice] = useState(false);
  const [dimensionWarning, setDimensionWarning] = useState<string | null>(null);
  const [gestureActive, setGestureActive] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const adjRef = useRef<CoverImageAdjustments | undefined>(coverAdjustments);
  const onChangeAdjustmentsRef = useRef(onChangeAdjustments);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureStartRef = useRef<{
    mode: "pan" | "pinch";
    startX: number;
    startY: number;
    startDist: number;
    startZoom: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  useEffect(() => {
    adjRef.current = coverAdjustments;
    onChangeAdjustmentsRef.current = onChangeAdjustments;
  }, [coverAdjustments, onChangeAdjustments]);

  const handleSelectedCoverFile = useCallback(
    (file: File) => {
      onUploadCover(file);
      void inspectCoverImageFile(file)
        .then((info) => setDimensionWarning(info.warning))
        .catch(() => setDimensionWarning(null));
    },
    [onUploadCover],
  );

  useEffect(() => {
    const el = previewRef.current;
    if (!open || !customCoverDataUrl || !onChangeAdjustments || !el) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = adjRef.current;
      const curZoom = typeof cur?.zoom === "number" ? cur.zoom : 1;
      const nextZoom =
        Math.round(Math.max(1, Math.min(2.2, curZoom - e.deltaY * 0.002)) * 100) / 100;
      onChangeAdjustmentsRef.current?.({
        ...cur,
        zoom: nextZoom,
      });
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [open, customCoverDataUrl, onChangeAdjustments]);

  const handlePreviewPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!onChangeAdjustments) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture edge cases
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const cur = adjRef.current;
    const curZoom = typeof cur?.zoom === "number" ? cur.zoom : 1;
    const curOffsetX = typeof cur?.offsetX === "number" ? cur.offsetX : 0;
    const curOffsetY = typeof cur?.offsetY === "number" ? cur.offsetY : 0;

    if (pointersRef.current.size === 1) {
      const now = Date.now();
      const prevTap = lastTapRef.current;
      if (
        prevTap &&
        now - prevTap.time < 280 &&
        Math.hypot(e.clientX - prevTap.x, e.clientY - prevTap.y) < 22
      ) {
        lastTapRef.current = null;
        onChangeAdjustments({
          ...cur,
          zoom: undefined,
          offsetX: undefined,
          offsetY: undefined,
        });
        gestureStartRef.current = null;
        setGestureActive(false);
        return;
      }
      lastTapRef.current = { time: now, x: e.clientX, y: e.clientY };
      setGestureActive(true);
      gestureStartRef.current = {
        mode: "pan",
        startX: e.clientX,
        startY: e.clientY,
        startDist: 1,
        startZoom: curZoom,
        startOffsetX: curOffsetX,
        startOffsetY: curOffsetY,
      };
    } else if (pointersRef.current.size >= 2) {
      lastTapRef.current = null;
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      setGestureActive(true);
      gestureStartRef.current = {
        mode: "pinch",
        startX: (p1.x + p2.x) / 2,
        startY: (p1.y + p2.y) / 2,
        startDist: Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        startZoom: curZoom,
        startOffsetX: curOffsetX,
        startOffsetY: curOffsetY,
      };
    }
  };

  const handlePreviewPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const start = gestureStartRef.current;
    const el = previewRef.current;
    if (!start || !el || !onChangeAdjustments) return;

    const rect = el.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    const cur = adjRef.current;

    if (start.mode === "pan" && pointersRef.current.size === 1) {
      const dxPct = ((e.clientX - start.startX) / w) * 100;
      const dyPct = ((e.clientY - start.startY) / h) * 100;
      const zoom = typeof cur?.zoom === "number" ? Math.max(1, Math.min(2.2, cur.zoom)) : 1;
      const maxPan = Math.max(0, Math.floor((zoom - 1) * 50));
      const offsetX = Math.round(Math.max(-maxPan, Math.min(maxPan, start.startOffsetX + dxPct)));
      const offsetY = Math.round(Math.max(-maxPan, Math.min(maxPan, start.startOffsetY + dyPct)));
      onChangeAdjustments({
        ...cur,
        offsetX,
        offsetY,
      });
    } else if (pointersRef.current.size >= 2) {
      const pts = Array.from(pointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const curDist = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const nextZoom =
        Math.round(
          Math.max(1, Math.min(2.2, start.startZoom * (curDist / start.startDist))) * 100,
        ) / 100;
      const maxPan = Math.max(0, Math.floor((nextZoom - 1) * 50));
      const offsetX = Math.round(
        Math.max(-maxPan, Math.min(maxPan, start.startOffsetX + ((midX - start.startX) / w) * 100)),
      );
      const offsetY = Math.round(
        Math.max(-maxPan, Math.min(maxPan, start.startOffsetY + ((midY - start.startY) / h) * 100)),
      );
      onChangeAdjustments({
        ...cur,
        zoom: nextZoom,
        offsetX,
        offsetY,
      });
    }
  };

  const handlePreviewPointerUpOrCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic release errors
    }

    if (pointersRef.current.size === 1) {
      const [remaining] = Array.from(pointersRef.current.values());
      const cur = adjRef.current;
      gestureStartRef.current = {
        mode: "pan",
        startX: remaining.x,
        startY: remaining.y,
        startDist: 1,
        startZoom: typeof cur?.zoom === "number" ? cur.zoom : 1,
        startOffsetX: typeof cur?.offsetX === "number" ? cur.offsetX : 0,
        startOffsetY: typeof cur?.offsetY === "number" ? cur.offsetY : 0,
      };
    } else if (pointersRef.current.size === 0) {
      gestureStartRef.current = null;
      setGestureActive(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleSelectedCoverFile(file);
            setPastedNotice(true);
            window.setTimeout(() => setPastedNotice(false), 2600);
          }
          break;
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [open, handleSelectedCoverFile]);

  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith("image/"),
    );
    if (file) {
      handleSelectedCoverFile(file);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Cover Photo Studio
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Upload, preview, crop, and color-tune your cover photo.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {customCoverDataUrl && (
              <button
                type="button"
                data-cover-modal-done="true"
                onClick={onClose}
                className="rounded-full bg-neutral-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Done
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cover modal"
              className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {pastedNotice && (
          <div className="mb-3 rounded-xl bg-emerald-500/12 px-3 py-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
            Cover image applied
          </div>
        )}

        {customCoverDataUrl ? (
          <div className="mb-4 space-y-3 rounded-2xl border border-black/10 bg-neutral-100/70 p-3 dark:border-white/10 dark:bg-neutral-800/60">
            {/* Live Interactive Touch Cover Preview (Pinch to zoom, Drag to reposition) */}
            <div className="flex flex-col items-center gap-2">
              <div
                ref={previewRef}
                data-cover-modal-preview="true"
                onPointerDown={handlePreviewPointerDown}
                onPointerMove={handlePreviewPointerMove}
                onPointerUp={handlePreviewPointerUpOrCancel}
                onPointerCancel={handlePreviewPointerUpOrCancel}
                className="relative h-60 touch-none select-none overflow-hidden rounded-2xl shadow-md ring-1 ring-black/10 cursor-grab active:cursor-grabbing sm:h-64"
                style={{
                  aspectRatio: "5 / 7.18",
                  containerType: "inline-size",
                  backgroundColor: theme.palette.paperBg,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={customCoverDataUrl}
                  alt="Custom cover preview"
                  draggable={false}
                  className="pointer-events-none h-full w-full select-none object-cover"
                  style={{
                    filter: buildCoverImageFilterCss(coverAdjustments),
                    transform: buildCoverImageTransformCss(coverAdjustments),
                    transition: gestureActive ? "none" : "transform 120ms ease-out",
                  }}
                />
                {/* Rule-of-thirds crop guide while dragging/pinching */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 transition-opacity duration-150 ${
                    gestureActive ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <span className="absolute inset-y-0 left-1/3 w-px bg-white/45 shadow-[0_0_2px_rgba(0,0,0,0.4)]" />
                  <span className="absolute inset-y-0 left-2/3 w-px bg-white/45 shadow-[0_0_2px_rgba(0,0,0,0.4)]" />
                  <span className="absolute inset-x-0 top-1/3 h-px bg-white/45 shadow-[0_0_2px_rgba(0,0,0,0.4)]" />
                  <span className="absolute inset-x-0 top-2/3 h-px bg-white/45 shadow-[0_0_2px_rgba(0,0,0,0.4)]" />
                </div>
                {(gestureActive || (coverAdjustments?.zoom ?? 1) > 1.01) && (
                  <span
                    data-cover-zoom-badge="true"
                    className="pointer-events-none absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-xs"
                  >
                    {Math.round((coverAdjustments?.zoom ?? 1) * 100)}%
                  </span>
                )}
                {coverText?.text?.trim() && (
                  <div
                    className="pointer-events-none absolute inset-x-[6%] flex -translate-y-1/2 justify-center text-center"
                    style={{ top: `${Math.max(12, Math.min(90, coverText.yPct ?? 78))}%` }}
                  >
                    {(() => {
                      const isGlass = (coverText.backdrop ?? "shadow") === "glass";
                      const glassCss = isGlass ? getCoverTextGlassCss(coverText.color) : null;
                      return (
                        <span
                          className={`whitespace-pre-line break-words leading-tight ${
                            isGlass ? "rounded-2xl px-3 py-1" : ""
                          }`}
                          style={{
                            fontFamily: getCardFontStack(fontFamily),
                            color: coverText.color ?? "#FFFFFF",
                            fontSize: `${((coverText.fontSizePt ?? 20) * 0.34).toFixed(2)}cqw`,
                            ...(glassCss
                              ? {
                                  background: glassCss.background,
                                  border: glassCss.border,
                                  backdropFilter: glassCss.backdropFilter,
                                  WebkitBackdropFilter: glassCss.backdropFilter,
                                  boxShadow: glassCss.boxShadow,
                                  textShadow: glassCss.textShadow,
                                }
                              : coverText.backdrop !== "none"
                                ? { textShadow: "0 2px 8px rgba(0,0,0,0.5)" }
                                : {}),
                          }}
                        >
                          {coverText.text}
                        </span>
                      );
                    })()}
                  </div>
                )}
                {recipient?.trim() && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-[6.8%] flex justify-center">
                    <span
                      className="rounded-full bg-black/42 px-2.5 py-0.5 font-card-serif font-medium uppercase tracking-[0.18em] text-white/95"
                      style={{ fontSize: "3.3cqw" }}
                    >
                      For {recipient.trim()}
                    </span>
                  </div>
                )}
              </div>

              <p
                data-cover-touch-hint="true"
                className="text-center text-[10.5px] font-medium text-neutral-500 dark:text-neutral-400"
              >
                Pinch to zoom · Drag to move · Double-tap to reset
              </p>

              <div className="flex w-full flex-wrap items-center justify-between gap-2 text-xs">
                {onChangeAdjustments ? (
                  <div
                    role="group"
                    aria-label="Cover zoom controls"
                    className="inline-flex items-center gap-0.5 rounded-full bg-black/8 p-0.5 text-[11px] font-semibold dark:bg-white/10"
                  >
                    <button
                      type="button"
                      data-cover-zoom-dec="true"
                      aria-label="Zoom out cover photo"
                      disabled={(coverAdjustments?.zoom ?? 1) <= 1.01}
                      onClick={() =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          zoom:
                            Math.round(
                              Math.max(1, (coverAdjustments?.zoom ?? 1) - 0.1) * 100,
                            ) / 100,
                        })
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-700 hover:bg-white disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[38px] text-center tabular-nums text-[11px] text-neutral-800 dark:text-neutral-100">
                      {Math.round((coverAdjustments?.zoom ?? 1) * 100)}%
                    </span>
                    <button
                      type="button"
                      data-cover-zoom-inc="true"
                      aria-label="Zoom in cover photo"
                      disabled={(coverAdjustments?.zoom ?? 1) >= 2.19}
                      onClick={() =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          zoom:
                            Math.round(
                              Math.min(2.2, (coverAdjustments?.zoom ?? 1) + 0.1) * 100,
                            ) / 100,
                        })
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-700 hover:bg-white disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                ) : (
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    Custom Cover Preview
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  {onChangeAdjustments && (
                    <button
                      type="button"
                      data-reset-cover-adjust="true"
                      onClick={() => onChangeAdjustments({})}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-black/8 px-2.5 text-[11px] font-medium text-neutral-700 hover:bg-black/14 dark:bg-white/10 dark:text-neutral-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setDimensionWarning(null);
                      onClearCover();
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-rose-500/12 px-2.5 text-[11px] font-medium text-rose-600 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Photo Editing Controls: Filters + Crop/Zoom + Tone */}
            {onChangeAdjustments && (
              <div className="space-y-2.5 border-t border-black/8 pt-2.5 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-1">
                  {COVER_FILTER_PRESETS.map((f) => {
                    const active = (coverAdjustments?.filter ?? "none") === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        data-cover-filter={f.id}
                        aria-pressed={active}
                        onClick={() =>
                          onChangeAdjustments({
                            ...coverAdjustments,
                            filter: f.id === "none" ? undefined : f.id,
                          })
                        }
                        className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition ${
                          active
                            ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                            : "bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
                        }`}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[10.5px]">
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Zoom</span>
                      <span className="tabular-nums">{Math.round((coverAdjustments?.zoom ?? 1) * 100)}%</span>
                    </span>
                    <input
                      type="range"
                      min={100}
                      max={220}
                      step={5}
                      value={Math.round((coverAdjustments?.zoom ?? 1) * 100)}
                      onChange={(e) =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          zoom: Number(e.target.value) / 100,
                        })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Brightness</span>
                      <span className="tabular-nums">{coverAdjustments?.brightness ?? 100}%</span>
                    </span>
                    <input
                      type="range"
                      min={65}
                      max={145}
                      step={5}
                      value={coverAdjustments?.brightness ?? 100}
                      onChange={(e) =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          brightness: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Pan X</span>
                      <span className="tabular-nums">
                        {Math.round(
                          Math.max(
                            -Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                            Math.min(
                              Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                              coverAdjustments?.offsetX ?? 0,
                            ),
                          ),
                        )}
                        %
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-Math.max(10, Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50))}
                      max={Math.max(10, Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50))}
                      step={1}
                      value={Math.round(
                        Math.max(
                          -Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                          Math.min(
                            Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                            coverAdjustments?.offsetX ?? 0,
                          ),
                        ),
                      )}
                      onChange={(e) => {
                        const rawVal = Number(e.target.value);
                        const nextZoom = Math.max(coverAdjustments?.zoom ?? 1, rawVal !== 0 ? 1.2 : 1);
                        const maxPan = Math.floor((nextZoom - 1) * 50);
                        onChangeAdjustments({
                          ...coverAdjustments,
                          zoom: nextZoom,
                          offsetX: Math.max(-maxPan, Math.min(maxPan, rawVal)),
                        });
                      }}
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Pan Y</span>
                      <span className="tabular-nums">
                        {Math.round(
                          Math.max(
                            -Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                            Math.min(
                              Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                              coverAdjustments?.offsetY ?? 0,
                            ),
                          ),
                        )}
                        %
                      </span>
                    </span>
                    <input
                      type="range"
                      min={-Math.max(10, Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50))}
                      max={Math.max(10, Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50))}
                      step={1}
                      value={Math.round(
                        Math.max(
                          -Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                          Math.min(
                            Math.floor(((coverAdjustments?.zoom ?? 1) - 1) * 50),
                            coverAdjustments?.offsetY ?? 0,
                          ),
                        ),
                      )}
                      onChange={(e) => {
                        const rawVal = Number(e.target.value);
                        const nextZoom = Math.max(coverAdjustments?.zoom ?? 1, rawVal !== 0 ? 1.2 : 1);
                        const maxPan = Math.floor((nextZoom - 1) * 50);
                        onChangeAdjustments({
                          ...coverAdjustments,
                          zoom: nextZoom,
                          offsetY: Math.max(-maxPan, Math.min(maxPan, rawVal)),
                        });
                      }}
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Contrast</span>
                      <span className="tabular-nums">{coverAdjustments?.contrast ?? 100}%</span>
                    </span>
                    <input
                      type="range"
                      min={70}
                      max={145}
                      step={5}
                      value={coverAdjustments?.contrast ?? 100}
                      onChange={(e) =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          contrast: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                  <label className="block">
                    <span className="flex justify-between font-medium text-neutral-600 dark:text-neutral-300">
                      <span>Saturation</span>
                      <span className="tabular-nums">{coverAdjustments?.saturate ?? 100}%</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      step={5}
                      value={coverAdjustments?.saturate ?? 100}
                      onChange={(e) =>
                        onChangeAdjustments({
                          ...coverAdjustments,
                          saturate: Number(e.target.value),
                        })
                      }
                      className="mt-0.5 h-6 w-full cursor-pointer accent-neutral-900 dark:accent-white"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        ) : null}

        <div className="space-y-2.5">
          <label
            data-cover-dropzone="true"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-4 py-4 text-center transition ${
              isDragging
                ? "border-[#b91c1c] bg-[#b91c1c]/12 text-[#b91c1c]"
                : "border-black/15 bg-black/[0.025] text-neutral-800 hover:bg-black/[0.05] dark:border-white/20 dark:bg-white/[0.04] dark:text-neutral-100"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <ImagePlus className="h-4 w-4" />
              <span>
                {customCoverDataUrl ? "Replace Cover Image" : "Upload Cover Image"}
              </span>
            </div>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Click, drop file, or paste with Ctrl+V
            </span>
            <span
              data-cover-resolution-hint="true"
              className="mt-0.5 text-[10.5px] font-medium text-neutral-600 dark:text-neutral-300"
            >
              Recommended: {COVER_IMAGE_GUIDELINES.recommendedWidth} × {COVER_IMAGE_GUIDELINES.recommendedHeight} px ({COVER_IMAGE_GUIDELINES.aspectLabel}) · Min {COVER_IMAGE_GUIDELINES.minWidth} × {COVER_IMAGE_GUIDELINES.minHeight} px
            </span>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
              Larger photos auto-resize up to {COVER_IMAGE_GUIDELINES.maxWidth} × {COVER_IMAGE_GUIDELINES.maxHeight} px
            </span>
            <input
              type="file"
              accept="image/*"
              data-cover-upload-input="true"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectedCoverFile(file);
                e.target.value = "";
              }}
            />
          </label>
          {dimensionWarning && (
            <p
              role="status"
              data-cover-dimension-warning="true"
              className="rounded-xl bg-amber-500/12 px-3 py-2 text-[11.5px] font-medium text-amber-800 dark:text-amber-300"
            >
              {dimensionWarning}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
