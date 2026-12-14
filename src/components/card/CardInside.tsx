"use client";

import { useMemo, useState } from "react";
import type { CardTheme } from "@/themes/types";
import {
  getCardFontStack,
  getCardTypographySizes,
  resolveCardFontSizePt,
  type CardPayload,
} from "@/lib/cardState";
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
  const typo = getCardTypographySizes(
    resolveCardFontSizePt(payload),
    payload.textFieldSizesPt,
  );
  const fontStack = getCardFontStack(payload.fontFamily);
  const customTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : undefined;
  const hasLeftNote = Boolean(payload.leftNote?.trim());
  const leftNoteAlign = payload.leftNoteAlign ?? "left";

  return (
    <div
      data-card-inside="left"
      className="relative h-full w-full overflow-hidden rounded-l-[18px] rounded-r-none select-none paper-grain"
      style={{
        backgroundColor: theme.palette.paperInnerBg,
        containerType: "inline-size",
      }}
    >
      <div
        className="pointer-events-none absolute inset-[14px] rounded-[12px] border"
        style={{ borderColor: "rgba(182, 139, 66, 0.25)" }}
      />

      {/* Nostalgic postcard keepsake mark */}
      {!hasLeftNote && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-5 left-5 z-0 rounded-md border border-dashed border-[#B68B42]/45 px-2 py-1 text-center opacity-35"
        >
          <span className="block font-card-serif text-[8px] tracking-[0.2em] uppercase text-[#7C6552]">
            ✦ Sent With Warmth
          </span>
        </div>
      )}

      {hasLeftNote && (
        <div
          data-card-left-note="true"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          style={{ padding: "12cqw 8.5cqw 7cqw" }}
        >
          <p
            className="whitespace-pre-line break-words text-[#3E3026]/92"
            style={{
              fontFamily: fontStack,
              fontSize: typo.leftNote,
              lineHeight: 1.6,
              textAlign: leftNoteAlign,
              ...(customTextColor ? { color: customTextColor } : {}),
            }}
          >
            {payload.leftNote}
          </p>
        </div>
      )}

      {payload.leftStrokes.length > 0 ? (
        <div className="relative z-10 h-full w-full">
          <InkPlaybackSvg
            strokes={payload.leftStrokes}
            playbackKey={playbackKey}
            instant={reducedMotion || playbackKey === 0}
          />
        </div>
      ) : !hasLeftNote ? (
        <div className="flex h-full items-center justify-center px-8 text-center">
          <p className="font-card-serif text-sm italic text-neutral-400">
            No handwritten note on this panel yet.
          </p>
        </div>
      ) : null}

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
  const typo = getCardTypographySizes(
    resolveCardFontSizePt(payload),
    payload.textFieldSizesPt,
  );
  const fontStack = getCardFontStack(payload.fontFamily);
  const customTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : undefined;

  return (
    <div
      data-card-inside="right"
      className="relative h-full w-full overflow-hidden rounded-r-[18px] rounded-l-none select-none paper-grain"
      style={{
        backgroundColor: theme.palette.paperInnerBg,
        containerType: "inline-size",
      }}
    >
      <div
        className="pointer-events-none absolute inset-[14px] rounded-[12px] border"
        style={{ borderColor: "rgba(182, 139, 66, 0.25)" }}
      />

      <div
        className="relative z-10 flex h-full flex-col items-center justify-between text-center"
        style={{ padding: "6.5cqw 7.5cqw" }}
      >
        {/* Top inside-right asset or minimalist SVG motif */}
        {showInsideAsset && insideAsset ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={insideAsset}
            alt=""
            onError={() => setFailedUrl(insideAsset)}
            draggable={false}
            className="pointer-events-none shrink-0 max-h-[14cqw] w-[76%] max-w-[240px] object-contain"
          />
        ) : (
          <div
            className="pointer-events-none shrink-0 w-[76%] max-w-[240px] [&>svg]:h-auto [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: motifMarkup }}
          />
        )}

        {/* Greeting typography matched 1:1 with Compose */}
        <div
          className="my-auto flex w-full max-w-[82%] min-h-0 flex-1 flex-col items-center justify-center overflow-hidden"
          style={{ fontFamily: fontStack, gap: "2.2cqw" }}
        >
          {payload.recipient.trim() ? (
            <p
              className="tracking-[0.16em] uppercase text-[#7C6552]"
              style={{
                fontSize: typo.recipient,
                ...(customTextColor ? { color: customTextColor, opacity: 0.82 } : {}),
              }}
            >
              Dear {payload.recipient.trim()},
            </p>
          ) : null}

          {payload.greetingHeadline.trim() ? (
            <h2
              className="font-normal tracking-wide"
              style={{
                color: customTextColor ?? theme.palette.inkPrimary,
                fontSize: typo.headline,
              }}
            >
              {payload.greetingHeadline}
            </h2>
          ) : null}

          <p
            className="leading-relaxed text-[#4A3B31]/90 whitespace-pre-line"
            style={{
              fontSize: typo.body,
              ...(customTextColor ? { color: customTextColor } : {}),
            }}
          >
            {payload.greetingBody}
          </p>

          {payload.signature.trim() ? (
            <p
              className="pt-0.5 italic text-[#6B5443] whitespace-pre-line"
              style={{
                fontSize: typo.signature,
                ...(customTextColor ? { color: customTextColor, opacity: 0.9 } : {}),
              }}
            >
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

        <div className="flex shrink-0 items-center gap-2 opacity-60">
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
