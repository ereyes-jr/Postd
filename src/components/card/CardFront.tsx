"use client";

import { useMemo, useState } from "react";
import type { CardTheme, LightBulbSpec } from "@/themes/types";
import {
  buildCoverImageFilterCss,
  buildCoverImageTransformCss,
  getCardFontStack,
  getCoverTextGlassCss,
  isLightHexColor,
  type CardFontId,
  type CoverImageAdjustments,
  type CoverTextOverlay,
  type PlacedSticker,
} from "@/lib/cardState";
import { SnoopyFrontCover } from "./SnoopyFrontCover";
import { StickerOverlay } from "./StickerOverlay";
import { AnimationOverlayRouter } from "./overlays/AnimationOverlayRouter";

interface CardFrontProps {
  theme: CardTheme;
  customCoverDataUrl?: string | null;
  coverAdjustments?: CoverImageAdjustments;
  coverText?: CoverTextOverlay;
  fontFamily?: CardFontId;
  customBulbs?: LightBulbSpec[] | null;
  litBulbs: Record<string, boolean>;
  onToggleBulb: (bulbId: string, index: number) => void;
  sheenX: number;
  sheenY: number;
  sheenActive: boolean;
  reducedMotion: boolean;
  recipient?: string;
  variantId?: string;
  stickers?: PlacedSticker[];
  inStage?: boolean;
}

