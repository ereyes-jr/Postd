"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Eraser,
  MousePointer2,
  PenTool,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { INK_COLORS, INK_TOOLS, type InkTool } from "@/lib/cardState";
import type { EraserKind } from "@/lib/ink";

interface StudioSideInkRailProps {
  inkColor: string;
  onChangeColor: (hex: string) => void;
  brushSize: number;
  onChangeBrushSize: (size: number) => void;
  inkTool: InkTool;
  onChangeInkTool: (tool: InkTool) => void;
  selectMode: boolean;
  onToggleSelectMode: () => void;
  eraserMode: boolean;
  onToggleEraser: () => void;
  eraserKind: EraserKind;
  onChangeEraserKind: (kind: EraserKind) => void;
  canUndo: boolean;
  canRedo: boolean;
  hasStrokes: boolean;
  isZoomed: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onResetZoom: () => void;
  popoverCloseTick: number;
  onOpenPanelChange?: (open: boolean) => void;
}

const MIN_BRUSH_SIZE = 1.5;
const MAX_BRUSH_SIZE = 16;

const QUICK_PALETTE_SWATCHES: Array<{ label: string; hex: string }> = [
  ...INK_COLORS.map((c) => ({ label: c.label, hex: c.hex })),
  { label: "Rose", hex: "#E11D48" },
  { label: "Coral", hex: "#EA580C" },
  { label: "Sky", hex: "#0284C7" },
  { label: "Lavender", hex: "#7C3AED" },
  { label: "Emerald", hex: "#059669" },
  { label: "Chalk White", hex: "#FFFFFF" },
];

