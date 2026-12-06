"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, ExternalLink, Gift } from "lucide-react";

interface PocketRevealOverlayProps {
  mode: "cover" | "inside";
  giftSlotText?: string;
  reducedMotion: boolean;
}

export function PocketRevealOverlay({
  mode,
  giftSlotText,
  reducedMotion,
}: PocketRevealOverlayProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  if (mode === "cover") {
    return (
      <div
        data-overlay-preset="pocket-reveal"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-700/25 bg-white/80 px-3 py-1 text-[10px] font-semibold tracking-wider uppercase text-amber-900 shadow-sm backdrop-blur-sm">
          <Gift className="h-3 w-3 text-rose-600" />
          <span>Gift Pocket Inside</span>
        </span>
      </div>
    );
  }

  const trimmed = giftSlotText?.trim() || "GIFT-CODE-2026";
  const isUrl = /^https?:\/\//i.test(trimmed);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  };

  return (
    <div
      data-overlay-preset="pocket-reveal"
      className="relative z-30 mt-3 w-full max-w-[248px]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="relative overflow-hidden rounded-2xl border border-amber-800/25 bg-[#F2EAD9] p-3 shadow-inner">
        <motion.div
          animate={{ y: revealed ? -8 : 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 220, damping: 22 }
          }
          className="rounded-xl border border-amber-700/25 bg-white/95 px-3 py-2.5 text-center shadow-sm"
        >
          <div className="mb-1 flex items-center justify-center gap-1 text-[10px] font-semibold tracking-wider uppercase text-rose-700">
            <Gift className="h-3 w-3" />
            <span>Digital Gift Pocket</span>
          </div>

          {revealed ? (
            <div className="space-y-2">
              <p className="break-all rounded-lg bg-amber-50 px-2 py-1 text-xs font-mono font-semibold text-neutral-800">
                {trimmed}
              </p>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[10px] font-medium text-white"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                {isUrl && (
                  <a
                    href={trimmed}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-2.5 py-1 text-[10px] font-medium text-white"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Open</span>
                  </a>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="rounded-full bg-rose-700 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-rose-800"
            >
              Tap to Reveal Gift
            </button>
          )}
        </motion.div>
      </div>
    </div>
  );
}