export function CardFront({
  theme,
  customCoverDataUrl,
  coverAdjustments,
  coverText,
  fontFamily,
  customBulbs,
  litBulbs,
  onToggleBulb,
  sheenX,
  sheenY,
  sheenActive,
  reducedMotion,
  recipient,
  variantId,
  stickers,
  inStage = false,
}: CardFrontProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const baseSvgMarkup = useMemo(() => theme.renderCoverBaseSvg(), [theme]);
  const hasManualBulbs = Boolean(customBulbs && customBulbs.length > 0);
  const skipThemeBulbs = Boolean(customCoverDataUrl && !hasManualBulbs);

  // Keep private bulb-map themes wired to the dedicated 23-bulb SnoopyFrontCover map unless user uploaded custom cover art
  if (theme.isPrivate && theme.interactiveProps?.hasBulbMap && !skipThemeBulbs) {
    return (
      <div className="relative h-full w-full">
        <SnoopyFrontCover
          theme={theme}
          customCoverDataUrl={customCoverDataUrl}
          customBulbs={customBulbs}
          litBulbs={litBulbs}
          onToggleBulb={onToggleBulb}
          sheenX={sheenX}
          sheenY={sheenY}
          sheenActive={sheenActive}
          reducedMotion={reducedMotion}
          recipient={recipient}
          inStage={inStage}
        />
        <StickerOverlay stickers={stickers} surface="front" />
      </div>
    );
  }

  const frontAsset = customCoverDataUrl || theme.assets?.front;
  const showImage = Boolean(
    customCoverDataUrl || (frontAsset && failedUrl !== frontAsset)
  );
  const coverFilter = customCoverDataUrl
    ? buildCoverImageFilterCss(coverAdjustments)
    : undefined;
  const coverTransform = customCoverDataUrl
    ? buildCoverImageTransformCss(coverAdjustments)
    : undefined;
  const coverFontStack = getCardFontStack(fontFamily);

  const radiusClass = inStage ? "rounded-l-[6px] rounded-r-[18px]" : "rounded-[18px]";
  const shadowClass = inStage
    ? ""
    : "shadow-[0_2px_6px_rgba(0,0,0,0.14),0_16px_32px_-8px_rgba(0,0,0,0.34),0_36px_64px_-16px_rgba(0,0,0,0.42)]";

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${radiusClass} select-none ${shadowClass} paper-grain`}
      style={{
        backgroundColor: theme.palette.paperBg,
        containerType: "inline-size",
      }}
    >
      {/* Private local asset if present, otherwise layered public/fallback SVG */}
      {showImage && frontAsset ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={frontAsset}
          alt={theme.name}
          onError={() => {
            if (!customCoverDataUrl && frontAsset) setFailedUrl(frontAsset);
          }}
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-[filter,transform] duration-150"
          style={{
            ...(coverFilter ? { filter: coverFilter } : {}),
            ...(coverTransform ? { transform: coverTransform } : {}),
          }}
        />
      ) : (
        <div
          className="pointer-events-none absolute inset-0 h-full w-full [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: baseSvgMarkup }}
        />
      )}

      {/* Modular preset animation overlay */}
      <AnimationOverlayRouter
        theme={theme}
        bulbsOverride={customBulbs}
        litBulbs={litBulbs}
        onToggleBulb={onToggleBulb}
        sheenX={sheenX}
        sheenY={sheenY}
        sheenActive={sheenActive}
        reducedMotion={reducedMotion}
        variantId={variantId}
        skipThemeBulbs={skipThemeBulbs}
      />

      {/* Custom Cover Text Overlay */}
      {coverText?.text?.trim() ? (
        <div
          data-cover-text-overlay="true"
          className="pointer-events-none absolute inset-x-[6%] z-20 flex -translate-y-1/2 justify-center text-center"
          style={{ top: `${Math.max(12, Math.min(90, coverText.yPct ?? 78))}%` }}
        >
          {(() => {
            const isGlass = (coverText.backdrop ?? "shadow") === "glass";
            const glassCss = isGlass ? getCoverTextGlassCss(coverText.color) : null;
            return (
              <span
                className={`max-w-full whitespace-pre-line break-words leading-tight ${
                  isGlass ? "rounded-2xl px-3.5 py-1.5" : ""
                }`}
                style={{
                  fontFamily: coverFontStack,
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
                    : coverText.backdrop === "shadow" || !coverText.backdrop
                      ? { textShadow: "0 2px 10px rgba(0, 0, 0, 0.55)" }
                      : {}),
                }}
              >
                {coverText.text}
              </span>
            );
          })()}
        </div>
      ) : null}

      {/* Subtle recipient nameplate at bottom edge if set */}
      {recipient?.trim() && theme.animationPreset !== "pocket-reveal" ? (
        <div
          data-cover-recipient="true"
          className="pointer-events-none absolute inset-x-0 bottom-[6.8%] z-20 flex justify-center"
        >
          <span
            className={`font-card-serif font-medium tracking-[0.18em] uppercase ${
              customCoverDataUrl
                ? "rounded-full bg-black/42 px-3 py-0.5 text-white/95 backdrop-blur-xs shadow-sm"
                : !isLightHexColor(theme.palette.paperBg)
                  ? "text-white/92"
                  : ""
            }`}
            style={{
              fontSize: "3.3cqw",
              ...(!customCoverDataUrl
                ? isLightHexColor(theme.palette.paperBg)
                  ? { color: theme.palette.inkPrimary, opacity: 0.88 }
                  : { textShadow: "0 1px 4px rgba(0, 0, 0, 0.45)" }
                : {}),
            }}
          >
            For {recipient.trim()}
          </span>
        </div>
      ) : null}

      <StickerOverlay stickers={stickers} surface="front" />

      {/* Specular Tilt Sheen (visible only when interacting) */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-300"
          style={{
            opacity: sheenActive ? 0.28 : 0,
            background: `radial-gradient(circle at ${sheenX * 100}% ${
              sheenY * 100
            }%, rgba(255,255,255,0.6) 0%, rgba(255,250,238,0.12) 28%, rgba(255,255,255,0) 60%)`,
            mixBlendMode: "soft-light",
          }}
        />
      )}

      {/* Crisp top-edge cardstock catchlight & subtle tactile rim */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 ${radiusClass} ring-1 ring-inset ring-black/10`}
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7)" }}
      />
    </div>
  );
}
