"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import type { CardTheme, LightBulbSpec, ThemeEnvelopeSpec } from "@/themes/types";
import type { CardPayload } from "@/lib/cardState";
import {
  buildWaxSealAppearance,
  resolveEnvelopeSpec,
  resolveWaxSealGlyph,
} from "@/lib/envelopes";
import { parseAspectRatio } from "@/lib/themes";
import { useViewportProfile } from "@/lib/useViewportProfile";
import { CardFront } from "./CardFront";
import { playEnvelopeUnseal } from "@/lib/sound";

interface EnvelopeStageProps {
  theme: CardTheme;
  payload: CardPayload;
  litBulbs: Record<string, boolean>;
  customCoverDataUrl?: string | null;
  customBulbs?: LightBulbSpec[] | null;
  soundEnabled: boolean;
  reducedMotion: boolean;
  openTrigger?: number;
  onStartUnseal?: () => void;
  onPhaseChange?: (phase: "sealed" | "unsealed" | "turning") => void;
  onUnsealed: () => void;
}

const SEAL_SPARKLES = Array.from({ length: 8 }, (_, i) => {
  const rad = ((i * 45 + 18) * Math.PI) / 180;
  const dist = 34 + (i % 2) * 14;
  return {
    id: i,
    dx: Math.round(Math.cos(rad) * dist),
    dy: Math.round(Math.sin(rad) * dist) - 8,
    delay: (i % 4) * 0.03,
    size: 8 + (i % 3) * 2.5,
  };
});

function LinerPatternDef({
  pattern,
  pid,
}: {
  pattern: ThemeEnvelopeSpec["linerPattern"];
  pid: string;
}) {
  if (pattern === "stripes") {
    return (
      <pattern
        id={pid}
        width="18"
        height="18"
        patternTransform="rotate(35)"
        patternUnits="userSpaceOnUse"
      >
        <rect width="18" height="18" fill="#FAF4E6" />
        <rect width="7" height="18" fill="#D4AF37" opacity="0.22" />
      </pattern>
    );
  }

  if (pattern === "snowflakes") {
    return (
      <pattern id={pid} width="28" height="28" patternUnits="userSpaceOnUse">
        <rect width="28" height="28" fill="#EFF6FF" />
        <circle cx="8" cy="9" r="1.5" fill="#93C5FD" opacity="0.65" />
        <circle cx="21" cy="20" r="1.8" fill="#BFDBFE" opacity="0.7" />
        <path d="M19 6 L19 10 M17 8 L21 8" stroke="#60A5FA" strokeWidth="1" opacity="0.5" />
      </pattern>
    );
  }

  return (
    <pattern id={pid} width="24" height="24" patternUnits="userSpaceOnUse">
      <rect width="24" height="24" fill="#FAF4E6" />
      <path
        d="M12 4 L13.4 9.6 L19 11 L13.4 12.4 L12 18 L10.6 12.4 L5 11 L10.6 9.6 Z"
        fill="#D4AF37"
        opacity="0.34"
      />
      <circle cx="4" cy="4" r="1" fill="#C29B52" opacity="0.4" />
    </pattern>
  );
}