function hexToHsv(rawHex: string): { h: number; s: number; v: number } {
  const cleaned = rawHex.replace("#", "").trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split("")
          .map((c) => c + c)
          .join("")
      : cleaned.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255 || 0;
  const g = parseInt(full.slice(2, 4), 16) / 255 || 0;
  const b = parseInt(full.slice(4, 6), 16) / 255 || 0;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;
  if (delta > 0.0001) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));

  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hue < 60) [rp, gp, bp] = [c, x, 0];
  else if (hue < 120) [rp, gp, bp] = [x, c, 0];
  else if (hue < 180) [rp, gp, bp] = [0, c, x];
  else if (hue < 240) [rp, gp, bp] = [0, x, c];
  else if (hue < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0");

  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`.toUpperCase();
}

export function StudioSideInkRail({
  inkColor,
  onChangeColor,
  brushSize,
  onChangeBrushSize,
  inkTool,
  onChangeInkTool,
  selectMode,
  onToggleSelectMode,
  eraserMode,
  onToggleEraser,
  eraserKind,
  onChangeEraserKind,
  canUndo,
  canRedo,
  hasStrokes,
  isZoomed,
  onUndo,
  onRedo,
  onClear,
  onResetZoom,
  popoverCloseTick,
  onOpenPanelChange,
}: StudioSideInkRailProps) {
  const [openPanelState, setOpenPanelState] = useState<{
    panel: "color" | "brush" | "size" | null;
    tick: number;
  }>({ panel: null, tick: 0 });
  const [isSlidingSize, setIsSlidingSize] = useState(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const draggingRingRef = useRef<number | null>(null);
  const draggingSvRef = useRef<number | null>(null);
  const draggingSizeRef = useRef<number | null>(null);

  // Store last explicit hue so desaturated colors (black/white/gray) keep wheel hue angle stable
  const [preservedHue, setPreservedHue] = useState<number>(() => hexToHsv(inkColor).h);
  const parsedHsv = hexToHsv(inkColor);
  const effectiveHue = parsedHsv.s > 0.04 ? parsedHsv.h : preservedHue;

  const openPanel =
    openPanelState.tick === popoverCloseTick ? openPanelState.panel : null;

  useEffect(() => {
    onOpenPanelChange?.(openPanel !== null);
  }, [openPanel, onOpenPanelChange]);

  const togglePanel = (target: "color" | "brush" | "size") => {
    setOpenPanelState((prev) => {
      const current = prev.tick === popoverCloseTick ? prev.panel : null;
      return {
        panel: current === target ? null : target,
        tick: popoverCloseTick,
      };
    });
  };

  const closePanels = () => {
    setOpenPanelState({ panel: null, tick: popoverCloseTick });
  };

  const updateHueFromRing = (clientX: number, clientY: number) => {
    const el = ringRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    // Match CSS conic-gradient(from 0deg): top (12 o'clock) = 0deg, clockwise
    let deg = (Math.atan2(clientX - cx, -(clientY - cy)) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    setPreservedHue(deg);
    const sat = parsedHsv.s < 0.05 && parsedHsv.v < 0.05 ? 0.85 : parsedHsv.s;
    const val = parsedHsv.v < 0.05 ? 0.9 : parsedHsv.v;
    onChangeColor(hsvToHex(deg, sat, val));
  };

  const updateSvFromBox = (clientX: number, clientY: number) => {
    const el = svBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
    onChangeColor(hsvToHex(effectiveHue, s, v));
  };

  const updateBrushFromSlider = (clientY: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(
      0,
      Math.min(1, (rect.bottom - clientY) / Math.max(1, rect.height)),
    );
    const next =
      Math.round((MIN_BRUSH_SIZE + ratio * (MAX_BRUSH_SIZE - MIN_BRUSH_SIZE)) * 10) / 10;
    onChangeBrushSize(next);
  };

  const sizeRatio = Math.max(
    0,
    Math.min(
      1,
      (brushSize - MIN_BRUSH_SIZE) / (MAX_BRUSH_SIZE - MIN_BRUSH_SIZE),
    ),
  );

  const hueRad = (effectiveHue * Math.PI) / 180;
  const ringHandleRadius = 78; // half of 180 minus half of 24px ring
  const hueHandleX = 90 + Math.sin(hueRad) * ringHandleRadius;
  const hueHandleY = 90 - Math.cos(hueRad) * ringHandleRadius;

  const activeToolMeta = INK_TOOLS.find((t) => t.id === inkTool) ?? INK_TOOLS[0];
  const isPenActive = !eraserMode && !selectMode;

  return (
    <div
      data-side-ink-rail="true"
      className={`relative mt-1 mb-0.5 flex max-w-[calc(100vw-16px)] shrink-0 select-none flex-row items-center gap-1 rounded-full border border-white/30 bg-white/88 px-1.5 py-0.5 shadow-[0_10px_28px_rgba(0,0,0,0.22)] backdrop-blur-2xl md:fixed md:left-3 md:top-1/2 md:mt-0 md:mb-0 md:-translate-y-1/2 md:flex-col md:gap-1.5 md:rounded-[28px] md:p-1.5 md:shadow-[0_16px_44px_rgba(0,0,0,0.32)] dark:border-white/15 dark:bg-neutral-900/90 ${
        openPanel !== null ? "z-40" : "z-20"
      }`}
      style={{ WebkitTouchCallout: "none" }}
      role="toolbar"
      aria-label="Drawing tools and color wheel"
    >
      {/* 1. Procreate Color Wheel Orb */}
      <div className="relative">
        <button
          type="button"
          data-side-color-wheel="true"
          aria-expanded={openPanel === "color"}
          aria-label="Ink color wheel"
          title={`Ink color ${inkColor.toUpperCase()}`}
          onClick={() => togglePanel("color")}
          className={`flex h-8 w-8 items-center justify-center rounded-full p-[2.5px] transition-transform hover:scale-105 md:h-9 md:w-9 ${
            openPanel === "color"
              ? "ring-2 ring-neutral-900 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-neutral-900"
              : "shadow-sm"
          }`}
          style={{
            background:
              "conic-gradient(#FF2D55, #FF9500, #FFCC00, #34C759, #00C7BE, #007AFF, #AF52DE, #FF2D55)",
          }}
        >
          <span
            className="block h-full w-full rounded-full border-2 border-white shadow-inner dark:border-neutral-900"
            style={{ backgroundColor: inkColor }}
          />
        </button>

        {openPanel === "color" && (
          <div
            data-color-wheel-popover="true"
            className="absolute left-0 top-full z-40 mt-2 w-[224px] max-w-[calc(100vw-24px)] rounded-3xl border border-white/30 bg-white/95 p-3 shadow-[0_22px_55px_rgba(0,0,0,0.38)] backdrop-blur-2xl md:left-full md:top-0 md:mt-0 md:ml-3 dark:border-white/15 dark:bg-neutral-900/95"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded-full border border-black/15 shadow-xs dark:border-white/20"
                  style={{ backgroundColor: inkColor }}
                />
                <span className="font-mono text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
                  {inkColor.toUpperCase()}
                </span>
              </div>
              <button
                type="button"
                onClick={closePanels}
                aria-label="Close color wheel"
                className="rounded-full p-1 text-neutral-500 hover:bg-black/6 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Hue Ring + Saturation/Value Square */}
            <div className="relative mx-auto flex h-[180px] w-[180px] items-center justify-center">
              <div
                ref={ringRef}
                data-color-hue-ring="true"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingRingRef.current = e.pointerId;
                  updateHueFromRing(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingRingRef.current !== e.pointerId) return;
                  e.preventDefault();
                  updateHueFromRing(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (draggingRingRef.current === e.pointerId) {
                    draggingRingRef.current = null;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }
                }}
                onPointerCancel={(e) => {
                  if (draggingRingRef.current === e.pointerId) draggingRingRef.current = null;
                }}
                className="absolute inset-0 h-[180px] w-[180px] shrink-0 cursor-crosshair rounded-full"
                style={{
                  touchAction: "none",
                  background:
                    "conic-gradient(from 0deg, #ff0000 0deg, #ffff00 60deg, #00ff00 120deg, #00ffff 180deg, #0000ff 240deg, #ff00ff 300deg, #ff0000 360deg)",
                  WebkitMaskImage:
                    "radial-gradient(farthest-side, transparent calc(100% - 23px), #000 calc(100% - 22px))",
                  maskImage:
                    "radial-gradient(farthest-side, transparent calc(100% - 23px), #000 calc(100% - 22px))",
                }}
              />

              {/* Hue Handle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.55)]"
                style={{
                  left: hueHandleX,
                  top: hueHandleY,
                  backgroundColor: `hsl(${Math.round(effectiveHue)}, 100%, 50%)`,
                }}
              />

              {/* Centered SV Square */}
              <div
                ref={svBoxRef}
                data-color-sv-square="true"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingSvRef.current = e.pointerId;
                  updateSvFromBox(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingSvRef.current !== e.pointerId) return;
                  e.preventDefault();
                  updateSvFromBox(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (draggingSvRef.current === e.pointerId) {
                    draggingSvRef.current = null;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }
                }}
                onPointerCancel={(e) => {
                  if (draggingSvRef.current === e.pointerId) draggingSvRef.current = null;
                }}
                className="relative z-10 h-[94px] w-[94px] shrink-0 cursor-crosshair overflow-hidden rounded-xl border border-black/15 shadow-sm"
                style={{
                  touchAction: "none",
                  backgroundColor: `hsl(${Math.round(effectiveHue)}, 100%, 50%)`,
                }}
              >
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: "linear-gradient(to right, #FFFFFF 0%, transparent 100%)",
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: "linear-gradient(to bottom, transparent 0%, #000000 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.6)]"
                  style={{
                    left: `${parsedHsv.s * 100}%`,
                    top: `${(1 - parsedHsv.v) * 100}%`,
                    backgroundColor: inkColor,
                  }}
                />
              </div>
            </div>

            {/* Quick Ink Swatches */}
            <div className="mt-3 grid grid-cols-6 gap-1.5">
              {QUICK_PALETTE_SWATCHES.map((swatch) => {
                const active = inkColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.hex}
                    type="button"
                    title={swatch.label}
                    aria-label={`Color ${swatch.label}`}
                    onClick={() => {
                      const hsv = hexToHsv(swatch.hex);
                      if (hsv.s > 0.04) setPreservedHue(hsv.h);
                      onChangeColor(swatch.hex);
                    }}
                    className={`h-6 w-6 rounded-full border border-black/12 transition ${
                      active
                        ? "scale-110 ring-2 ring-neutral-900 ring-offset-1 dark:ring-white"
                        : "hover:scale-105"
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 2. Brush / Nib & Select Tool Button (1st tap selects pen if on eraser/select; 2nd tap opens nib styles) */}
      <div className="relative">
        <button
          type="button"
          data-side-brush-toggle="true"
          aria-expanded={openPanel === "brush"}
          aria-pressed={isPenActive}
          title={
            isPenActive
              ? `${activeToolMeta.hint} (tap again to switch nib)`
              : "Switch to drawing pen"
          }
          onClick={() => {
            if (!isPenActive) {
              if (eraserMode) onToggleEraser();
              if (selectMode) onToggleSelectMode();
              closePanels();
              return;
            }
            togglePanel("brush");
          }}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition md:h-9 md:w-9 ${
            isPenActive
              ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
              : selectMode && !eraserMode
                ? "bg-sky-600 text-white shadow-sm"
                : "text-neutral-700 hover:bg-black/8 dark:text-neutral-200 dark:hover:bg-white/10"
          }`}
        >
          {selectMode ? (
            <MousePointer2 className="h-4 w-4" />
          ) : (
            <PenTool className="h-4 w-4" />
          )}
        </button>

        {openPanel === "brush" && (
          <div
            data-brush-popover="true"
            className="absolute left-1/2 top-full z-40 mt-2 flex w-40 -translate-x-1/2 flex-col gap-1 rounded-2xl border border-white/30 bg-white/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.36)] backdrop-blur-2xl md:left-full md:top-0 md:mt-0 md:ml-3 md:translate-x-0 dark:border-white/15 dark:bg-neutral-900/95"
          >
            {INK_TOOLS.map((t) => {
              const active = !selectMode && !eraserMode && inkTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  data-ink-tool={t.id}
                  onClick={() => {
                    onChangeInkTool(t.id);
                    if (eraserMode) onToggleEraser();
                    closePanels();
                  }}
                  className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                  }`}
                >
                  <span>{t.label}</span>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
                </button>
              );
            })}

            <div className="my-0.5 h-[1px] bg-black/8 dark:bg-white/12" />

            <button
              type="button"
              data-select-mode="true"
              aria-pressed={selectMode}
              onClick={() => {
                onToggleSelectMode();
                closePanels();
              }}
              className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                selectMode
                  ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                  : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
              }`}
            >
              <MousePointer2 className="h-3.5 w-3.5" />
              <span>Select / Edit</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. Eraser Button + Quick Object/Pixel Chip */}
      <button
        type="button"
        data-side-eraser="true"
        data-eraser-toggle="true"
        aria-pressed={eraserMode}
        title={eraserKind === "pixel" ? "Pixel eraser" : "Object eraser"}
        aria-label="Toggle eraser"
        onClick={() => {
          onToggleEraser();
          closePanels();
        }}
        className={`flex h-8 w-8 items-center justify-center rounded-full transition md:h-9 md:w-9 ${
          eraserMode
            ? "bg-rose-600 text-white shadow-sm"
            : "text-neutral-700 hover:bg-black/8 dark:text-neutral-200 dark:hover:bg-white/10"
        }`}
      >
        <Eraser className="h-4 w-4" />
      </button>

      {eraserMode && (
        <button
          type="button"
          data-eraser-kind={eraserKind === "object" ? "pixel" : "object"}
          title="Switch Object vs Pixel eraser"
          onClick={() =>
            onChangeEraserKind(eraserKind === "object" ? "pixel" : "object")
          }
          className="rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-rose-700 transition hover:bg-rose-500/25 md:px-2 dark:text-rose-200"
        >
          {eraserKind === "object" ? "Obj" : "Pix"}
        </button>
      )}

      <span className="h-5 w-[1px] shrink-0 bg-black/10 md:h-[1px] md:w-5 dark:bg-white/15" />

      {/* 4a. Compact Mobile Brush Size Popover (< md) */}
      <div className="relative flex items-center md:hidden">
        <button
          type="button"
          data-mobile-size-toggle="true"
          aria-expanded={openPanel === "size"}
          aria-label={`Brush size ${brushSize.toFixed(1)}px`}
          title="Brush size"
          onClick={() => togglePanel("size")}
          className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-[10.5px] font-semibold tabular-nums transition ${
            openPanel === "size"
              ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
              : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200"
          }`}
        >
          <span
            aria-hidden="true"
            className="rounded-full border border-black/15"
            style={{
              width: `${Math.max(4, Math.min(13, brushSize * 0.9))}px`,
              height: `${Math.max(4, Math.min(13, brushSize * 0.9))}px`,
              backgroundColor:
                openPanel === "size"
                  ? "currentColor"
                  : eraserMode
                    ? "#E11D48"
                    : inkColor,
            }}
          />
          <span>{brushSize.toFixed(1)}</span>
        </button>

        {openPanel === "size" && (
          <div
            data-mobile-size-popover="true"
            className="absolute left-1/2 top-full z-40 mt-2 flex w-[232px] max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/30 bg-white/95 px-3 py-2 shadow-[0_20px_50px_rgba(0,0,0,0.36)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
          >
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/6 dark:bg-white/85">
              <span
                className="rounded-full ring-1 ring-black/15"
                style={{
                  width: `${Math.max(4, Math.min(20, brushSize * 1.25))}px`,
                  height: `${Math.max(4, Math.min(20, brushSize * 1.25))}px`,
                  backgroundColor: eraserMode ? "#E11D48" : inkColor,
                }}
              />
            </div>
            <input
              type="range"
              min={MIN_BRUSH_SIZE}
              max={MAX_BRUSH_SIZE}
              step={0.2}
              value={brushSize}
              onChange={(e) => onChangeBrushSize(Number(e.target.value))}
              aria-label="Brush size"
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-neutral-900 dark:accent-white"
            />
            <span
              data-mobile-size-readout="true"
              className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold tabular-nums text-neutral-700 dark:text-neutral-200"
            >
              {brushSize.toFixed(1)}px
            </span>
          </div>
        )}
      </div>

      {/* 4b. Procreate-Style Vertical Brush Size Slider (Desktop / iPad >= md) */}
      <div className="relative hidden flex-col items-center md:flex">
        <div
          ref={sliderRef}
          data-side-size-slider="true"
          role="slider"
          aria-label="Brush size"
          aria-valuemin={MIN_BRUSH_SIZE}
          aria-valuemax={MAX_BRUSH_SIZE}
          aria-valuenow={brushSize}
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            draggingSizeRef.current = e.pointerId;
            setIsSlidingSize(true);
            updateBrushFromSlider(e.clientY);
          }}
          onPointerMove={(e) => {
            if (draggingSizeRef.current !== e.pointerId) return;
            e.preventDefault();
            updateBrushFromSlider(e.clientY);
          }}
          onPointerUp={(e) => {
            if (draggingSizeRef.current === e.pointerId) {
              draggingSizeRef.current = null;
              setIsSlidingSize(false);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }
          }}
          onPointerCancel={(e) => {
            if (draggingSizeRef.current === e.pointerId) {
              draggingSizeRef.current = null;
              setIsSlidingSize(false);
            }
          }}
          className="relative h-28 w-7 cursor-ns-resize overflow-hidden rounded-full border border-black/10 bg-black/8 p-0.5 dark:border-white/15 dark:bg-white/10"
          style={{ touchAction: "none" }}
        >
          <div
            className="pointer-events-none absolute inset-x-0.5 bottom-0.5 rounded-full bg-neutral-900/25 dark:bg-white/30"
            style={{ height: `calc(${Math.round(sizeRatio * 100)}% - 2px)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 h-4 w-4 -translate-x-1/2 translate-y-1/2 rounded-full border border-black/15 bg-white shadow-md"
            style={{
              bottom: `${8 + sizeRatio * 84}%`,
            }}
          />
        </div>
        <span className="mt-1 font-mono text-[9.5px] font-semibold tabular-nums text-neutral-600 dark:text-neutral-300">
          {brushSize.toFixed(1)}
        </span>

        {isSlidingSize && (
          <div
            data-size-preview-bubble="true"
            className="pointer-events-none absolute left-full top-1/2 z-40 ml-3 flex -translate-y-1/2 items-center gap-2 rounded-2xl border border-white/30 bg-white/95 px-3 py-2 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/95"
          >
            <div className="flex h-6 w-6 items-center justify-center">
              <span
                className="rounded-full border border-black/10"
                style={{
                  width: `${Math.max(4, Math.min(22, brushSize * 1.35))}px`,
                  height: `${Math.max(4, Math.min(22, brushSize * 1.35))}px`,
                  backgroundColor: eraserMode ? "#E11D48" : inkColor,
                }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-neutral-800 dark:text-neutral-100">
              {brushSize.toFixed(1)}px
            </span>
          </div>
        )}
      </div>

      <span className="h-5 w-[1px] shrink-0 bg-black/10 md:h-[1px] md:w-5 dark:bg-white/15" />

      {/* 5. Undo / Redo / Clear / Fit 100% */}
      <button
        type="button"
        data-side-undo="true"
        disabled={!canUndo}
        title="Undo (or 2-finger tap)"
        aria-label="Undo stroke"
        onClick={onUndo}
        className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-700 transition hover:bg-black/8 disabled:opacity-30 md:h-8 md:w-8 dark:text-neutral-200 dark:hover:bg-white/10"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        data-side-redo="true"
        disabled={!canRedo}
        title="Redo (or 3-finger tap)"
        aria-label="Redo stroke"
        onClick={onRedo}
        className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-700 transition hover:bg-black/8 disabled:opacity-30 md:h-8 md:w-8 dark:text-neutral-200 dark:hover:bg-white/10"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        data-side-clear="true"
        disabled={!hasStrokes}
        title="Clear panel strokes"
        aria-label="Clear ink"
        onClick={onClear}
        className="flex h-7 w-7 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-500/12 disabled:opacity-30 md:h-8 md:w-8 dark:text-rose-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>

      {isZoomed && (
        <button
          type="button"
          data-side-fit="true"
          title="Fit to screen (100%)"
          aria-label="Reset zoom to 100%"
          onClick={onResetZoom}
          className="flex h-7 w-7 items-center justify-center rounded-full text-amber-700 transition hover:bg-amber-500/15 md:h-8 md:w-8 dark:text-amber-300"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
