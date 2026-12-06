"use client";

import { useMemo, useState } from "react";
import type { CardTheme, LightBulbSpec } from "@/themes/types";
import type { PlacedSticker } from "@/lib/cardState";
import { SnoopyFrontCover } from "./SnoopyFrontCover";
import { StickerOverlay } from "./StickerOverlay";
import { AnimationOverlayRouter } from "./overlays/AnimationOverlayRouter";

interface CardFrontProps {
  theme: CardTheme;
  customCoverDataUrl?: string | null;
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

  // Keep private bulb-map themes wired to the dedicated 23-bulb SnoopyFrontCover map
  if (theme.isPrivate && theme.interactiveProps?.hasBulbMap) {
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

  const radiusClass = inStage ? "rounded-l-[6px] rounded-r-[18px]" : "rounded-[18px]";
  const shadowClass = inStage
    ? ""
    : "shadow-[0_2px_6px_rgba(0,0,0,0.14),0_16px_32px_-8px_rgba(0,0,0,0.34),0_36px_64px_-16px_rgba(0,0,0,0.42)]";

  return (
    <div
      className={`relative h-full w-full overflow-hidden ${radiusClass} select-none ${shadowClass} paper-grain`}
      style={{ backgroundColor: theme.palette.paperBg }}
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
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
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
      />

      {/* Subtle recipient nameplate at bottom edge if set */}
      {recipient?.trim() && theme.animationPreset !== "pocket-reveal" ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-[26px] z-20 flex justify-center">
          <span className="font-card-serif text-[11px] tracking-[0.18em] uppercase text-[#7C6552]/80">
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
