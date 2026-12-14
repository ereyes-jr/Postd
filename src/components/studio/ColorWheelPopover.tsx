"use client";

import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useEscapeKey } from "@/lib/useEscapeKey";

export interface ColorSwatchItem {
  label?: string;
  hex: string;
}

export function hexToHsv(rawHex: string): { h: number; s: number; v: number } {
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

export function hsvToHex(h: number, s: number, v: number): string {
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

interface ColorWheelPanelProps {
  color: string;
  onChange: (hex: string) => void;
  onClose: () => void;
  swatches?: ReadonlyArray<ColorSwatchItem>;
  closeAriaLabel?: string;
}

/**
 * Interactive Procreate-style HSV Color Wheel (Hue Ring + SV Square + Quick Swatches).
 */
export function ColorWheelPanel({
  color,
  onChange,
  onClose,
  swatches,
  closeAriaLabel = "Close color wheel",
}: ColorWheelPanelProps) {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRingRef = useRef<number | null>(null);
  const draggingSvRef = useRef<number | null>(null);

  // Store last explicit hue so white/black/gray keep wheel hue angle stable
  const [preservedHue, setPreservedHue] = useState<number>(() => hexToHsv(color).h);
  const parsedHsv = hexToHsv(color);
  const effectiveHue = parsedHsv.s > 0.04 ? parsedHsv.h : preservedHue;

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
    const sat = parsedHsv.s < 0.05 ? 0.78 : parsedHsv.s;
    const val = parsedHsv.v < 0.05 ? 0.92 : parsedHsv.v;
    onChange(hsvToHex(deg, sat, val));
  };

  const updateSvFromBox = (clientX: number, clientY: number) => {
    const el = svBoxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / Math.max(1, rect.height)));
    onChange(hsvToHex(effectiveHue, s, v));
  };

  const hueRad = (effectiveHue * Math.PI) / 180;
  const ringHandleRadius = 78;
  const hueHandleX = 90 + Math.sin(hueRad) * ringHandleRadius;
  const hueHandleY = 90 - Math.cos(hueRad) * ringHandleRadius;

  return (
    <>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="h-4 w-4 rounded-full border border-black/15 shadow-xs dark:border-white/20"
            style={{ backgroundColor: color }}
          />
          <span className="font-mono text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
            {color.toUpperCase()}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeAriaLabel}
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
              backgroundColor: color,
            }}
          />
        </div>
      </div>

      {/* Optional Quick Swatches */}
      {swatches && swatches.length > 0 && (
        <div className="mt-3 grid grid-cols-6 gap-1.5">
          {swatches.map((swatch) => {
            const active = color.toLowerCase() === swatch.hex.toLowerCase();
            return (
              <button
                key={swatch.hex}
                type="button"
                title={swatch.label ?? swatch.hex}
                aria-label={`Color ${swatch.label ?? swatch.hex}`}
                onClick={() => {
                  const hsv = hexToHsv(swatch.hex);
                  if (hsv.s > 0.04) setPreservedHue(hsv.h);
                  onChange(swatch.hex.toUpperCase());
                }}
                className={`h-6 w-6 rounded-full border border-black/15 transition ${
                  active
                    ? "scale-110 ring-2 ring-neutral-900 ring-offset-1 dark:ring-white"
                    : "hover:scale-105"
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
        </div>
      )}
    </>
  );
}

interface ColorWheelPopoverProps {
  color: string;
  onChange: (hex: string) => void;
  swatches?: ReadonlyArray<ColorSwatchItem>;
  renderTrigger: (args: {
    open: boolean;
    onClick: () => void;
    ref: RefObject<HTMLButtonElement | null>;
  }) => ReactNode;
}

const POPOVER_W = 224;

function computeClampedPopoverPos(
  rect: DOMRect,
  swatchCount: number,
): { left: number; top: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const estH = swatchCount > 6 ? 328 : swatchCount > 0 ? 296 : 254;
  const left = Math.max(
    12,
    Math.min(vw - POPOVER_W - 12, rect.left + rect.width / 2 - POPOVER_W / 2),
  );
  const preferAbove = rect.top > vh * 0.45;
  const rawTop = preferAbove ? rect.top - estH - 10 : rect.bottom + 10;
  const top = Math.max(12, Math.min(vh - estH - 12, rawTop));
  return { left, top };
}

export function ColorWheelPopover({
  color,
  onChange,
  swatches,
  renderTrigger,
}: ColorWheelPopoverProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number }>({
    left: 16,
    top: 80,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const swatchCount = swatches?.length ?? 0;

  useEscapeKey(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const handleResize = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (rect) {
        setPos(computeClampedPopoverPos(rect, swatchCount));
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [open, swatchCount]);

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      setPos(computeClampedPopoverPos(rect, swatchCount));
    }
    setOpen(true);
  };

  return (
    <>
      {renderTrigger({ open, onClick: handleToggle, ref: triggerRef })}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-50"
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />
            <div
              data-color-wheel-popover="true"
              onClick={(e) => e.stopPropagation()}
              style={{ left: pos.left, top: pos.top, width: POPOVER_W }}
              className="fixed z-50 max-w-[calc(100vw-24px)] rounded-3xl border border-white/30 bg-white/95 p-3 shadow-[0_22px_55px_rgba(0,0,0,0.42)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
            >
              <ColorWheelPanel
                color={color}
                onChange={onChange}
                onClose={() => setOpen(false)}
                swatches={swatches}
              />
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
