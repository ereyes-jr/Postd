"use client";

import { useMemo, useState } from "react";
import type { CardTheme, LightBulbSpec } from "@/themes/types";
import { HANGING_LIGHTS_BULBS } from "@/lib/hangingLightsBulbs";
import { parseAspectRatio } from "@/lib/themes";
import { useSmartBulbLayout } from "@/lib/useSmartBulbs";
import { TwinklingBulbsOverlay } from "./overlays/TwinklingBulbsOverlay";

export { HANGING_LIGHTS_BULBS };

interface SnoopyFrontCoverProps {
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
  inStage?: boolean;
}

/**
 * Dedicated front cover renderer for `hanging-lights-1xpx1288`, keeping the
 * 23-bulb coordinate map wired directly to interactive gold (#FFD43B) and
 * ice-blue (#4FC3F7) bulbs over the uploaded scan / private front asset (or fallback SVG).
 */
export function SnoopyFrontCover({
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
  inStage = false,
}: SnoopyFrontCoverProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const fallbackSvg = useMemo(() => theme.renderCoverBaseSvg(), [theme]);
  const frontAsset = customCoverDataUrl || theme.assets?.front;
  const showImage = Boolean(
    customCoverDataUrl || (frontAsset && failedUrl !== frontAsset)
  );
  const aspect = parseAspectRatio(theme.aspectRatio);
  const templateBulbs = theme.bulbs.length > 0 ? theme.bulbs : HANGING_LIGHTS_BULBS;
  const hasCustom = Boolean(customBulbs && customBulbs.length > 0);
  // Smart layout: detect the light strings drawn on the cover and hang bulbs on them
  const smartBulbs = useSmartBulbLayout(
    !hasCustom && showImage ? frontAsset ?? null : null,
    aspect,
    templateBulbs
  );
  const bulbs = hasCustom && customBulbs ? customBulbs : smartBulbs ?? templateBulbs;
  const layoutMode = hasCustom ? "custom" : smartBulbs ? "smart" : "template";

  const radiusClass = inStage ? "rounded-l-[6px] rounded-r-[18px]" : "rounded-[18px]";
  const shadowClass = inStage
    ? ""
    : "shadow-[0_2px_6px_rgba(0,0,0,0.14),0_16px_32px_-8px_rgba(0,0,0,0.34),0_36px_64px_-16px_rgba(0,0,0,0.42)]";

  return (
    <div
      data-snoopy-front-cover="hanging-lights"
      className={`relative h-full w-full overflow-hidden ${radiusClass} select-none ${shadowClass} paper-grain`}
      style={{
        backgroundColor: theme.palette.paperBg,
        containerType: "inline-size",
      }}
    >
      {/* Local private PNG when present, graceful SVG fallback when absent */}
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
          dangerouslySetInnerHTML={{ __html: fallbackSvg }}
        />
      )}

      {/* 23-bulb interactive map */}
      <TwinklingBulbsOverlay
        bulbs={bulbs}
        litBulbs={litBulbs}
        onToggleBulb={onToggleBulb}
        reducedMotion={reducedMotion}
        layoutMode={layoutMode}
      />

      {recipient?.trim() ? (
        <div
          data-cover-recipient="true"
          className="pointer-events-none absolute inset-x-0 bottom-[6.8%] z-20 flex justify-center"
        >
          <span
            className="font-card-serif font-medium tracking-[0.18em] uppercase"
            style={{
              fontSize: "3.3cqw",
              color: theme.palette.inkPrimary,
              opacity: 0.88,
            }}
          >
            For {recipient.trim()}
          </span>
        </div>
      ) : null}

      {/* Pearlescent tilt specular sheen (visible only when interacting) */}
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

      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 z-30 ${radiusClass} ring-1 ring-inset ring-black/10`}
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.7)" }}
      />
    </div>
  );
}
