"use client";

import { useMemo } from "react";
import type { PlacedSticker } from "@/lib/cardState";
import type { CardTheme } from "@/themes/types";
import { StickerOverlay } from "./StickerOverlay";

interface CardBackProps {
  theme: CardTheme;
  stickers?: PlacedSticker[];
  inStage?: boolean;
}

export function CardBack({ theme, stickers, inStage = false }: CardBackProps) {
  const backSvgMarkup = useMemo(() => theme.renderBackCoverSvg(), [theme]);
  const radiusClass = inStage ? "rounded-l-[18px] rounded-r-[6px]" : "rounded-[18px]";
  const shadowClass = inStage
    ? ""
    : "shadow-[0_2px_6px_rgba(0,0,0,0.14),0_16px_32px_-8px_rgba(0,0,0,0.34),0_36px_64px_-16px_rgba(0,0,0,0.42)]";

  return (
    <div
      data-card-back="true"
      className={`relative h-full w-full overflow-hidden ${radiusClass} select-none ${shadowClass} paper-grain`}
      style={{ backgroundColor: theme.palette.paperBg }}
    >
      <div
        className="pointer-events-none absolute inset-0 h-full w-full [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: backSvgMarkup }}
      />
      <StickerOverlay stickers={stickers} surface="back" />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${radiusClass} ring-1 ring-inset ring-black/10`}
        style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.65)" }}
      />
    </div>
  );
}
