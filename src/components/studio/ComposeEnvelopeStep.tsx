"use client";

import { Sparkles } from "lucide-react";
import type { CardPayload } from "@/lib/cardState";
import {
  ENVELOPE_THEMES,
  WAX_SEAL_COLORS,
  WAX_SEAL_ICONS,
  type ResolvedEnvelopeSpec,
  type buildWaxSealAppearance,
} from "@/lib/envelopes";
import { ColorWheelPopover } from "./ColorWheelPopover";

interface ComposeEnvelopeStepProps {
  payload: CardPayload;
  aspect: number;
  themeEnvelopeColorHex?: string;
  envSpec: ResolvedEnvelopeSpec;
  waxSealAppearance: ReturnType<typeof buildWaxSealAppearance>;
  waxSealGlyph: string;
  guidedTipsEnabled: boolean;
  updatePayload: (updater: (prev: CardPayload) => CardPayload) => void;
  showToast: (msg: string) => void;
}

export function ComposeEnvelopeStep({
  payload,
  aspect,
  themeEnvelopeColorHex,
  envSpec,
  waxSealAppearance,
  waxSealGlyph,
  guidedTipsEnabled,
  updatePayload,
  showToast,
}: ComposeEnvelopeStepProps) {
  const isAutoEnv =
    !payload.envelopeColorHex &&
    (!payload.envelopeThemeId || payload.envelopeThemeId === "match");
  const themeAutoHex = themeEnvelopeColorHex ?? "#9E1F28";
  const isCustomEnv = Boolean(payload.envelopeColorHex);

  return (
    <div className="my-auto flex w-full shrink-0 flex-col items-center gap-2.5 sm:gap-3">
      {!guidedTipsEnabled && (
        <p className="text-[11px] font-medium tracking-wide text-white/75">
          Step 1 of 4 · Address your envelope &amp; pick its color
        </p>
      )}
      <div
        className="relative flex w-[min(86vw,380px)] shrink-0 items-center justify-center overflow-hidden rounded-[20px] shadow-[0_24px_60px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-white/25 sm:w-[min(92vw,460px)]"
        style={{
          aspectRatio: `${1 / Math.max(0.55, aspect)}`,
          backgroundColor: envSpec.colorHex,
        }}
      >
        {/* Soft Horizontal V-Flap */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[55%] opacity-90"
          style={{
            backgroundColor: envSpec.flapColorHex,
            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
          }}
        />
        <div
          aria-hidden="true"
          data-envelope-preview-seal="true"
          className="pointer-events-none absolute left-1/2 top-[53%] flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg"
          style={{
            background: waxSealAppearance.background,
            borderColor: waxSealAppearance.borderColor,
            color: waxSealAppearance.textColor,
          }}
        >
          {waxSealGlyph}
        </div>
        <div
          className="relative z-10 mt-auto pb-6 text-center"
          style={{ color: envSpec.textColorHex }}
        >
          <div className="text-[10px] tracking-[0.24em] uppercase opacity-75">
            ✦ Special Delivery ✦
          </div>
          <div className="font-card-serif mt-1 text-lg">
            {payload.recipient.trim()
              ? `For ${payload.recipient.trim()}`
              : "For Someone Special"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/85 px-3.5 py-1.5 backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80">
        <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
          To:
        </span>
        <input
          type="text"
          aria-label="Recipient name"
          value={payload.recipient}
          onChange={(e) =>
            updatePayload((prev) => ({ ...prev, recipient: e.target.value }))
          }
          placeholder="Recipient name (optional)"
          className="w-48 bg-transparent text-[16px] font-semibold text-neutral-900 focus:outline-none sm:text-xs dark:text-white"
        />
      </div>

      {/* Envelope Color Picker */}
      <div
        data-envelope-themes="true"
        className="flex max-w-[min(92vw,460px)] flex-col items-center rounded-2xl border border-white/25 bg-white/84 px-3 py-2 backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/84"
      >
        <div className="flex w-full flex-wrap items-center justify-center gap-1.5 border-b border-black/8 pb-1.5 dark:border-white/10">
          <button
            type="button"
            data-envelope-theme="match"
            aria-pressed={isAutoEnv}
            onClick={() =>
              updatePayload((prev) => ({
                ...prev,
                envelopeThemeId: undefined,
                envelopeColorHex: undefined,
              }))
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              isAutoEnv
                ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                : "bg-black/[0.04] text-neutral-700 hover:bg-black/8 dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-white/12"
            }`}
          >
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>Auto (Theme)</span>
            <span
              className="h-2.5 w-2.5 rounded-full ring-1 ring-black/20 dark:ring-white/25"
              style={{ backgroundColor: themeAutoHex }}
            />
          </button>

          <ColorWheelPopover
            color={payload.envelopeColorHex ?? envSpec.colorHex}
            onChange={(hex) =>
              updatePayload((prev) => ({
                ...prev,
                envelopeColorHex: hex.toUpperCase(),
                envelopeThemeId: undefined,
              }))
            }
            swatches={ENVELOPE_THEMES.filter((p) => p.id !== "match").map(
              (p) => ({ label: p.label, hex: p.swatchHex }),
            )}
            renderTrigger={({ open, onClick, ref }) => (
              <button
                ref={ref}
                type="button"
                data-envelope-custom-color="true"
                aria-expanded={open}
                aria-label="Open custom envelope color wheel"
                onClick={onClick}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  open || isCustomEnv
                    ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                    : "bg-black/[0.04] text-neutral-700 hover:bg-black/8 dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-white/12"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="flex h-3.5 w-3.5 items-center justify-center rounded-full p-[1.5px]"
                  style={{
                    background:
                      "conic-gradient(#FF2D55, #FF9500, #FFCC00, #34C759, #00C7BE, #007AFF, #AF52DE, #FF2D55)",
                  }}
                >
                  <span
                    className="h-full w-full rounded-full ring-1 ring-black/15"
                    style={{
                      backgroundColor: payload.envelopeColorHex ?? envSpec.colorHex,
                    }}
                  />
                </span>
                <span>Custom</span>
              </button>
            )}
          />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-1 pt-1.5">
          {ENVELOPE_THEMES.filter((p) => p.id !== "match").map((preset) => {
            const active = !isCustomEnv && payload.envelopeThemeId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                data-envelope-theme={preset.id}
                aria-pressed={active}
                onClick={() =>
                  updatePayload((prev) => ({
                    ...prev,
                    envelopeThemeId: preset.id,
                    envelopeColorHex: undefined,
                  }))
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                    : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full ring-1 ring-black/20 dark:ring-white/25"
                  style={{ backgroundColor: preset.swatchHex }}
                />
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>

        {/* Wax Seal Button Customization */}
        <div className="mt-2 flex w-full flex-col items-center gap-1.5 border-t border-black/8 pt-2 dark:border-white/10">
          <div
            data-wax-seal-colors="true"
            className="flex flex-wrap items-center justify-center gap-1.5"
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Wax Seal
            </span>
            <button
              type="button"
              data-wax-seal-color="auto"
              aria-pressed={!payload.waxSealColorHex}
              onClick={() =>
                updatePayload((prev) => ({
                  ...prev,
                  waxSealColorHex: undefined,
                }))
              }
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
                !payload.waxSealColorHex
                  ? "bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-neutral-900"
                  : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200"
              }`}
            >
              <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Auto</span>
            </button>
            {WAX_SEAL_COLORS.map((hex) => {
              const selected =
                payload.waxSealColorHex?.toUpperCase() === hex.toUpperCase();
              return (
                <button
                  key={hex}
                  type="button"
                  data-wax-seal-color={hex}
                  aria-label={`Wax seal color ${hex}`}
                  aria-pressed={selected}
                  onClick={() =>
                    updatePayload((prev) => ({
                      ...prev,
                      waxSealColorHex: hex.toUpperCase(),
                    }))
                  }
                  className={`h-5 w-5 rounded-full border border-black/20 transition-transform ${
                    selected
                      ? "scale-110 ring-2 ring-[#FA2D48] ring-offset-1"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              );
            })}
            <ColorWheelPopover
              color={payload.waxSealColorHex ?? envSpec.sealHex}
              onChange={(hex) =>
                updatePayload((prev) => ({
                  ...prev,
                  waxSealColorHex: hex.toUpperCase(),
                }))
              }
              swatches={WAX_SEAL_COLORS.map((hex) => ({ hex }))}
              renderTrigger={({ open, onClick, ref }) => (
                <button
                  ref={ref}
                  type="button"
                  data-wax-seal-color-custom="true"
                  title="Custom wax seal color wheel"
                  aria-label="Open custom wax seal color wheel"
                  aria-expanded={open}
                  onClick={onClick}
                  className={`relative flex h-5 w-5 cursor-pointer items-center justify-center rounded-full p-[1.5px] transition-transform ${
                    open ||
                    (payload.waxSealColorHex &&
                      !WAX_SEAL_COLORS.some(
                        (c) =>
                          c.toUpperCase() === payload.waxSealColorHex?.toUpperCase(),
                      ))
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
                    style={{
                      backgroundColor: payload.waxSealColorHex ?? envSpec.sealHex,
                    }}
                  />
                </button>
              )}
            />
          </div>

          <div
            data-wax-seal-icons="true"
            className="flex flex-wrap items-center justify-center gap-1"
          >
            <span className="mr-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              Stamp
            </span>
            {WAX_SEAL_ICONS.map((item) => {
              const selected = (payload.waxSealIcon ?? "star") === item.id;
              const isInitial = item.id === "initial";
              return (
                <button
                  key={item.id}
                  type="button"
                  data-wax-seal-icon={item.id}
                  title={item.label}
                  aria-label={`Wax seal stamp: ${item.label}`}
                  aria-pressed={selected}
                  onClick={() => {
                    updatePayload((prev) => ({
                      ...prev,
                      waxSealIcon: item.id,
                    }));
                    if (isInitial && !payload.recipient.trim()) {
                      showToast("Type a recipient name in To: to stamp their initial");
                    }
                  }}
                  className={`flex h-6 min-w-[28px] items-center justify-center rounded-full text-[11px] font-bold transition ${
                    isInitial ? "px-2.5 font-semibold" : "px-1.5"
                  } ${
                    selected
                      ? "bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-neutral-900"
                      : "bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
                  }`}
                >
                  {isInitial ? "Initial" : item.glyph}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
