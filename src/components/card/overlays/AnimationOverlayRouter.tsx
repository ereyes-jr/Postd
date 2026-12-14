"use client";

import type { CardTheme, LightBulbSpec } from "@/themes/types";
import { TwinklingBulbsOverlay } from "./TwinklingBulbsOverlay";
import { IridescentShimmerOverlay } from "./IridescentShimmerOverlay";
import { SnowParallaxOverlay } from "./SnowParallaxOverlay";
import { FoilTiltOverlay } from "./FoilTiltOverlay";
import { LayeredDepthOverlay } from "./LayeredDepthOverlay";
import { TileStaggerOverlay } from "./TileStaggerOverlay";
import { PocketRevealOverlay } from "./PocketRevealOverlay";

interface AnimationOverlayRouterProps {
  theme: CardTheme;
  bulbsOverride?: LightBulbSpec[] | null;
  litBulbs: Record<string, boolean>;
  onToggleBulb: (bulbId: string, index: number) => void;
  sheenX: number;
  sheenY: number;
  sheenActive: boolean;
  reducedMotion: boolean;
  variantId?: string;
  skipThemeBulbs?: boolean;
}

export function AnimationOverlayRouter({
  theme,
  bulbsOverride,
  litBulbs,
  onToggleBulb,
  sheenX,
  sheenY,
  sheenActive,
  reducedMotion,
  variantId,
  skipThemeBulbs = false,
}: AnimationOverlayRouterProps) {
  const props = theme.interactiveProps ?? {};
  const activeBulbs =
    bulbsOverride && bulbsOverride.length > 0 ? bulbsOverride : theme.bulbs;

  switch (theme.animationPreset) {
    case "twinkling-bulbs":
      if (skipThemeBulbs) return null;
      return (
        <TwinklingBulbsOverlay
          bulbs={activeBulbs}
          litBulbs={litBulbs}
          onToggleBulb={onToggleBulb}
          reducedMotion={reducedMotion}
        />
      );
    case "iridescent-shimmer":
      return (
        <IridescentShimmerOverlay
          density={props.glitterDensity}
          sheenX={sheenX}
          sheenY={sheenY}
          sheenActive={sheenActive}
          reducedMotion={reducedMotion}
        />
      );
    case "snow-parallax":
      return (
        <SnowParallaxOverlay
          snowColor={props.snowColor}
          warmVignette={props.warmVignette}
          parallaxTilt={props.parallaxTilt ?? true}
          sheenX={sheenX}
          sheenY={sheenY}
          reducedMotion={reducedMotion}
        />
      );
    case "foil-tilt": {
      const variantLabel = theme.variants?.find((v) => v.id === variantId)?.label;
      return (
        <FoilTiltOverlay
          foilPalette={props.foilPalette}
          comicBackdrop={props.comicBackdrop}
          variantLabel={variantLabel}
          sheenX={sheenX}
          sheenY={sheenY}
          sheenActive={sheenActive}
          reducedMotion={reducedMotion}
        />
      );
    }
    case "layered-depth":
      return (
        <LayeredDepthOverlay
          tiltDepthPx={props.tiltDepthPx}
          sheenX={sheenX}
          sheenY={sheenY}
          reducedMotion={reducedMotion}
        />
      );
    case "tile-stagger":
      return (
        <TileStaggerOverlay
          gridCols={props.gridCols}
          gridRows={props.gridRows}
          hoverSpringPop={props.hoverSpringPop}
          reducedMotion={reducedMotion}
        />
      );
    case "pocket-reveal":
      return (
        <PocketRevealOverlay mode="cover" reducedMotion={reducedMotion} />
      );
    default:
      return null;
  }
}
