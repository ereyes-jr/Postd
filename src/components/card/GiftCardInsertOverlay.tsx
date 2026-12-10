"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, ExternalLink, Eye, EyeOff, Gift, RotateCw, X } from "lucide-react";
import type { GiftCardInsert } from "@/lib/cardState";
import { playGiftCardSlide } from "@/lib/sound";
import { useEscapeKey } from "@/lib/useEscapeKey";

interface GiftCardInsertOverlayProps {
  giftCard?: GiftCardInsert | null;
  visible: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
}

type CardInsertMode = "fallen" | "inspect";

function safeHttpsHref(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function computeDropDistancePx(): number {
  if (typeof window === "undefined") {
    return 680;
  }
  return Math.round(window.innerHeight * 0.74);
}

const MYSTERY_CARD_STYLE: React.CSSProperties = {
  background: "linear-gradient(135deg, #FFFDF7 0%, #FEF3C7 56%, #FDE68A 100%)",
};

function MysteryGiftCardFace() {
  return (
    <>
      {/* Subtle foil inner border matching physical digital gift card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[7px] rounded-[11px] border border-amber-700/18"
      />
      {/* Soft Gold Shimmer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-10 -top-12 h-24 rotate-12 bg-gradient-to-b from-white/60 to-transparent"
      />

      <div className="relative flex items-center justify-between">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-600/15 text-amber-800 shadow-inner">
          <Gift className="h-4 w-4" />
        </span>
        <span className="rounded-full bg-amber-900/10 px-2 py-0.5 text-[9px] font-bold tracking-[0.14em] uppercase text-amber-900/75">
          ✦ Surprise
        </span>
      </div>

      <div className="relative min-w-0">
        <div className="text-[12px] font-bold leading-snug text-amber-950 sm:text-[13px]">
          Tap here for one more gift
        </div>
        <div className="mt-0.5 text-[10px] font-medium text-amber-800/80 sm:text-[10.5px]">
          Something slipped out ✦
        </div>
      </div>
    </>
  );
}

export function GiftCardInsertOverlay({
  giftCard,
  visible,
  soundEnabled,
  reducedMotion,
}: GiftCardInsertOverlayProps) {
  const [mode, setMode] = useState<CardInsertMode>("fallen");
  const [flipped, setFlipped] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dropPhase, setDropPhase] = useState<"falling" | "settled">(() =>
    reducedMotion ? "settled" : "falling",
  );
  const [dropDist] = useState<number>(computeDropDistancePx);
  const hasPlayedFallSoundRef = useRef(false);

  const hasContent = Boolean(
    giftCard && (giftCard.brand.trim() || giftCard.code.trim()),
  );

  useEffect(() => {
    if (!visible || !hasContent || dropPhase !== "falling") return undefined;
    if (!soundEnabled || hasPlayedFallSoundRef.current) return undefined;

    hasPlayedFallSoundRef.current = true;
    const soundId = window.setTimeout(() => playGiftCardSlide(), 260);
    return () => {
      window.clearTimeout(soundId);
    };
  }, [visible, hasContent, dropPhase, soundEnabled]);

  useEscapeKey(visible && hasContent && mode === "inspect", () => {
    if (soundEnabled) playGiftCardSlide();
    setFlipped(false);
    setDropPhase("settled");
    setMode("fallen");
  });

  if (!visible || !hasContent || !giftCard) {
    return null;
  }

  const brand = giftCard.brand.trim() || "Digital Gift Card";
  const amount = giftCard.amount.trim();
  const code = giftCard.code.trim();
  const note = giftCard.note?.trim();
  const accent = giftCard.accentHex?.trim() || "#B91C1C";
  const safeHref = safeHttpsHref(giftCard.redeemUrl);

  const playSlide = () => {
    if (soundEnabled) playGiftCardSlide();
  };

  const putDown = () => {
    playSlide();
    setFlipped(false);
    setDropPhase("settled");
    setMode("fallen");
  };

  const openInspect = () => {
    setDropPhase("settled");
    playSlide();
    setMode("inspect");
  };

  const handleCopyCode = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setRevealed(true);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setRevealed(true);
    }
  };

  return (
    <div
      data-gift-card-overlay="true"
      data-gift-card-mode={mode}
      data-gift-card-dropped={dropPhase === "settled" ? "true" : "false"}
      className="pointer-events-none fixed inset-0 z-30 no-print"
    >
      <AnimatePresence mode="wait">
        {/* Beat 1: Slips down naturally from the center spine & drops off the bottom edge */}
        {mode === "fallen" && dropPhase === "falling" && (
          <motion.div
            key="falling"
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center pb-16"
            exit={{ opacity: 0, transition: { duration: 0.04 } }}
          >
            <motion.div
              initial={{ opacity: 0, y: -14, x: 0, rotate: -2, scale: 0.82 }}
              animate={{
                opacity: [0, 1, 1, 1, 0],
                y: [-14, 24, Math.round(dropDist * 0.34), Math.round(dropDist * 0.78), dropDist],
                x: [0, 8, -14, 6, 12],
                rotate: [-2, 4, -8, 6, 11],
                scale: [0.82, 0.94, 1, 0.99, 0.96],
              }}
              transition={{
                delay: 0.25,
                duration: 1.25,
                times: [0, 0.14, 0.45, 0.84, 1],
                ease: [0.32, 0.04, 0.72, 1],
              }}
              onAnimationComplete={() => setDropPhase("settled")}
              className="relative flex aspect-[1.586/1] w-[192px] flex-col justify-between overflow-hidden rounded-[16px] border border-amber-300/70 p-3.5 text-left text-amber-950 shadow-[0_20px_44px_rgba(0,0,0,0.32)] sm:w-[228px] sm:p-4"
              style={MYSTERY_CARD_STYLE}
            >
              <MysteryGiftCardFace />
            </motion.div>
          </motion.div>
        )}

        {/* Beat 2: Appears gently on the bottom-right desk as a surprise */}
        {mode === "fallen" && dropPhase === "settled" && (
          <motion.button
            key="settled"
            type="button"
            data-gift-card-tab="true"
            onClick={openInspect}
            aria-label="Tap here for one more gift"
            initial={
              reducedMotion
                ? false
                : { opacity: 0, y: 42, scale: 0.94, rotate: 2 }
            }
            animate={{ opacity: 1, y: 0, scale: 1, rotate: -2.5 }}
            exit={
              reducedMotion
                ? undefined
                : { opacity: 0, scale: 0.92, y: 16 }
            }
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
            whileHover={
              reducedMotion
                ? undefined
                : {
                    rotate: [-2.5, -1.1, -3.1, -2.0],
                    y: -4,
                    scale: 1.025,
                    transition: { duration: 0.55, ease: "easeInOut" },
                  }
            }
            whileTap={{ scale: 0.97 }}
            className="pointer-events-auto fixed bottom-[132px] right-4 z-40 flex aspect-[1.586/1] w-[192px] flex-col justify-between overflow-hidden rounded-[16px] border border-amber-300/70 p-3.5 text-left text-amber-950 shadow-[0_18px_40px_rgba(0,0,0,0.3)] sm:bottom-[140px] sm:right-7 sm:w-[228px] sm:p-4"
            style={MYSTERY_CARD_STYLE}
          >
            <MysteryGiftCardFace />
          </motion.button>
        )}

        {mode === "inspect" && (
          <motion.div
            key="inspect"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
            onClick={putDown}
          >
            <motion.div
              initial={reducedMotion ? false : { scale: 0.9, y: 24 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 22 }}
              className="w-full max-w-[350px]"
              style={{ perspective: "1200px" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 3D Flip Card */}
              <motion.div
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 24 }}
                className="relative h-[220px] w-full"
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* FRONT FACE */}
                <div
                  className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] p-5 text-white shadow-2xl ring-1 ring-white/30"
                  style={{
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    background: `linear-gradient(135deg, ${accent} 0%, #111827 140%)`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-12 -top-14 h-36 rotate-12 bg-gradient-to-b from-white/25 to-transparent"
                  />
                  <div className="relative flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/18 backdrop-blur-sm">
                        <Gift className="h-5 w-5 text-amber-200" />
                      </span>
                      <div>
                        <div className="text-[10px] font-semibold tracking-[0.2em] uppercase text-white/75">
                          Digital Gift Card
                        </div>
                        <div className="text-lg font-bold tracking-tight">{brand}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {amount && (
                        <span className="rounded-full bg-white/20 px-3 py-1 text-sm font-bold tabular-nums">
                          {amount}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={putDown}
                        aria-label="Close gift card view"
                        className="rounded-full bg-white/15 p-1.5 text-white/80 transition hover:bg-white/25 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {note && (
                    <p className="relative line-clamp-2 text-xs leading-relaxed text-white/90">
                      “{note}”
                    </p>
                  )}

                  <div className="relative flex items-center justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSlide();
                        setFlipped(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-900 shadow hover:bg-neutral-100"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>Reveal Code</span>
                    </button>
                  </div>
                </div>

                {/* BACK FACE */}
                <div
                  className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] bg-[#18181B] p-5 text-white shadow-2xl ring-1 ring-white/20"
                  style={{
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                >
                  <div className="-mx-5 -mt-1 flex h-8 items-center justify-between bg-black/80 px-5">
                    <span className="text-[10px] font-semibold tracking-wider uppercase text-white/55">
                      {brand}
                    </span>
                    <button
                      type="button"
                      onClick={putDown}
                      aria-label="Close gift card view"
                      className="rounded-full p-1 text-white/70 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-neutral-400">
                      <span>Redemption Code</span>
                      <button
                        type="button"
                        onClick={() => setRevealed((r) => !r)}
                        className="inline-flex items-center gap-1 text-neutral-300 hover:text-white"
                      >
                        {revealed ? (
                          <>
                            <EyeOff className="h-3 w-3" /> Hide
                          </>
                        ) : (
                          <>
                            <Eye className="h-3 w-3" /> Reveal
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      data-gift-code="true"
                      onClick={() => setRevealed((r) => !r)}
                      className="w-full rounded-xl border border-white/15 bg-white/8 px-3 py-2.5 text-center font-mono text-sm font-semibold tracking-widest text-amber-200 hover:bg-white/12"
                    >
                      {revealed ? code || "NO CODE SET" : "••••-••••-••••-••••"}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playSlide();
                        setFlipped(false);
                      }}
                      className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/18"
                    >
                      Front
                    </button>

                    <div className="flex items-center gap-1.5">
                      {code && (
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-neutral-900 hover:bg-neutral-100"
                        >
                          {copied ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              Copy Code
                            </>
                          )}
                        </button>
                      )}

                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full bg-[#b91c1c] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#991b1b]"
                        >
                          <span>Redeem</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
