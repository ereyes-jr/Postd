"use client";

import { useId, useMemo } from "react";
import { motion } from "motion/react";
import { CARD_VIEWBOX_HEIGHT, CARD_VIEWBOX_WIDTH, type InkStroke } from "@/lib/cardState";
import {
  estimateStrokeLength,
  getStrokeOpacity,
  strokeToCenterlinePath,
  strokeToSvgPath,
} from "@/lib/ink";

interface InkPlaybackSvgProps {
  strokes: InkStroke[];
  playbackKey: number;
  instant?: boolean;
  startDelaySec?: number;
  className?: string;
}

interface PreparedStroke {
  key: string;
  clipId: string;
  color: string;
  opacity: number;
  clipStrokeWidth: number;
  fillPath: string;
  centerPath: string;
  duration: number;
  delay: number;
}

export function InkPlaybackSvg({
  strokes,
  playbackKey,
  instant = false,
  startDelaySec = 0.12,
  className = "",
}: InkPlaybackSvgProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  const prepared = useMemo(() => {
    const items: PreparedStroke[] = [];
    let cursor = startDelaySec;
    for (let idx = 0; idx < strokes.length; idx++) {
      const stroke = strokes[idx];
      const fillPath = strokeToSvgPath(stroke);
      const centerPath = strokeToCenterlinePath(stroke);
      const len = estimateStrokeLength(stroke);
      const duration = Math.min(1.15, Math.max(0.18, len / 220));
      const delay = cursor;
      cursor += duration * 0.82 + 0.05;

      items.push({
        key: `${stroke.id}-${idx}`,
        clipId: `ink-clip-${uid}-${idx}`,
        color: stroke.color,
        opacity: getStrokeOpacity(stroke.tool),
        clipStrokeWidth: Math.max(18, stroke.size * 2.8),
        fillPath,
        centerPath,
        duration,
        delay,
      });
    }
    return items;
  }, [strokes, startDelaySec, uid]);

  const panelClipId = `ink-panel-clip-${uid}`;

  return (
    <svg
      key={`${playbackKey}-${instant ? "inst" : "anim"}`}
      viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
      className={`h-full w-full overflow-hidden ${className}`}
      aria-label="Handwritten note"
    >
      <defs>
        <clipPath id={panelClipId}>
          <rect x={0} y={0} width={CARD_VIEWBOX_WIDTH} height={CARD_VIEWBOX_HEIGHT} />
        </clipPath>
        {!instant &&
          prepared.map((item) => (
            <clipPath key={item.clipId} id={item.clipId}>
              <motion.path
                d={item.centerPath}
                fill="none"
                stroke="#000"
                strokeWidth={item.clipStrokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{
                  duration: item.duration,
                  delay: item.delay,
                  ease: "easeInOut",
                }}
              />
            </clipPath>
          ))}
      </defs>

      <g clipPath={`url(#${panelClipId})`}>
        {prepared.map((item) => (
          <path
            key={item.key}
            d={item.fillPath}
            fill={item.color}
            fillOpacity={item.opacity}
            clipPath={instant ? undefined : `url(#${item.clipId})`}
          />
        ))}
      </g>
    </svg>
  );
}
