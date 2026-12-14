"use client";

import { Minus, PenTool, Plus, Sparkles } from "lucide-react";
import {
  CARD_FIELD_FONT_LIMITS,
  CARD_FONT_OPTIONS,
  COVER_TEXT_COLORS,
  CUSTOM_HANDWRITING_FONT_FAMILY,
  INSIDE_TEXT_COLORS,
  MAX_CARD_FONT_SIZE_PT,
  MIN_CARD_FONT_SIZE_PT,
  resolveCardFontSizePt,
  resolveFieldFontSizePt,
  type CardPayload,
  type CardTextFieldKey,
  type CoverTextOverlay,
} from "@/lib/cardState";
import type { CardTheme } from "@/themes/types";
import { ColorWheelPopover } from "./ColorWheelPopover";

interface StudioBottomTextDockProps {
  payload: CardPayload;
  activeTheme: CardTheme;
  activeField?: CardTextFieldKey | null;
  onSelectField?: (field: CardTextFieldKey | null) => void;
  customFontName?: string;
  onOpenFontMaker?: () => void;
  onUpdate: (patch: Partial<CardPayload>) => void;
  onDone: () => void;
}

export function StudioBottomTextDock({
  payload,
  activeTheme,
  activeField = null,
  onSelectField,
  customFontName,
  onOpenFontMaker,
  onUpdate,
  onDone,
}: StudioBottomTextDockProps) {
  const activeFontId = payload.fontFamily ?? "sf-serif";
  const fieldMeta = activeField ? CARD_FIELD_FONT_LIMITS[activeField] : null;
  const activeSizePt = activeField
    ? resolveFieldFontSizePt(payload, activeField)
    : resolveCardFontSizePt(payload);
  const minPt = fieldMeta ? fieldMeta.minPt : MIN_CARD_FONT_SIZE_PT;
  const maxPt = fieldMeta ? fieldMeta.maxPt : MAX_CARD_FONT_SIZE_PT;
  const activeLeftAlign = payload.leftNoteAlign ?? "left";
  const effectiveCustomName = customFontName || payload.customFont?.name;
  const stepFontPt = (delta: number) => {
    const nextPt = Math.max(minPt, Math.min(maxPt, activeSizePt + delta));
    if (activeField) {
      onUpdate({
        textFieldSizesPt: {
          ...(payload.textFieldSizesPt ?? {}),
          [activeField]: nextPt,
        },
      });
    } else {
      onUpdate({ textFontSizePt: nextPt, textFieldSizesPt: undefined });
    }
  };

  return (
    <div
      data-text-dock="true"
      className="relative z-30 flex w-full shrink-0 justify-center px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-3"
    >
      <div className="pointer-events-auto flex max-h-[35dvh] max-w-[96vw] flex-col gap-2 overflow-y-auto overscroll-contain rounded-3xl border border-white/25 bg-white/85 px-3 py-2 shadow-[0_16px_44px_rgba(0,0,0,0.34)] backdrop-blur-2xl sm:max-h-[38dvh] sm:px-4 sm:py-2.5 dark:border-white/15 dark:bg-neutral-900/85">
        {/* Top Dock Row: Font Label + Always-Visible Done */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Font &amp; Style
          </span>
          <button
            type="button"
            data-text-dock-done="true"
            onClick={onDone}
            className="shrink-0 rounded-full bg-neutral-900 px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            Done
          </button>
        </div>

        {/* Font Picker Strip + Custom Handwriting Font Maker */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {effectiveCustomName && (
            <button
              type="button"
              data-font-choice="custom-handwriting"
              aria-pressed={activeFontId === "custom-handwriting"}
              onClick={() => onUpdate({ fontFamily: "custom-handwriting" })}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                activeFontId === "custom-handwriting"
                  ? "bg-[#FA2D48] text-white shadow-sm"
                  : "border border-[#FA2D48]/35 bg-[#FA2D48]/10 text-[#b91c1c] hover:bg-[#FA2D48]/18 dark:text-rose-200"
              }`}
              style={{
                fontFamily: `"${CUSTOM_HANDWRITING_FONT_FAMILY}", var(--font-caveat), cursive`,
              }}
            >
              {effectiveCustomName}
            </button>
          )}
          {CARD_FONT_OPTIONS.map((f) => {
            const selected = activeFontId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-font-choice={f.id}
                aria-pressed={selected}
                onClick={() => onUpdate({ fontFamily: f.id })}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                  selected
                    ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                    : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/15"
                }`}
                style={{ fontFamily: f.family }}
              >
                {f.label}
              </button>
            );
          })}
          {onOpenFontMaker && (
            <button
              type="button"
              data-open-font-maker="true"
              onClick={onOpenFontMaker}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-500/22 dark:border-amber-400/35 dark:text-amber-200"
            >
              <PenTool className="h-3 w-3" />
              <span>{effectiveCustomName ? "Edit My Font" : "Make My Font"}</span>
            </button>
          )}
        </div>

        {/* Text Color (consistent Auto + Swatches + Custom Color Picker) */}
        <div className="flex flex-wrap items-center justify-center gap-2 border-t border-black/8 pt-1.5 dark:border-white/10">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Color
          </span>
          <ColorSwatchStrip
            colors={INSIDE_TEXT_COLORS}
            value={payload.textColorHex}
            fallbackHex={activeTheme.palette.inkPrimary || "#2D2620"}
            showAuto
            autoLabel="Auto"
            dataPrefix="inside-text-color"
            onChange={(hex) => onUpdate({ textColorHex: hex })}
          />
        </div>

        {/* Pt Font Size Stepper + Left Align + Optional Variant */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-black/8 pt-2 dark:border-white/10">
          {/* Granular Per-Field Font Size Pt Stepper */}
          <div
            role="group"
            aria-label="Text font size in points"
            className="inline-flex items-center gap-0.5 rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
          >
            {onSelectField && (
              <button
                type="button"
                data-font-size-target="true"
                onClick={() => onSelectField(activeField ? null : "body")}
                title={
                  activeField
                    ? `Resizing ${fieldMeta?.label} only (tap to switch to All text)`
                    : "Resizing all text proportionally (tap to target Message)"
                }
                className="rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-neutral-700 shadow-2xs transition hover:bg-white dark:bg-neutral-800 dark:text-neutral-200"
              >
                {fieldMeta ? fieldMeta.label : "All"}
              </button>
            )}
            <button
              type="button"
              data-font-size-dec="true"
              aria-label="Decrease font size"
              disabled={activeSizePt <= minPt}
              onClick={() => stepFontPt(-1)}
              className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-700 transition hover:bg-white hover:shadow-xs disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span
              data-font-size-value="true"
              className="min-w-[34px] text-center tabular-nums text-[11px] font-semibold text-neutral-800 dark:text-neutral-100"
            >
              {activeSizePt}pt
            </span>
            <button
              type="button"
              data-font-size-inc="true"
              aria-label="Increase font size"
              disabled={activeSizePt >= maxPt}
              onClick={() => stepFontPt(1)}
              className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-700 transition hover:bg-white hover:shadow-xs disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Left Page Alignment */}
          <div
            role="group"
            aria-label="Left note alignment"
            className="inline-flex items-center rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
          >
            {(["left", "center"] as const).map((al) => (
              <button
                key={al}
                type="button"
                data-left-align={al}
                aria-pressed={activeLeftAlign === al}
                onClick={() => onUpdate({ leftNoteAlign: al })}
                className={`rounded-full px-2 py-0.5 capitalize transition ${
                  activeLeftAlign === al
                    ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {al}
              </button>
            ))}
          </div>

          {activeTheme.variants && activeTheme.variants.length > 0 && (
            <select
              aria-label="Scene variant"
              value={payload.variantId ?? activeTheme.variants[0].id}
              onChange={(e) => onUpdate({ variantId: e.target.value })}
              className="ml-1 rounded-full border border-black/12 bg-white/90 px-2.5 py-1 text-[16px] font-medium text-neutral-800 focus:outline-none sm:text-[11px] dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            >
              {activeTheme.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    </div>
  );
}

interface ColorSwatchStripProps {
  colors: readonly string[];
  value?: string;
  fallbackHex: string;
  showAuto?: boolean;
  autoLabel?: string;
  dataPrefix: string;
  onChange: (hex: string | undefined) => void;
}

function ColorSwatchStrip({
  colors,
  value,
  fallbackHex,
  showAuto = false,
  autoLabel = "Auto",
  dataPrefix,
  onChange,
}: ColorSwatchStripProps) {
  const normalizedValue = value?.toUpperCase();
  const isPresetMatch = Boolean(
    normalizedValue && colors.some((c) => c.toUpperCase() === normalizedValue),
  );
  const isCustomActive = Boolean(normalizedValue && !isPresetMatch);

  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {showAuto && (
        <button
          type="button"
          {...{ [`data-${dataPrefix}`]: "auto" }}
          aria-pressed={!normalizedValue}
          onClick={() => onChange(undefined)}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
            !normalizedValue
              ? "bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-neutral-900"
              : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/15"
          }`}
        >
          <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{autoLabel}</span>
        </button>
      )}
      {colors.map((hex) => {
        const selected = normalizedValue === hex.toUpperCase();
        return (
          <button
            key={hex}
            type="button"
            {...{ [`data-${dataPrefix}`]: hex }}
            aria-label={`Text color ${hex}`}
            aria-pressed={selected}
            onClick={() => onChange(hex.toUpperCase())}
            className={`h-5 w-5 rounded-full border border-black/15 transition-transform ${
              selected ? "scale-110 ring-2 ring-[#FA2D48] ring-offset-1" : "hover:scale-105"
            }`}
            style={{ backgroundColor: hex }}
          />
        );
      })}
      <ColorWheelPopover
        color={normalizedValue ?? fallbackHex}
        onChange={(hex) => onChange(hex.toUpperCase())}
        swatches={colors.map((hex) => ({ hex }))}
        renderTrigger={({ open, onClick, ref }) => (
          <button
            ref={ref}
            type="button"
            {...{ [`data-${dataPrefix}-custom`]: "true" }}
            aria-label="Open custom color wheel"
            aria-expanded={open}
            title="Custom color wheel"
            onClick={onClick}
            className={`relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full p-[1.5px] transition-transform ${
              open || isCustomActive
                ? "scale-110 ring-2 ring-[#FA2D48] ring-offset-1"
                : "hover:scale-105"
            }`}
            style={{
              background:
                "conic-gradient(#FF2D55, #FF9500, #FFCC00, #34C759, #00C7BE, #007AFF, #AF52DE, #FF2D55)",
            }}
          >
            <span
              className="h-full w-full rounded-full border border-black/15"
              style={{ backgroundColor: normalizedValue ?? fallbackHex }}
            />
          </button>
        )}
      />
    </div>
  );
}

