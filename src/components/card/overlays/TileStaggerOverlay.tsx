"use client";

import { useState } from "react";
import { motion } from "motion/react";

interface TileStaggerOverlayProps {
  gridCols?: number;
  gridRows?: number;
  hoverSpringPop?: boolean;
  reducedMotion: boolean;
}

export function TileStaggerOverlay({
  gridCols = 3,
  gridRows = 3,
  hoverSpringPop = true,
  reducedMotion,
}: TileStaggerOverlayProps) {
  const [poppedIndex, setPoppedIndex] = useState<number | null>(null);
  const total = gridCols * gridRows;

  return (
    <div
      data-overlay-preset="tile-stagger"
      className="pointer-events-none absolute inset-6 z-20 grid gap-2.5"
      style={{
        gridTemplateColumns: `repeat(${gridCols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${gridRows}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: total }, (_, idx) => {
        const isPopped = poppedIndex === idx;
        return (
          <motion.div
            key={idx}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.88 }}
            animate={{
              opacity: 1,
              scale: isPopped ? 1.07 : 1,
            }}
            transition={{
              delay: reducedMotion ? 0 : idx * 0.045,
              type: "spring",
              stiffness: 260,
              damping: 20,
            }}
            whileHover={hoverSpringPop && !reducedMotion ? { scale: 1.05 } : undefined}
            onPointerEnter={() => hoverSpringPop && setPoppedIndex(idx)}
            onPointerLeave={() => setPoppedIndex((curr) => (curr === idx ? null : curr))}
            className="pointer-events-auto rounded-xl border border-amber-800/18 bg-white/12 shadow-[0_2px_10px_rgba(120,85,40,0.08)] backdrop-blur-[0.5px] transition-colors hover:border-amber-600/45 hover:bg-amber-100/15"
          />
        );
      })}
    </div>
  );
}
