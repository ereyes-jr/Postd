"use client";

interface FoilTiltOverlayProps {
  foilPalette?: string[];
  comicBackdrop?: boolean;
  variantLabel?: string;
  sheenX: number;
  sheenY: number;
  sheenActive: boolean;
  reducedMotion: boolean;
}

export function FoilTiltOverlay({
  foilPalette = ["#C83E37", "#D4AF37"],
  comicBackdrop = false,
  variantLabel,
  sheenX,
  sheenY,
  sheenActive,
  reducedMotion,
}: FoilTiltOverlayProps) {
  const primary = foilPalette[0] ?? "#C83E37";
  const secondary = foilPalette[1] ?? "#D4AF37";

  return (
    <div
      data-overlay-preset="foil-tilt"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* Metallic foil frame & subtle comic backdrop border */}
      {comicBackdrop && (
        <div
          className="absolute inset-3.5 rounded-[12px] border-2"
          style={{
            borderColor: secondary,
            boxShadow: `inset 0 0 0 2px ${primary}33`,
            opacity: 0.75,
          }}
        />
      )}

      {/* Tilt-reactive foil sweep */}
      {!reducedMotion && (
        <div
          className="absolute inset-0 transition-opacity duration-250"
          style={{
            opacity: sheenActive ? 0.5 : 0.24,
            background: `linear-gradient(${Math.round(130 + (sheenX - 0.5) * 70)}deg,
              transparent 18%,
              ${secondary}44 ${Math.round(sheenX * 45 + 24)}%,
              rgba(255, 255, 255, 0.52) ${Math.round(sheenY * 40 + 36)}%,
              ${primary}33 68%,
              transparent 86%)`,
            mixBlendMode: "overlay",
          }}
        />
      )}

      {variantLabel && (
        <div className="absolute inset-x-0 top-5 flex justify-center">
          <span className="rounded-full border border-amber-700/25 bg-white/75 px-3 py-0.5 text-[10px] font-medium tracking-wider uppercase text-neutral-700 shadow-xs backdrop-blur-sm">
            {variantLabel}
          </span>
        </div>
      )}
    </div>
  );
}