interface StudioBottomCoverTextDockProps {
  coverText?: CoverTextOverlay;
  onChange: (next: CoverTextOverlay | undefined) => void;
  onDone: () => void;
}

export function StudioBottomCoverTextDock({
  coverText,
  onChange,
  onDone,
}: StudioBottomCoverTextDockProps) {
  const current: CoverTextOverlay = {
    text: coverText?.text ?? "",
    yPct: coverText?.yPct ?? 78,
    color: coverText?.color ?? "#FFFFFF",
    fontSizePt: coverText?.fontSizePt ?? 20,
    backdrop: coverText?.backdrop ?? "shadow",
  };
  const update = (patch: Partial<CoverTextOverlay>) => {
    const merged = { ...current, ...patch };
    onChange(merged.text.length > 0 ? merged : undefined);
  };

  return (
    <div
      data-cover-text-dock="true"
      className="relative z-30 flex w-full shrink-0 justify-center px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-3"
    >
      <div className="pointer-events-auto flex max-h-[34dvh] w-full max-w-[540px] flex-col gap-2 overflow-y-auto overscroll-contain rounded-3xl border border-white/25 bg-white/90 px-3 py-2.5 shadow-[0_16px_44px_rgba(0,0,0,0.34)] backdrop-blur-2xl sm:px-4 dark:border-white/15 dark:bg-neutral-900/90">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Cover Text
          </span>
          <div className="flex items-center gap-1.5">
            {current.text.trim() && (
              <button
                type="button"
                onClick={() => onChange(undefined)}
                className="rounded-full bg-rose-500/12 px-2.5 py-1 text-[10.5px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              data-cover-text-done="true"
              onClick={onDone}
              className="rounded-full bg-neutral-900 px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              Done
            </button>
          </div>
        </div>

        <input
          type="text"
          data-cover-text-input="true"
          aria-label="Cover caption text"
          value={current.text}
          onChange={(e) => update({ text: e.target.value })}
          placeholder="Add a title or caption on the cover…"
          className="w-full rounded-xl border border-black/12 bg-white px-3 py-1.5 text-[16px] text-neutral-900 placeholder:text-neutral-400 focus:border-[#FA2D48] focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Font Size - / + */}
          <div className="inline-flex items-center gap-0.5 rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10">
            <button
              type="button"
              aria-label="Smaller cover text"
              disabled={(current.fontSizePt ?? 20) <= 12}
              onClick={() =>
                update({ fontSizePt: Math.max(12, (current.fontSizePt ?? 20) - 2) })
              }
              className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-700 hover:bg-white disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[32px] text-center tabular-nums text-[10.5px] font-semibold text-neutral-800 dark:text-neutral-100">
              {current.fontSizePt ?? 20}pt
            </span>
            <button
              type="button"
              aria-label="Larger cover text"
              disabled={(current.fontSizePt ?? 20) >= 36}
              onClick={() =>
                update({ fontSizePt: Math.min(36, (current.fontSizePt ?? 20) + 2) })
              }
              className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-700 hover:bg-white disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-neutral-800"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {/* Colors */}
          <ColorSwatchStrip
            colors={COVER_TEXT_COLORS}
            value={current.color ?? "#FFFFFF"}
            fallbackHex="#FFFFFF"
            dataPrefix="cover-text-color"
            onChange={(hex) => update({ color: hex ?? "#FFFFFF" })}
          />

          {/* Vertical Placement */}
          <div className="inline-flex rounded-full bg-black/6 p-0.5 text-[10px] font-semibold dark:bg-white/10">
            {(
              [
                { label: "Top", yPct: 22 },
                { label: "Mid", yPct: 50 },
                { label: "Bot", yPct: 78 },
              ] as const
            ).map((pos) => (
              <button
                key={pos.label}
                type="button"
                onClick={() => update({ yPct: pos.yPct })}
                className={`rounded-full px-2 py-0.5 transition ${
                  Math.abs((current.yPct ?? 78) - pos.yPct) <= 10
                    ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>

          {/* Style */}
          <div className="inline-flex rounded-full bg-black/6 p-0.5 text-[10px] font-semibold dark:bg-white/10">
            {(
              [
                { id: "shadow", label: "Shadow" },
                { id: "glass", label: "Glass" },
                { id: "none", label: "Plain" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => update({ backdrop: st.id })}
                className={`rounded-full px-2 py-0.5 transition ${
                  (current.backdrop ?? "shadow") === st.id
                    ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                    : "text-neutral-600 dark:text-neutral-300"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
