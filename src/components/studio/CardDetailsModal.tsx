"use client";

import { X } from "lucide-react";
import { CARD_FONT_OPTIONS, CARD_TEXT_PRESETS, type CardPayload } from "@/lib/cardState";
import { useEscapeKey } from "@/lib/useEscapeKey";
import type { CardTheme } from "@/themes/types";

interface CardDetailsModalProps {
  open: boolean;
  onClose: () => void;
  themes: CardTheme[];
  payload: CardPayload;
  onSelectTheme: (themeId: string) => void;
  onUpdate: (patch: Partial<CardPayload>) => void;
}

export function CardDetailsModal({
  open,
  onClose,
  themes,
  payload,
  onSelectTheme,
  onUpdate,
}: CardDetailsModalProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  const activeTheme = themes.find((t) => t.id === payload.themeId) ?? themes[0];
  const artistThemes = themes.filter((t) => !t.isPrivate && Boolean(t.artist));
  const publicThemes = themes.filter((t) => !t.isPrivate && !t.artist);
  const privateThemes = themes.filter((t) => t.isPrivate);

  const activeFontId = payload.fontFamily ?? "sf-serif";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Card Text &amp; Fonts
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Choose a preset, font, or customize your message.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card text modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 text-sm">
          {/* Quick Message Presets */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Message Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CARD_TEXT_PRESETS.map((preset) => {
                const isMatch = payload.greetingHeadline === preset.headline;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-text-preset={preset.id}
                    onClick={() =>
                      onUpdate({
                        greetingHeadline: preset.headline,
                        greetingBody: preset.body,
                        signature: preset.signature,
                        fontFamily: preset.fontFamily,
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      isMatch
                        ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                        : "border-black/10 bg-black/5 text-neutral-700 hover:bg-black/10 dark:border-white/15 dark:bg-white/10 dark:text-neutral-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Picker */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Font
            </span>
            <div className="grid grid-cols-4 gap-2">
              {CARD_FONT_OPTIONS.map((f) => {
                const selected = activeFontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-font-choice={f.id}
                    aria-pressed={selected}
                    onClick={() => onUpdate({ fontFamily: f.id })}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition ${
                      selected
                        ? "border-[#b91c1c] bg-[#b91c1c]/10 text-[#b91c1c] dark:border-[#f87171] dark:text-[#fca5a5]"
                        : "border-black/10 bg-white/80 text-neutral-800 hover:bg-black/5 dark:border-white/12 dark:bg-white/5 dark:text-neutral-200"
                    }`}
                  >
                    <span className="text-base leading-none" style={{ fontFamily: f.family }}>
                      {f.sample}
                    </span>
                    <span className="whitespace-nowrap text-[10.5px] font-medium">{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Card Theme
            </label>
            <select
              value={payload.themeId}
              onChange={(e) => onSelectTheme(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-amber-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            >
              <optgroup label="Public Themes">
                {publicThemes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
              {artistThemes.length > 0 && (
                <optgroup label="Featured Artists">
                  {artistThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.artist!.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {privateThemes.length > 0 && (
                <optgroup label="Private Collection">
                  {privateThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {activeTheme?.description && (
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {activeTheme.description}
              </p>
            )}
            {activeTheme?.artist && (
              <p className="mt-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                Artwork by{" "}
                {/^https:\/\//i.test(activeTheme.artist.url ?? "") ? (
                  <a
                    href={activeTheme.artist.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-amber-500/60 underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                  >
                    {activeTheme.artist.name}
                  </a>
                ) : (
                  <span>{activeTheme.artist.name}</span>
                )}
                {activeTheme.artist.handle ? ` (${activeTheme.artist.handle})` : ""}
              </p>
            )}
          </div>

          {activeTheme?.variants && activeTheme.variants.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Scene Variant
              </label>
              <select
                value={payload.variantId ?? activeTheme.variants[0].id}
                onChange={(e) => onUpdate({ variantId: e.target.value })}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              >
                {activeTheme.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTheme?.interactiveProps?.hasDigitalGiftSlot && (
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Digital Gift Link or Code (Inside Pocket)
              </label>
              <input
                type="text"
                value={payload.giftSlotText ?? ""}
                onChange={(e) => onUpdate({ giftSlotText: e.target.value })}
                placeholder="https://... or GIFT-CODE-2026"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Recipient Name
            </label>
            <input
              type="text"
              value={payload.recipient}
              onChange={(e) => onUpdate({ recipient: e.target.value })}
              placeholder="Recipient name"
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Headline
            </label>
            <input
              type="text"
              value={payload.greetingHeadline}
              onChange={(e) => onUpdate({ greetingHeadline: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Message
            </label>
            <textarea
              rows={3}
              value={payload.greetingBody}
              onChange={(e) => onUpdate({ greetingBody: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Signature
            </label>
            <textarea
              rows={2}
              value={payload.signature}
              onChange={(e) => onUpdate({ signature: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-neutral-900"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
