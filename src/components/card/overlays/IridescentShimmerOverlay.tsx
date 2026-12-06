"use client";

import { useMemo } from "react";
import { CARD_VIEWBOX_HEIGHT, CARD_VIEWBOX_WIDTH } from "@/lib/cardState";

interface IridescentShimmerOverlayProps {
  density?: "subtle" | "medium" | "high";
  sheenX: number;
  sheenY: number;
  sheenActive: boolean;
  reducedMotion: boolean;
}

export function IridescentShimmerOverlay({
  density = "medium",
  sheenX,
  sheenY,
  sheenActive,
  reducedMotion,
}: IridescentShimmerOverlayProps) {
  const specks = useMemo(() => {
    const count = density === "high" ? 54 : density === "subtle" ? 18 : 36;
    return Array.from({ length: count }, (_, i) => {
      const cx = ((i * 137.508 + 29) % (CARD_VIEWBOX_WIDTH - 48)) + 24;
      const cy = ((i * 91.73 + 42) % (CARD_VIEWBOX_HEIGHT - 64)) + 32;
      const r = 1.4 + (i % 3) * 0.85;
      const delay = ((i % 9) * 0.35).toFixed(2);
      const hue = i % 3 === 0 ? "#FDE68A" : i % 3 === 1 ? "#BAE6FD" : "#FBCFE8";
      return { id: i, cx, cy, r, delay, hue };
    });
  }, [density]);

  return (
    <div
      data-overlay-preset="iridescent-shimmer"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* Pearlescent iridescent foil gradient reacting to pointer tilt */}
      {!reducedMotion && (
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: sheenActive ? 0.48 : 0.2,
            background: `linear-gradient(${Math.round(115 + (sheenX - 0.5) * 60)}deg,
              rgba(255, 255, 255, 0) 15%,
              rgba(253, 230, 138, 0.32) ${Math.round(sheenX * 50 + 20)}%,
              rgba(186, 230, 253, 0.35) ${Math.round(sheenY * 50 + 35)}%,
              rgba(249, 168, 212, 0.28) 72%,
              rgba(255, 255, 255, 0) 90%)`,
            mixBlendMode: "screen",
          }}
        />
      )}

      {/* Glitter specks */}
      <svg
        viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
        className="h-full w-full"
      >
        {specks.map((s) => (
          <g
            key={s.id}
            className={reducedMotion ? undefined : "bulb-twinkle"}
            style={{
              transformOrigin: `${s.cx}px ${s.cy}px`,
              animationDelay: `${s.delay}s`,
            }}
          >
            <circle cx={s.cx} cy={s.cy} r={s.r} fill={s.hue} opacity={0.78} />
            <path
              d={`M ${s.cx} ${s.cy - s.r * 2.2} L ${s.cx} ${s.cy + s.r * 2.2} M ${
                s.cx - s.r * 2.2
              } ${s.cy} L ${s.cx + s.r * 2.2} ${s.cy}`}
              stroke="#FFFFFF"
              strokeWidth="0.7"
              opacity="0.7"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
