"use client";

import { useMemo, useState } from "react";
import type { CardTheme } from "@/themes/types";
import { getCardFontStack, type CardPayload } from "@/lib/cardState";
import { InkPlaybackSvg } from "./InkPlaybackSvg";
import { StickerOverlay } from "./StickerOverlay";
import { PocketRevealOverlay } from "./overlays/PocketRevealOverlay";

interface CardInsideLeftProps {
  theme: CardTheme;
  payload: CardPayload;
  playbackKey: number;
  hasPlayed?: boolean;
  reducedMotion: boolean;
  foldCreaseOpacity?: number;
}

export function CardInsideLeft({
  theme,
  payload,
  playbackKey,
  reducedMotion,
  foldCreaseOpacity = 0,
}: CardInsideLeftProps) {
  return (
    <div
      data-card-inside="left"
      className="relative h-full w-full overflow-hidden rounded-l-[18px] rounded-r-none select-none paper-grain"
      style={{ backgroundColor: theme.palette.paperInnerBg }}
    >
      <div
        className="pointer-events-none absolute inset-[14px] rounded-[12px] border"
        style={{ borderColor: "rgba(182, 139, 66, 0.25)" }}
      />

      {/* Nostalgic postcard keepsake mark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-5 left-5 z-0 rounded-md border border-dashed border-[#B68B42]/45 px-2 py-1 text-center opacity-35"
      >
        <span className="block font-card-serif text-[8px] tracking-[0.2em] uppercase text-[#7C6552]">
          ✦ Sent With Warmth
        </span>
      </div>

      {payload.leftStrokes.length > 0 ? (
        <div className="relative z-10 h-full w-full">
          <InkPlaybackSvg
            strokes={payload.leftStrokes}
            playbackKey={playbackKey}
            instant={reducedMotion || playbackKey === 0}
          />
        </div>
      ) : (
        <div className="flex h-full items-center justify-center px-8 text-center">
          <p className="font-card-serif text-sm italic text-neutral-400">
            No handwritten note on this panel yet.
          </p>
        </div>
      )}

      <StickerOverlay stickers={payload.stickers} surface="left" />

      {foldCreaseOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-7"
          style={{
            background: `linear-gradient(to left, rgba(82, 60, 38, ${(
              0.11 * foldCreaseOpacity
            ).toFixed(3)}), transparent)`,
          }}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-l-[18px] border-y border-l border-black/10"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.75)" }}
      />
    </div>
  );
}

interface CardInsideRightProps {
  theme: CardTheme;
  payload: CardPayload;
  playbackKey: number;
  hasPlayed?: boolean;
  reducedMotion: boolean;
  foldCreaseOpacity?: number;
}

export function CardInsideRight({
  theme,
  payload,
  playbackKey,
  reducedMotion,
  foldCreaseOpacity = 0,
}: CardInsideRightProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const motifMarkup = useMemo(() => theme.renderInsideRightMotifSvg(), [theme]);
  const rightDelay = payload.leftStrokes.length > 0 ? 0.55 : 0.15;
  const insideAsset = theme.assets?.insideRight;
  const showInsideAsset = Boolean(insideAsset && failedUrl !== insideAsset);
  const hasGiftSlot =
    theme.animationPreset === "pocket-reveal" ||
    Boolean(theme.interactiveProps?.hasDigitalGiftSlot);

  return (
    <div
      data-card-inside="right"
      className="relative h-full w-full overflow-hidden rounded-r-[18px] rounded-l-none select-none paper-grain"
      style={{ backgroundColor: theme.palette.paperInnerBg }}
    >
      <div
        className="pointer-events-none absolute inset-[14px] rounded-[12px] border"
        style={{ borderColor: "rgba(182, 139, 66, 0.25)" }}
      />

      <div className="relative z-10 flex h-full flex-col items-center justify-between px-7 py-7 text-center sm:px-9 sm:py-9">
        {/* Top inside-right asset or minimalist SVG motif */}
        {showInsideAsset && insideAsset ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={insideAsset}
            alt=""
            onError={() => setFailedUrl(insideAsset)}
            draggable={false}
            className="pointer-events-none max-h-[76px] w-[78%] max-w-[260px] object-contain"
          />
        ) : (
          <div
            className="pointer-events-none w-[78%] max-w-[260px] [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: motifMarkup }}
          />
        )}

        {/* Greeting typography */}
        <div
          className="my-auto flex max-w-[300px] flex-col items-center gap-3"
          style={{ fontFamily: getCardFontStack(payload.fontFamily) }}
        >
          {payload.recipient.trim() ? (
            <p className="text-xs tracking-[0.16em] uppercase text-[#7C6552]">
              Dear {payload.recipient.trim()},
            </p>
          ) : null}

          <h2
            className="text-xl font-normal tracking-wide sm:text-2xl"
            style={{ color: theme.palette.inkPrimary }}
          >
            {payload.greetingHeadline || theme.defaultGreeting.headline}
          </h2>

          <p className="text-sm leading-relaxed text-[#4A3B31]/90 whitespace-pre-line">
            {payload.greetingBody}
          </p>

          {payload.signature.trim() ? (
            <p className="pt-1 text-sm italic text-[#6B5443] whitespace-pre-line">
              {payload.signature}
            </p>
          ) : null}

          {hasGiftSlot && (
            <PocketRevealOverlay
              mode="inside"
              giftSlotText={payload.giftSlotText}
              reducedMotion={reducedMotion}
            />
          )}
        </div>

        <div className="flex items-center gap-2 opacity-60">
          <span className="h-[1px] w-8 bg-[#C29B52]" />
          <span className="text-[10px] text-[#B68B42]">✦</span>
          <span className="h-[1px] w-8 bg-[#C29B52]" />
        </div>
      </div>

      {payload.rightStrokes.length > 0 ? (
        <div className="pointer-events-none absolute inset-0 z-20">
          <InkPlaybackSvg
            strokes={payload.rightStrokes}
            playbackKey={playbackKey}
            instant={reducedMotion || playbackKey === 0}
            startDelaySec={rightDelay}
          />
        </div>
      ) : null}

      <StickerOverlay stickers={payload.stickers} surface="right" />

      {foldCreaseOpacity > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-7"
          style={{
            background: `linear-gradient(to right, rgba(82, 60, 38, ${(
              0.11 * foldCreaseOpacity
            ).toFixed(3)}), transparent)`,
          }}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-r-[18px] border-y border-r border-black/10"
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.75)" }}
      />
    </div>
  );
}