function LinerPatternSvg({
  pattern,
  idPrefix,
}: {
  pattern: ThemeEnvelopeSpec["linerPattern"];
  idPrefix: string;
}) {
  const pid = `liner-${idPrefix}`;
  return (
    <svg className="h-full w-full" aria-hidden="true">
      <defs>
        <LinerPatternDef pattern={pattern} pid={pid} />
      </defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
}

export function EnvelopeStage({
  theme,
  payload,
  litBulbs,
  customCoverDataUrl,
  customBulbs,
  soundEnabled,
  reducedMotion,
  openTrigger = 0,
  onStartUnseal,
  onPhaseChange,
  onUnsealed,
}: EnvelopeStageProps) {
  const uid = useId().replace(/:/g, "");
  const env = resolveEnvelopeSpec(
    theme,
    payload.envelopeThemeId,
    payload.envelopeColorHex,
    payload.waxSealColorHex,
  );
  const waxAppearance = buildWaxSealAppearance(env.sealHex);
  const waxGlyph = resolveWaxSealGlyph(payload.waxSealIcon, payload.recipient);
  const [phase, setPhase] = useState<"sealed" | "unsealed" | "turning">("sealed");
  const [flapBehind, setFlapBehind] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [pullPx, setPullPx] = useState(0);
  const [failedFront, setFailedFront] = useState<string | null>(null);
  const vp = useViewportProfile();
  const envRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const lastTriggerRef = useRef(0);
  const swipeRef = useRef<{ active: boolean; pointerId: number; startY: number }>({
    active: false,
    pointerId: -1,
    startY: 0,
  });

  // Subtle 3D tabletop hover tilt while sealed
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springTiltX = useSpring(tiltX, { stiffness: 160, damping: 22 });
  const springTiltY = useSpring(tiltY, { stiffness: 160, damping: 22 });

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers) {
        window.clearTimeout(t);
      }
    };
  }, []);

  const breakSeal = useCallback(() => {
    if (phase !== "sealed") return;

    tiltX.set(0);
    tiltY.set(0);
    setIsHovered(false);
    onStartUnseal?.();

    if (reducedMotion) {
      if (soundEnabled) playEnvelopeUnseal();
      setFlapBehind(true);
      setPhase("unsealed");
      onPhaseChange?.("unsealed");
      return;
    }

    setPhase("unsealed");
    onPhaseChange?.("unsealed");
    setFlapBehind(false);
    if (soundEnabled) {
      playEnvelopeUnseal();
    }

    const tFlapBehind = window.setTimeout(() => {
      setFlapBehind(true);
    }, 175);

    timersRef.current.push(tFlapBehind);
  }, [phase, reducedMotion, soundEnabled, tiltX, tiltY, onStartUnseal, onPhaseChange]);

  const pullOutCard = useCallback(() => {
    if (phase !== "unsealed") return;

    if (reducedMotion) {
      onPhaseChange?.("turning");
      onUnsealed();
      return;
    }

    setPullPx(0);
    setPhase("turning");
    onPhaseChange?.("turning");

    const tDone = window.setTimeout(() => {
      onUnsealed();
    }, 760);

    timersRef.current.push(tDone);
  }, [phase, reducedMotion, onPhaseChange, onUnsealed]);

  useEffect(() => {
    if (openTrigger > lastTriggerRef.current) {
      lastTriggerRef.current = openTrigger;
      queueMicrotask(() => {
        if (phase === "sealed") breakSeal();
        else if (phase === "unsealed") pullOutCard();
      });
    }
  }, [openTrigger, phase, breakSeal, pullOutCard]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== "unsealed") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeRef.current = { active: true, pointerId: e.pointerId, startY: e.clientY };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase === "unsealed" && swipeRef.current.active && swipeRef.current.pointerId === e.pointerId) {
      const upDelta = Math.max(0, Math.min(150, swipeRef.current.startY - e.clientY));
      setPullPx(upDelta);
      return;
    }
    if (reducedMotion || phase !== "sealed" || !envRef.current) return;
    const rect = envRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltY.set(nx * 4.5);
    tiltX.set(-ny * 4);
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== "unsealed" || !swipeRef.current.active || swipeRef.current.pointerId !== e.pointerId) {
      return;
    }
    const upDelta = swipeRef.current.startY - e.clientY;
    swipeRef.current.active = false;
    if (upDelta >= 50 || Math.abs(upDelta) < 8) {
      pullOutCard();
    } else {
      setPullPx(0);
    }
  };

  const handlePointerLeave = () => {
    setIsHovered(false);
    tiltX.set(0);
    tiltY.set(0);
  };

  // Fit portrait card sideways (-90deg) inside a wide horizontal envelope
  const aspect = parseAspectRatio(theme.aspectRatio);
  const maxCardH = Math.min(
    490,
    Math.max(180, vp.width - 48),
    Math.max(180, (vp.height - (vp.isCompactHeight ? 220 : 190)) / Math.max(0.55, aspect))
  );
  const cardH = Math.round(maxCardH);
  const cardW = Math.round(cardH * aspect);

  // Compute CardStage's exact resting dimensions for a zero-jump handoff at `turning`
  const maxStageH = Math.max(
    190,
    Math.min(540, vp.height - (vp.isCompactHeight ? 210 : 170)),
  );
  const targetPanelW = Math.min(maxStageH * aspect, Math.max(170, vp.width - 32));
  const targetPanelH = targetPanelW / aspect;
  const turningScale = targetPanelH / Math.max(1, cardH);

  const envWidth = cardH + 26;
  const envHeight = cardW + 24;
  const flapHeight = Math.round(envHeight * 0.56);

  const showFrontAsset = Boolean(env.frontAsset && failedFront !== env.frontAsset);
  const isSealed = phase === "sealed";
  const isUnsealed = phase === "unsealed";
  const isTurning = phase === "turning";
  const flapOpen = !isSealed;
  const envelopeExiting = isTurning;

  const flapAngle = flapOpen ? 180 : isHovered && !reducedMotion ? 8 : 0;
  const peekShift = 28 + pullPx;
  const exitOffset = Math.round(envHeight * 0.98);
  const envelopeY = envelopeExiting ? exitOffset : isUnsealed ? 16 + Math.round(pullPx * 0.25) : 0;
  const envelopeScale = envelopeExiting ? 0.92 : isUnsealed ? 0.99 : 1;
  const envelopeTransition = reducedMotion
    ? { duration: 0.05 }
    : envelopeExiting
      ? { duration: 0.54, ease: [0.32, 0.72, 0, 1] as const }
      : isUnsealed && pullPx > 0
        ? { duration: 0.04 }
        : { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const };

  const cardAnimate = isTurning
    ? { y: 0, rotate: 0, scale: turningScale }
    : isUnsealed
      ? { y: -peekShift, rotate: -90, scale: 0.98 }
      : { y: 4, rotate: -90, scale: 0.94 };

  const pocketGradientId = `pocket-shade-${uid}`;
  const bottomGradientId = `pocket-bottom-${uid}`;
  const flapLinerClipId = `flap-liner-clip-${uid}`;
  const flapLinerPatternId = `flap-liner-pattern-${uid}`;
  const flapHingeShadeId = `flap-hinge-shade-${uid}`;

  return (
    <div
      data-envelope-stage="true"
      data-envelope-orientation="horizontal"
      data-envelope-phase={phase}
      className="relative flex flex-1 w-full items-center justify-center px-3 select-none"
      style={{ perspective: "1800px" }}
    >
      <motion.div
        ref={envRef}
        initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.95 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: isUnsealed ? 0.995 : 1,
        }}
        exit={
          isTurning || reducedMotion
            ? { opacity: 1, transition: { duration: 0.01 } }
            : { opacity: 0, scale: 1.02 }
        }
        transition={
          reducedMotion
            ? { duration: 0.08 }
            : { type: "spring", stiffness: 210, damping: 24 }
        }
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={handlePointerLeave}
        onClick={() => {
          if (phase === "sealed") breakSeal();
        }}
        role="button"
        tabIndex={0}
        aria-label={
          isSealed
            ? "Tap wax seal to break open envelope"
            : "Swipe up or tap to pull out greeting card"
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (phase === "sealed") breakSeal();
            else if (phase === "unsealed") pullOutCard();
          }
        }}
        style={{
          width: envWidth,
          height: envHeight,
          rotateX: springTiltX,
          rotateY: springTiltY,
        }}
        className="group relative cursor-pointer touch-none focus:outline-none will-change-transform"
      >
        {/* Unified Floating Ground Shadow */}
        <motion.div
          aria-hidden="true"
          animate={
            envelopeExiting
              ? { opacity: 0, y: exitOffset + 22, scale: 0.88 }
              : {
                  opacity: isHovered && isSealed ? 0.92 : 0.78,
                  y: isUnsealed ? 26 : 18,
                  scale: envelopeScale,
                }
          }
          transition={envelopeTransition}
          style={{ zIndex: 1 }}
          className="pointer-events-none absolute inset-0"
        >
          <div
            className="absolute -inset-x-3 -inset-y-2 rounded-[26px]"
            style={{ background: "rgba(2, 5, 12, 0.58)", filter: "blur(24px)" }}
          />
          <div
            className="absolute inset-x-2 inset-y-1 rounded-[20px]"
            style={{ background: "rgba(2, 5, 12, 0.42)", filter: "blur(9px)" }}
          />
        </motion.div>

        {/* Horizontal Envelope Back Panel + Patterned Interior Liner + Pocket Cavity Shade */}
        <motion.div
          animate={{
            opacity: envelopeExiting ? 0 : 1,
            y: envelopeY,
            scale: envelopeScale,
          }}
          transition={envelopeTransition}
          className="absolute inset-0 overflow-hidden rounded-[18px] ring-1 ring-inset ring-black/15 paper-grain"
          style={{
            backgroundColor: env.colorHex,
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45)",
            zIndex: 10,
          }}
        >
          <div className="absolute inset-[10px] overflow-hidden rounded-[12px] opacity-95">
            <LinerPatternSvg pattern={env.linerPattern} idPrefix={`back-${uid}`} />
          </div>
          {/* Recessed inner pocket depth gradient */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to bottom, rgba(15, 10, 8, 0.24) 0%, rgba(15, 10, 8, 0.04) 28%, rgba(15, 10, 8, 0.14) 100%)",
            }}
          />
        </motion.div>

        {/* Portrait Card nested horizontally (-90deg), sliding out then turning upright (0deg) */}
        <motion.div
          initial={false}
          animate={cardAnimate}
          transition={
            reducedMotion
              ? { duration: 0.05 }
              : isTurning
                ? { type: "spring", stiffness: 120, damping: 22, mass: 1.05 }
                : isUnsealed && pullPx > 0
                  ? { duration: 0.04 }
                  : { duration: 0.45, ease: [0.22, 1, 0.36, 1] }
          }
          style={{
            position: "absolute",
            left: Math.round((envWidth - cardW) / 2),
            top: Math.round((envHeight - cardH) / 2),
            width: cardW,
            height: cardH,
            zIndex: isTurning ? 45 : 18,
            transformOrigin: "center center",
            borderRadius: "18px",
            boxShadow: isTurning
              ? "0 24px 48px -12px rgba(2, 5, 12, 0.58)"
              : isUnsealed
                ? "0 12px 24px -8px rgba(2, 5, 12, 0.34)"
                : "none",
          }}
          className="pointer-events-none will-change-transform"
        >
          <CardFront
            theme={theme}
            customCoverDataUrl={customCoverDataUrl}
            coverAdjustments={payload.coverAdjustments}
            coverText={payload.coverText}
            fontFamily={payload.fontFamily}
            customBulbs={customBulbs}
            litBulbs={litBulbs}
            onToggleBulb={() => {}}
            sheenX={0.5}
            sheenY={0.14}
            sheenActive={isTurning}
            reducedMotion={reducedMotion}
            recipient={payload.recipient}
            variantId={payload.variantId}
            stickers={payload.stickers}
          />
        </motion.div>

        {/* Horizontal Envelope Front Pocket */}
        <motion.div
          animate={{
            opacity: envelopeExiting ? 0 : 1,
            y: envelopeY,
            scale: envelopeScale,
          }}
          transition={envelopeTransition}
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[18px] paper-grain"
          style={{ zIndex: 24 }}
        >
          {showFrontAsset && env.frontAsset ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={env.frontAsset}
              alt=""
              onError={() => setFailedFront(env.frontAsset ?? null)}
              className="h-full w-full object-cover"
            />
          ) : (
            <svg
              viewBox={`0 0 ${envWidth} ${envHeight}`}
              className="h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id={pocketGradientId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
                  <stop offset="55%" stopColor="rgba(0,0,0,0)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.12)" />
                </linearGradient>
                <linearGradient id={bottomGradientId} x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.07)" />
                  <stop offset="100%" stopColor="rgba(0,0,0,0.12)" />
                </linearGradient>
              </defs>

              {/* Wide Left & Right Pocket Wings */}
              <polygon
                points={`0,0 ${Math.round(envWidth * 0.52)},${Math.round(
                  envHeight * 0.54
                )} 0,${envHeight}`}
                fill={env.colorHex}
              />
              <polygon
                points={`0,0 ${Math.round(envWidth * 0.52)},${Math.round(
                  envHeight * 0.54
                )} 0,${envHeight}`}
                fill={`url(#${pocketGradientId})`}
              />
              <polygon
                points={`${envWidth},0 ${Math.round(envWidth * 0.48)},${Math.round(
                  envHeight * 0.54
                )} ${envWidth},${envHeight}`}
                fill={env.colorHex}
              />
              <polygon
                points={`${envWidth},0 ${Math.round(envWidth * 0.48)},${Math.round(
                  envHeight * 0.54
                )} ${envWidth},${envHeight}`}
                fill={`url(#${pocketGradientId})`}
                opacity="0.7"
              />

              {/* Subtle Paper Fold Depth Shadows Along Pocket Seams */}
              <polyline
                points={`0,${envHeight} ${Math.round(envWidth * 0.5)},${Math.round(
                  envHeight * 0.36
                )} ${envWidth},${envHeight}`}
                fill="none"
                stroke="rgba(0,0,0,0.22)"
                strokeWidth="4"
                opacity="0.45"
              />

              {/* Bottom Folded Horizontal Pocket */}
              <polygon
                points={`0,${envHeight} ${Math.round(envWidth * 0.5)},${Math.round(
                  envHeight * 0.36
                )} ${envWidth},${envHeight}`}
                fill={env.flapColorHex}
              />
              <polygon
                points={`0,${envHeight} ${Math.round(envWidth * 0.5)},${Math.round(
                  envHeight * 0.36
                )} ${envWidth},${envHeight}`}
                fill={`url(#${bottomGradientId})`}
              />
              <polyline
                points={`0,${envHeight} ${Math.round(envWidth * 0.5)},${Math.round(
                  envHeight * 0.36
                )} ${envWidth},${envHeight}`}
                fill="none"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="1.2"
              />
              <line
                x1="0"
                y1="0"
                x2={Math.round(envWidth * 0.44)}
                y2={Math.round(envHeight * 0.5)}
                stroke="rgba(0,0,0,0.14)"
                strokeWidth="1"
              />
              <line
                x1={envWidth}
                y1="0"
                x2={Math.round(envWidth * 0.56)}
                y2={Math.round(envHeight * 0.5)}
                stroke="rgba(0,0,0,0.14)"
                strokeWidth="1"
              />
            </svg>
          )}

          {/* Envelope Addressing */}
          <div
            className="absolute inset-x-6 bottom-6 flex flex-col items-center gap-1 text-center"
            style={{ color: env.textColorHex }}
          >
            <span className="text-[10px] tracking-[0.26em] uppercase opacity-75">
              ✦ Special Delivery ✦
            </span>
            <p className="font-card-serif text-lg tracking-wide">
              {payload.recipient.trim()
                ? `For ${payload.recipient.trim()}`
                : "For Someone Special"}
            </p>
            <span className="text-[10px] tracking-[0.14em] uppercase opacity-75">
              {isSealed
                ? "Tap wax seal to break seal"
                : isUnsealed
                  ? "↑ Swipe up to pull out card"
                  : "Enjoy your card"}
            </span>
          </div>
        </motion.div>

        {/* Swipe-Up Floating Pill Prompt Once Unsealed */}
        {isUnsealed && (
          <motion.button
            type="button"
            data-pull-card-cue="true"
            initial={reducedMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: -Math.round(pullPx * 0.4) }}
            onClick={(e) => {
              e.stopPropagation();
              pullOutCard();
            }}
            style={{ zIndex: 42 }}
            className="absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/30 bg-neutral-900/85 px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-lg backdrop-blur-xl transition hover:bg-neutral-900"
          >
            ↑ Swipe up to pull out card
          </motion.button>
        )}

        {/* Isolated 3D Pointed Top V-Flap (stays in front up to 90deg, tucks behind slot at 175ms) */}
        <motion.div
          animate={{
            opacity: envelopeExiting ? 0 : 1,
            y: envelopeY,
            scale: envelopeScale,
          }}
          transition={envelopeTransition}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            height: flapHeight,
            perspective: "1400px",
            zIndex: flapBehind ? 6 : 32,
          }}
          className="pointer-events-none"
        >
          <motion.div
            animate={{ rotateX: flapAngle }}
            transition={
              reducedMotion
                ? { duration: 0.05 }
                : isHovered && isSealed
                  ? { type: "spring", stiffness: 240, damping: 24 }
                  : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
            }
            style={{
              position: "relative",
              width: "100%",
              height: "100%",
              transformOrigin: "top center",
              transformStyle: "preserve-3d",
            }}
            className="will-change-transform"
          >
            {/* Exterior Flap Face */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "translateZ(0.5px)",
              }}
            >
              <svg
                viewBox={`0 0 ${envWidth} ${flapHeight}`}
                className="h-full w-full drop-shadow-[0_8px_14px_rgba(0,0,0,0.26)]"
                aria-hidden="true"
              >
                <path
                  d={`M 0 18 Q 0 0 18 0 L ${envWidth - 18} 0 Q ${envWidth} 0 ${envWidth} 18 L ${Math.round(
                    envWidth * 0.53
                  )} ${flapHeight - 10} Q ${Math.round(envWidth * 0.5)} ${
                    flapHeight + 2
                  } ${Math.round(envWidth * 0.47)} ${flapHeight - 10} Z`}
                  fill={env.flapColorHex}
                />
                <path
                  d={`M 16 10 L ${Math.round(envWidth * 0.5)} ${flapHeight - 16} L ${
                    envWidth - 16
                  } 10`}
                  fill="none"
                  stroke="#E2C378"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                  opacity="0.58"
                />
              </svg>
            </div>

            {/* Interior Patterned Liner Face (vertically mirrored for rotateX(180deg) around center) */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateX(180deg) translateZ(0.5px)",
              }}
            >
              <svg
                viewBox={`0 0 ${envWidth} ${flapHeight}`}
                className="h-full w-full drop-shadow-[0_-4px_12px_rgba(0,0,0,0.22)]"
                aria-hidden="true"
              >
                <defs>
                  <LinerPatternDef pattern={env.linerPattern} pid={flapLinerPatternId} />
                  <clipPath id={flapLinerClipId}>
                    <path
                      d={`M 10 ${flapHeight - 14} Q 10 ${flapHeight - 2} 22 ${flapHeight - 2} L ${
                        envWidth - 22
                      } ${flapHeight - 2} Q ${envWidth - 10} ${flapHeight - 2} ${envWidth - 10} ${
                        flapHeight - 14
                      } L ${Math.round(envWidth * 0.525)} 18 Q ${Math.round(
                        envWidth * 0.5
                      )} 8 ${Math.round(envWidth * 0.475)} 18 Z`}
                    />
                  </clipPath>
                  <linearGradient id={flapHingeShadeId} x1="0%" y1="100%" x2="0%" y2="62%">
                    <stop offset="0%" stopColor="rgba(0,0,0,0.18)" />
                    <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                  </linearGradient>
                </defs>
                {/* Outer Flap Color Border */}
                <path
                  d={`M 0 ${flapHeight - 18} Q 0 ${flapHeight} 18 ${flapHeight} L ${
                    envWidth - 18
                  } ${flapHeight} Q ${envWidth} ${flapHeight} ${envWidth} ${
                    flapHeight - 18
                  } L ${Math.round(envWidth * 0.53)} 10 Q ${Math.round(
                    envWidth * 0.5
                  )} -2 ${Math.round(envWidth * 0.47)} 10 Z`}
                  fill={env.flapColorHex}
                />
                {/* Patterned Interior Liner */}
                <g clipPath={`url(#${flapLinerClipId})`}>
                  <rect width={envWidth} height={flapHeight} fill={`url(#${flapLinerPatternId})`} />
                  <rect width={envWidth} height={flapHeight} fill={`url(#${flapHingeShadeId})`} />
                </g>
              </svg>
            </div>
          </motion.div>
        </motion.div>

        {/* Independent Wax Seal & Gold Glint Burst (sibling of flap for crisp tactile pop) */}
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: flapHeight - 2,
            zIndex: 40,
            transform: "translate(-50%, -50%)",
          }}
          className={isSealed ? "pointer-events-auto" : "pointer-events-none"}
        >
          {!isSealed && !reducedMotion && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {SEAL_SPARKLES.map((sp) => (
                <motion.span
                  key={sp.id}
                  initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.4 }}
                  animate={{ opacity: 0, x: sp.dx, y: sp.dy, scale: 1.15 }}
                  transition={{ duration: 0.55, delay: sp.delay, ease: "easeOut" }}
                  style={{
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    fontSize: sp.size,
                    color: "#FDE047",
                    textShadow: "0 0 8px rgba(251, 191, 36, 0.85)",
                  }}
                >
                  ✦
                </motion.span>
              ))}
            </div>
          )}

          <motion.button
            type="button"
            data-envelope-seal="true"
            aria-label="Break wax seal and open envelope"
            onClick={(e) => {
              e.stopPropagation();
              breakSeal();
            }}
            initial={false}
            animate={
              isSealed
                ? {
                    opacity: 1,
                    scale: isHovered && !reducedMotion ? 1.08 : 1,
                    y: isHovered && !reducedMotion ? -2 : 0,
                  }
                : { opacity: 0, scale: [1, 1.2, 0], y: -10 }
            }
            transition={
              isSealed
                ? { type: "spring", stiffness: 280, damping: 20 }
                : { duration: 0.28, ease: [0.32, 0.72, 0, 1] }
            }
            className="flex items-center justify-center rounded-full focus:outline-none cursor-pointer"
          >
            <span
              className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 text-sm font-bold shadow-[0_8px_18px_rgba(0,0,0,0.44)] transition-shadow group-hover:shadow-[0_10px_24px_rgba(226,195,120,0.42)]"
              style={{
                background: waxAppearance.background,
                borderColor: waxAppearance.borderColor,
                color: waxAppearance.textColor,
              }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[3px] rounded-full border border-[#FDE68A]/35"
              />
              {waxGlyph}
            </span>
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}
