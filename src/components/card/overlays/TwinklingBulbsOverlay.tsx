"use client";

import { motion } from "motion/react";
import type { LightBulbSpec } from "@/themes/types";
import { CARD_VIEWBOX_HEIGHT, CARD_VIEWBOX_WIDTH } from "@/lib/cardState";

interface TwinklingBulbsOverlayProps {
  bulbs: LightBulbSpec[];
  litBulbs: Record<string, boolean>;
  onToggleBulb: (bulbId: string, index: number) => void;
  reducedMotion: boolean;
  layoutMode?: "smart" | "template" | "custom";
}

const SNAP_SPRING = { type: "spring" as const, stiffness: 420, damping: 22, mass: 0.7 };

export function TwinklingBulbsOverlay({
  bulbs,
  litBulbs,
  onToggleBulb,
  reducedMotion,
  layoutMode,
}: TwinklingBulbsOverlayProps) {
  if (bulbs.length === 0) return null;

  return (
    <svg
      viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
      className="absolute inset-0 z-20 h-full w-full"
      aria-label={`Interactive holiday string lights (${bulbs.length} bulbs)`}
      data-bulb-layout={layoutMode ?? "template"}
    >
      {bulbs.map((bulb, idx) => {
        const isLit = litBulbs[bulb.id] ?? true;
        return (
          <motion.g
            key={bulb.id}
            initial={false}
            animate={{ x: bulb.cx, y: bulb.cy }}
            transition={reducedMotion ? { duration: 0 } : SNAP_SPRING}
          >
            <g
              data-bulb-interactive="true"
              data-bulb-id={bulb.id}
              role="button"
              tabIndex={0}
              aria-label={`Toggle string light ${idx + 1}`}
              aria-pressed={isLit}
              transform={`rotate(${bulb.angle})`}
              className="cursor-pointer focus:outline-none"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onToggleBulb(bulb.id, idx);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  e.stopPropagation();
                  onToggleBulb(bulb.id, idx);
                }
              }}
            >
              {/* Generous invisible hit target for touch & Apple Pencil */}
              <circle cx={0} cy={7} r={16} fill="transparent" />

              {isLit && (
                <circle
                  cx={0}
                  cy={8}
                  r={14}
                  fill={bulb.glowColor}
                  opacity={0.35}
                  style={{ filter: `drop-shadow(0 0 8px ${bulb.color})` }}
                />
              )}

              <rect x={-3.1} y={-2} width={6.2} height={5.2} rx={1.2} fill="#334155" />

              <ellipse
                cx={0}
                cy={7.6}
                rx={5.2}
                ry={7.6}
                fill={bulb.color}
                opacity={isLit ? 1 : 0.35}
                className={isLit && !reducedMotion ? "bulb-twinkle" : undefined}
                style={{
                  transformBox: "fill-box",
                  transformOrigin: "center",
                  animationDelay: `${((idx % 7) * 0.34).toFixed(2)}s`,
                  filter: isLit
                    ? `drop-shadow(0 0 7px ${bulb.glowColor}) drop-shadow(0 0 13px ${bulb.color})`
                    : "none",
                  transition: "opacity 200ms ease, filter 200ms ease",
                }}
              />

              <ellipse
                cx={-1.5}
                cy={5.6}
                rx={1.5}
                ry={3}
                fill="#FFFFFF"
                opacity={isLit ? 0.72 : 0.25}
              />
            </g>
          </motion.g>
        );
      })}
    </svg>
  );
}
