"use client";

import { useMemo } from "react";
import { CARD_VIEWBOX_HEIGHT, CARD_VIEWBOX_WIDTH } from "@/lib/cardState";

interface SnowParallaxOverlayProps {
  snowColor?: string;
  warmVignette?: boolean;
  parallaxTilt?: boolean;
  sheenX: number;
  sheenY: number;
  reducedMotion: boolean;
}

export function SnowParallaxOverlay({
  snowColor = "#FFFFFF",
  warmVignette = false,
  parallaxTilt = true,
  sheenX,
  sheenY,
  reducedMotion,
}: SnowParallaxOverlayProps) {
  const { farFlakes, nearFlakes } = useMemo(() => {
    const far = Array.from({ length: 22 }, (_, i) => ({
      id: `far-${i}`,
      cx: ((i * 83.1 + 18) % (CARD_VIEWBOX_WIDTH - 24)) + 12,
      cy: ((i * 119.3 + 22) % (CARD_VIEWBOX_HEIGHT - 24)) + 12,
      r: 1.4 + (i % 2) * 0.7,
    }));
    const near = Array.from({ length: 14 }, (_, i) => ({
      id: `near-${i}`,
      cx: ((i * 131.7 + 41) % (CARD_VIEWBOX_WIDTH - 36)) + 18,
      cy: ((i * 149.2 + 34) % (CARD_VIEWBOX_HEIGHT - 36)) + 18,
      r: 2.5 + (i % 3) * 0.9,
    }));
    return { farFlakes: far, nearFlakes: near };
  }, []);

  const dx = parallaxTilt && !reducedMotion ? (sheenX - 0.5) * 18 : 0;
  const dy = parallaxTilt && !reducedMotion ? (sheenY - 0.5) * 14 : 0;

  return (
    <div
      data-overlay-preset="snow-parallax"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {warmVignette && (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, rgba(254, 243, 199, 0.08) 45%, rgba(74, 53, 37, 0.22) 100%)",
          }}
        />
      )}

      <svg
        viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
        className="h-full w-full"
      >
        <g
          style={{
            transform: `translate(${(dx * 0.45).toFixed(1)}px, ${(dy * 0.45).toFixed(1)}px)`,
            transition: "transform 180ms ease-out",
          }}
        >
          {farFlakes.map((f) => (
            <circle
              key={f.id}
              cx={f.cx}
              cy={f.cy}
              r={f.r}
              fill={snowColor}
              opacity={0.48}
            />
          ))}
        </g>
        <g
          style={{
            transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`,
            transition: "transform 180ms ease-out",
          }}
        >
          {nearFlakes.map((f) => (
            <circle
              key={f.id}
              cx={f.cx}
              cy={f.cy}
              r={f.r}
              fill={snowColor}
              opacity={0.82}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
