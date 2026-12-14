"use client";

import { Check, Gift, Music, Sparkles, VolumeX } from "lucide-react";
import type { CardPayload } from "@/lib/cardState";
import { saveThemeCustomAudio } from "@/lib/customOverrides";
import { stopMusic } from "@/lib/music";

interface ComposeExtrasStepProps {
  payload: CardPayload;
  themeId: string;
  themeName: string;
  hasCustomCover: boolean;
  activeMusicSummary: { label: string; kind: string; active: boolean };
  onOpenMusic: () => void;
  onOpenGift: () => void;
  onGoToStep: (step: "envelope" | "cover" | "spread" | "extras") => void;
  updatePayload: (updater: (prev: CardPayload) => CardPayload) => void;
  showToast: (msg: string) => void;
}

export function ComposeExtrasStep({
  payload,
  themeId,
  themeName,
  hasCustomCover,
  activeMusicSummary,
  onOpenMusic,
  onOpenGift,
  onGoToStep,
  updatePayload,
  showToast,
}: ComposeExtrasStepProps) {
  return (
    <div
      data-compose-extras="true"
      className="my-auto flex w-full max-w-2xl flex-col items-center gap-4 px-2 py-3"
    >
      <div className="text-center text-white">
        <p className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          <span>Step 4 of 4 · Optional Extras</span>
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
          Add finishing touches (or skip)
        </h1>
        <p className="mt-1 text-xs text-white/75 sm:text-[13px]">
          Pair your card with a soundtrack or tuck in a digital gift card, then preview &amp; send.
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
        {/* Card A: Background Music (Optional) */}
        <section
          aria-label="Soundtrack options"
          className="flex flex-col justify-between gap-4 rounded-3xl border border-white/25 bg-white/90 p-5 text-left shadow-xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/90"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FA2D48]/12 text-[#FA2D48]">
                <Music className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                  activeMusicSummary.active
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-black/6 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                }`}
              >
                {activeMusicSummary.kind}
              </span>
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
                Soundtrack
              </h2>
              <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                {activeMusicSummary.label}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                Choose a theme-matched song, search YouTube with Smart BGM, upload an MP3, or leave silent.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-extras-pick-music="true"
              onClick={onOpenMusic}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              <Music className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{activeMusicSummary.active ? "Change Music" : "Pick Music"}</span>
            </button>
            <button
              type="button"
              data-extras-skip-music="true"
              aria-pressed={!activeMusicSummary.active}
              onClick={() => {
                stopMusic();
                saveThemeCustomAudio(themeId, null);
                updatePayload((prev) => ({
                  ...prev,
                  musicTrackId: "none",
                  customYoutube: undefined,
                }));
                showToast("Card set to silent (no music)");
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                !activeMusicSummary.active
                  ? "bg-amber-500/18 text-amber-800 ring-1 ring-amber-500/40 dark:text-amber-300"
                  : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200"
              }`}
            >
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{!activeMusicSummary.active ? "Skipped" : "No Music"}</span>
            </button>
          </div>
        </section>

        {/* Card B: Digital Gift Card (Optional) */}
        <section
          aria-label="Digital gift card insert"
          className="flex flex-col justify-between gap-4 rounded-3xl border border-white/25 bg-white/90 p-5 text-left shadow-xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/90"
        >
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Gift className="h-5 w-5" aria-hidden="true" />
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                  payload.giftCard
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-black/6 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                }`}
              >
                {payload.giftCard ? "Included" : "Optional"}
              </span>
            </div>
            <div>
              <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
                Digital Gift Card
              </h2>
              <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                {payload.giftCard
                  ? `${payload.giftCard.brand.trim() || "Gift Card"}${
                      payload.giftCard.amount.trim()
                        ? ` · ${payload.giftCard.amount.trim()}`
                        : ""
                    }`
                  : "None tucked in yet"}
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                Slides out inside the card as a surprise pocket when your recipient opens it.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-extras-gift-card="true"
              onClick={onOpenGift}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{payload.giftCard ? "Edit Gift Card" : "Add Gift Card"}</span>
            </button>
            {payload.giftCard && (
              <button
                type="button"
                onClick={() => {
                  updatePayload((prev) => ({ ...prev, giftCard: undefined }));
                  showToast("Removed gift card insert");
                }}
                className="inline-flex items-center justify-center rounded-full bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
              >
                Remove
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Quick Checklist Jump Bar */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/75 px-3.5 py-2 text-[11.5px] shadow-sm backdrop-blur-xl dark:border-white/12 dark:bg-neutral-900/75">
        <button
          type="button"
          onClick={() => onGoToStep("envelope")}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
        >
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>
            1. Envelope:{" "}
            <strong>
              {payload.recipient.trim()
                ? `For ${payload.recipient.trim()}`
                : "Someone Special"}
            </strong>
          </span>
        </button>
        <button
          type="button"
          onClick={() => onGoToStep("cover")}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
        >
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>
            2. Cover:{" "}
            <strong>{hasCustomCover ? "Custom Photo" : themeName}</strong>
          </span>
        </button>
        <button
          type="button"
          onClick={() => onGoToStep("spread")}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
        >
          <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
          <span>
            3. Inside:{" "}
            <strong>
              {payload.leftStrokes.length + payload.rightStrokes.length > 0
                ? `${payload.leftStrokes.length + payload.rightStrokes.length} ink strokes`
                : payload.leftNote?.trim()
                  ? "Custom note"
                  : "Card text ready"}
            </strong>
          </span>
        </button>
      </div>
    </div>
  );
}
