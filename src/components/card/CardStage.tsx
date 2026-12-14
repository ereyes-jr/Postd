"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "motion/react";
import type { CardTheme, LightBulbSpec } from "@/themes/types";
import {
  buildWaxSealAppearance,
  resolveEnvelopeSpec,
  resolveWaxSealGlyph,
} from "@/lib/envelopes";
import { parseAspectRatio } from "@/lib/themes";
import { useViewportProfile } from "@/lib/useViewportProfile";
import type { CardPayload } from "@/lib/cardState";
import { CardFront } from "./CardFront";
import { CardBack } from "./CardBack";
import { CardInsideLeft, CardInsideRight } from "./CardInside";
import { playBulbChime, playPaperRustle } from "@/lib/sound";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

interface CardStageProps {
  theme: CardTheme;
  payload: CardPayload;
  targetAngle: number;
  onAngleChange: (angle: number) => void;
  playbackKey: number;
  soundEnabled: boolean;
  reducedMotion: boolean;
  litBulbs: Record<string, boolean>;
  onToggleBulb: (bulbId: string, index: number) => void;
  customCoverDataUrl?: string | null;
  customBulbs?: LightBulbSpec[] | null;
  isZoomed?: boolean;
  renderScale?: number;
  gestureActive?: boolean;
  registerCancelTouch?: (fn: () => void) => () => void;
  onPanDrag?: (dx: number, dy: number) => void;
  onResetZoom?: () => void;
}

const FOLD_SPARKLES = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  dx: (i % 2 === 0 ? -1 : 1) * (10 + ((i * 19) % 38)),
  dy: -(36 + ((i * 27) % 72)),
  topPct: 24 + ((i * 13) % 52),
  delay: (i % 5) * 0.06,
  size: 7 + (i % 3) * 3,
}));

export function CardStage({
  theme,
  payload,
  targetAngle,
  onAngleChange,
  playbackKey,
  soundEnabled,
  reducedMotion,
  litBulbs,
  onToggleBulb,
  customCoverDataUrl,
  customBulbs,
  isZoomed = false,
  renderScale = 1,
  gestureActive = false,
  registerCancelTouch,
  onPanDrag,
  onResetZoom,
}: CardStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const vp = useViewportProfile();

  const [isHovered, setIsHovered] = useState(false);
  const [sheen, setSheen] = useState({ x: 0.5, y: 0.14, active: false });

  const dragRef = useRef<{
    active: boolean;
    mode: "fold" | "orbit" | "pan";
    pointerId: number;
    startX: number;
    startY: number;
    startAngle: number;
    startYaw: number;
    startPitch: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
  }>({
    active: false,
    mode: "fold",
    pointerId: -1,
    startX: 0,
    startY: 0,
    startAngle: 0,
    startYaw: 0,
    startPitch: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
  });

  const prevAngleRef = useRef(targetAngle);

  const aspect = parseAspectRatio(theme.aspectRatio);
  const safeRenderScale = Math.max(1, Math.min(4, renderScale));
  const maxH = Math.max(
    190,
    Math.min(540, vp.height - (vp.isCompactHeight ? 210 : 170)),
  );
  const basePanelWidth = Math.min(maxH * aspect, Math.max(170, vp.width - 32));
  const panelWidth = basePanelWidth * safeRenderScale;
  const panelHeight = panelWidth / aspect;
  const panelWidthMv = useMotionValue(panelWidth);
  useEffect(() => {
    panelWidthMv.set(panelWidth);
  }, [panelWidth, panelWidthMv]);

  // Gentle tactile cover lift when hovering over a closed card
  const effectiveAngle =
    targetAngle < 6 && isHovered && !reducedMotion ? 8 : targetAngle;

  // Spring-driven fold angle (0° closed -> 180° open), weighted graceful cardstock unfold
  const rawAngle = useMotionValue(effectiveAngle);
  const springAngle = useSpring(
    rawAngle,
    reducedMotion
      ? { stiffness: 2000, damping: 140, mass: 0.5 }
      : { stiffness: 64, damping: 19, mass: 1.38, restDelta: 0.05 }
  );

  // Subtle pointer/gyro hover tilt
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const springTiltX = useSpring(tiltX, { stiffness: 150, damping: 22 });
  const springTiltY = useSpring(tiltY, { stiffness: 150, damping: 22 });

  // Optional Shift+drag 3D inspection
  const orbitYaw = useMotionValue(0);
  const orbitPitch = useMotionValue(0);
  const springOrbitYaw = useSpring(orbitYaw, { stiffness: 180, damping: 24 });
  const springOrbitPitch = useSpring(orbitPitch, { stiffness: 180, damping: 24 });

  useEffect(() => {
    rawAngle.set(effectiveAngle);

    const prev = prevAngleRef.current;
    if (soundEnabled && Math.abs(targetAngle - prev) >= 18) {
      if ((prev < 45 && targetAngle >= 45) || (prev > 135 && targetAngle <= 135)) {
        playPaperRustle(0.55);
      }
    }
    prevAngleRef.current = targetAngle;
  }, [effectiveAngle, targetAngle, rawAngle, soundEnabled]);

  useEffect(() => {
    if (!registerCancelTouch) return undefined;
    return registerCancelTouch(() => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        const el = stageRef.current;
        if (el && dragRef.current.pointerId >= 0) {
          try {
            if (el.hasPointerCapture(dragRef.current.pointerId)) {
              el.releasePointerCapture(dragRef.current.pointerId);
            }
          } catch {
            // Ignore already-released pointers
          }
        }
      }
    });
  }, [registerCancelTouch]);

  useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 30));
      const ny = Math.max(-1, Math.min(1, (e.beta - 35) / 30));
      tiltY.set(nx * 5);
      tiltX.set(-ny * 4);
      setSheen({ x: 0.5 + nx * 0.35, y: 0.5 + ny * 0.35, active: true });
    };
    window.addEventListener("deviceorientation", handleOrientation);
    return () => window.removeEventListener("deviceorientation", handleOrientation);
  }, [reducedMotion, tiltX, tiltY]);

  // Symmetric center-spine butterfly hinge kinematics (Duo smoothstep S-curve)
  const halfFold = useTransform(springAngle, (a) => (180 - a) / 2);
  const rightHalfFold = useTransform(halfFold, (h) => -h);
  const leftThicknessShift = useTransform(
    springAngle,
    (a) => -((1 - smoothstep(20, 150, a)) * 1.1)
  );
  const rightThicknessShift = useTransform(
    springAngle,
    (a) => (1 - smoothstep(20, 150, a)) * 1.1
  );

  const assemblyYaw = useTransform(springAngle, (a) => {
    const p = smoothstep(0, 96, a);
    return Math.pow(1 - p, 1.35) * 90;
  });

  const centerShiftX = useTransform([springAngle, assemblyYaw, panelWidthMv], ([a, yaw, pw]) => {
    const w = pw as number;
    const hf = (180 - (a as number)) / 2;
    const radL = (((yaw as number) + hf) * Math.PI) / 180;
    const radR = (((yaw as number) - hf) * Math.PI) / 180;
    const xL = -w * Math.cos(radL);
    const xR = w * Math.cos(radR);
    const minX = Math.min(0, xL, xR);
    const maxX = Math.max(0, xL, xR);
    return -((minX + maxX) / 2);
  });

  const shadowScaleX = useTransform([springAngle, assemblyYaw], ([a, yaw]) => {
    const hf = (180 - (a as number)) / 2;
    const radL = (((yaw as number) + hf) * Math.PI) / 180;
    const radR = (((yaw as number) - hf) * Math.PI) / 180;
    const xL = -basePanelWidth * Math.cos(radL);
    const xR = basePanelWidth * Math.cos(radR);
    const minX = Math.min(0, xL, xR);
    const maxX = Math.max(0, xL, xR);
    return Math.max(0.96, (maxX - minX) / Math.max(1, basePanelWidth));
  });
  const shadowY = useTransform(
    springAngle,
    (a) => 16 + Math.sin((a * Math.PI) / 180) * 8
  );
  const ambientShadowOpacity = useTransform(
    springAngle,
    (a) => 0.88 - Math.sin((a * Math.PI) / 180) * 0.14
  );

  const stageScale = useTransform([springAngle, assemblyYaw], ([a, yaw]) => {
    const hf = (180 - (a as number)) / 2;
    const radL = (((yaw as number) + hf) * Math.PI) / 180;
    const radR = (((yaw as number) - hf) * Math.PI) / 180;
    const xL = -basePanelWidth * Math.cos(radL);
    const xR = basePanelWidth * Math.cos(radR);
    const minX = Math.min(0, xL, xR);
    const maxX = Math.max(0, xL, xR);
    const visibleWidth = Math.max(basePanelWidth, maxX - minX);
    return Math.min(1, Math.max(0.45, (vp.width - 32) / visibleWidth));
  });

  const stageZ = useTransform(springAngle, (a) =>
    reducedMotion ? 0 : -Math.sin((a * Math.PI) / 180) * 34
  );

  const outerPitchX = useTransform(
    [springAngle, springTiltX, springOrbitPitch],
    ([a, tx, op]) => {
      const ang = a as number;
      const rad = (ang * Math.PI) / 180;
      const tentPitch = reducedMotion
        ? 0
        : Math.sin(rad) * 5.5 * (1 - smoothstep(145, 180, ang));
      return (tx as number) + (op as number) + tentPitch;
    }
  );

  const outerYawY = useTransform(
    [springTiltY, springOrbitYaw],
    ([ty, oy]) => (ty as number) + (oy as number)
  );

  // Real-time 60fps crease AO & Duo lighting driven strictly by springAngle
  const creaseValleyOpacity = useTransform(springAngle, (a) => {
    const v = Math.sin((a * Math.PI) / 180);
    const flat = 1 - smoothstep(145, 180, a);
    return 0.025 + v * 0.22 * flat;
  });
  const leftSheenOpacity = useTransform(springAngle, (a) => {
    const p = Math.max(20, Math.min(180, a));
    return Math.sin(((p - 20) / 160) * Math.PI) * 0.12;
  });
  const rightOcclusionOpacity = useTransform(
    springAngle,
    (a) => Math.pow(1 - smoothstep(15, 162, a), 1.5) * 0.55
  );
  const spineHairlineOpacity = useTransform(
    springAngle,
    (a) => smoothstep(28, 70, a) * (0.45 - 0.33 * smoothstep(130, 180, a))
  );

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (gestureActive && e.pointerType === "touch") return;
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      const stepDx = e.clientX - dragRef.current.lastX;
      const stepDy = e.clientY - dragRef.current.lastY;
      const now = performance.now();
      const dt = Math.max(1, now - dragRef.current.lastTime);
      const instVx = stepDx / dt;
      dragRef.current.vx = dragRef.current.vx * 0.55 + instVx * 0.45;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.lastTime = now;

      if (dragRef.current.mode === "pan") {
        onPanDrag?.(stepDx, stepDy);
      } else if (dragRef.current.mode === "orbit") {
        orbitYaw.set(dragRef.current.startYaw + dx * 0.45);
        orbitPitch.set(Math.max(-45, Math.min(45, dragRef.current.startPitch - dy * 0.35)));
      } else {
        const deltaAngle = (-dx / Math.max(180, panelWidth * 0.9)) * 180;
        const next = Math.max(
          0,
          Math.min(180, Math.round(dragRef.current.startAngle + deltaAngle))
        );
        onAngleChange(next);
      }
      return;
    }

    if (reducedMotion || isZoomed || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    tiltY.set(nx * 5.5);
    tiltX.set(-ny * 4.5);
    setSheen({
      x: Math.max(0.05, Math.min(0.95, (nx + 1) / 2)),
      y: Math.max(0.05, Math.min(0.95, (ny + 1) / 2)),
      active: true,
    });
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-bulb-interactive="true"], [data-keepsake-seal="true"], button, a')) {
      return;
    }

    // Multi-touch pinch & single-finger pan while zoomed are handled by ZoomableStage
    if ((gestureActive || isZoomed) && e.pointerType === "touch") {
      return;
    }

    dragRef.current = {
      active: true,
      mode: isZoomed ? "pan" : e.shiftKey ? "orbit" : "fold",
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startAngle: targetAngle,
      startYaw: orbitYaw.get(),
      startPitch: orbitPitch.get(),
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (gestureActive && e.pointerType === "touch") {
      dragRef.current.active = false;
      return;
    }
    if (!dragRef.current.active) return;
    const moved = Math.hypot(
      e.clientX - dragRef.current.startX,
      e.clientY - dragRef.current.startY
    );
    const mode = dragRef.current.mode;
    const vx = dragRef.current.vx;
    dragRef.current.active = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (mode === "fold") {
      if (moved < 6) {
        onAngleChange(targetAngle < 90 ? 180 : 0);
      } else if (vx < -0.45) {
        onAngleChange(180);
      } else if (vx > 0.45) {
        onAngleChange(0);
      } else if (targetAngle <= 24) {
        onAngleChange(0);
      } else if (targetAngle >= 152) {
        onAngleChange(180);
      } else if (targetAngle >= 102 && targetAngle <= 128) {
        onAngleChange(115);
      }
    }
  };

  const handleStagePointerLeave = () => {
    setIsHovered(false);
    if (dragRef.current.active) return;
    tiltX.set(0);
    tiltY.set(0);
    setSheen((prev) => ({ ...prev, active: false }));
  };

  const handleBulbClick = (bulbId: string, index: number) => {
    onToggleBulb(bulbId, index);
    if (soundEnabled) {
      playBulbChime(index);
    }
  };

  const showClosedSeal = targetAngle < 14;
  const [sealCueFaded, setSealCueFaded] = useState(false);

  useEffect(() => {
    if (!showClosedSeal) return undefined;
    const resetId = window.setTimeout(() => setSealCueFaded(false), 0);
    const fadeId = window.setTimeout(() => setSealCueFaded(true), 3500);
    return () => {
      window.clearTimeout(resetId);
      window.clearTimeout(fadeId);
    };
  }, [showClosedSeal]);

  const envSpec = resolveEnvelopeSpec(
    theme,
    payload.envelopeThemeId,
    payload.envelopeColorHex,
    payload.waxSealColorHex,
  );
  const waxAppearance = buildWaxSealAppearance(envSpec.sealHex);
  const waxGlyph = resolveWaxSealGlyph(payload.waxSealIcon, payload.recipient);
  const sealVisuallyActive = !sealCueFaded || isHovered;

  return (
    <div
      ref={stageRef}
      data-fold-geometry="butterfly-hinge"
      data-fold-angle={Math.round(targetAngle)}
      data-card-render-scale={safeRenderScale.toFixed(2)}
      onPointerEnter={() => setIsHovered(true)}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      onPointerLeave={handleStagePointerLeave}
      onDoubleClick={isZoomed ? onResetZoom : undefined}
      className={`relative flex flex-1 min-h-full w-full items-center justify-center touch-none select-none ${
        isZoomed ? "cursor-move" : "cursor-grab active:cursor-grabbing"
      }`}
      style={{ perspective: `${Math.round(1800 * safeRenderScale)}px` }}
    >
      {/* Outer Orbit & Tilt Wrapper centered in viewport */}
      <motion.div
        style={{
          width: 0,
          height: panelHeight,
          transformStyle: "preserve-3d",
          scale: stageScale,
          z: stageZ,
          rotateX: outerPitchX,
          rotateY: outerYawY,
        }}
        className="relative"
      >
        {/* Unified Duo ambient & grounded contact shadow (zero shadow crossing the spine) */}
        <motion.div
          data-unified-card-shadow="true"
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: panelWidth,
            height: panelHeight,
            transformOrigin: "center center",
            x: -panelWidth / 2,
            y: shadowY,
            scaleX: shadowScaleX,
            z: -24,
          }}
          className="pointer-events-none"
        >
          <motion.div
            className="absolute -inset-x-4 -inset-y-2 rounded-[26px]"
            style={{
              background: "rgba(2, 5, 12, 0.65)",
              filter: "blur(26px)",
              opacity: ambientShadowOpacity,
            }}
          />
          <div
            className="absolute inset-x-1.5 inset-y-1 rounded-[18px]"
            style={{
              background: "rgba(2, 5, 12, 0.48)",
              filter: "blur(10px)",
            }}
          />
        </motion.div>

        {/* Auto-centered Center-Spine Butterfly Hinge Assembly */}
        <motion.div
          style={{
            width: 0,
            height: panelHeight,
            transformStyle: "preserve-3d",
            x: centerShiftX,
            rotateY: assemblyYaw,
          }}
          className="relative"
        >
          {/* LEFT HALF (Inside Left + Front Cover) */}
          <motion.div
            data-card-half="left"
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              width: panelWidth,
              height: panelHeight,
              transformOrigin: "right center",
              transformStyle: "preserve-3d",
              x: leftThicknessShift,
              rotateY: halfFold,
            }}
          >
            {/* Interior face: Inside Left */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "translateZ(0.6px)",
              }}
            >
              <CardInsideLeft
                theme={theme}
                payload={payload}
                playbackKey={playbackKey}
                hasPlayed={playbackKey > 0}
                reducedMotion={reducedMotion}
                foldCreaseOpacity={0}
              />
              {/* Duo directional leaf sheen + spring-driven spine valley AO */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-l-[18px]"
                style={{
                  opacity: leftSheenOpacity,
                  background:
                    "linear-gradient(105deg, rgba(255,252,244,0.65) 0%, rgba(255,255,255,0) 58%)",
                }}
              />
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 w-10"
                style={{
                  opacity: creaseValleyOpacity,
                  background:
                    "linear-gradient(to left, rgba(48, 34, 22, 0.85) 0%, rgba(48, 34, 22, 0.25) 38%, transparent 100%)",
                }}
              />
            </div>

            {/* Exterior face: Front Cover + tactile Wax Keepsake Seal */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg) translateZ(0.6px)",
              }}
            >
              <CardFront
                theme={theme}
                customCoverDataUrl={customCoverDataUrl}
                coverAdjustments={payload.coverAdjustments}
                coverText={payload.coverText}
                fontFamily={payload.fontFamily}
                customBulbs={customBulbs}
                litBulbs={litBulbs}
                onToggleBulb={handleBulbClick}
                sheenX={sheen.x}
                sheenY={sheen.y}
                sheenActive={sheen.active}
                reducedMotion={reducedMotion}
                recipient={payload.recipient}
                variantId={payload.variantId}
                stickers={payload.stickers}
                inStage
              />

              {/* Embossed Theme-Matched Wax Keepsake Tap Indicator */}
              <AnimatePresence>
                {showClosedSeal && (
                  <motion.button
                    type="button"
                    data-keepsake-seal="true"
                    data-seal-faded={sealVisuallyActive ? "false" : "true"}
                    aria-label="Unseal and open greeting card"
                    initial={{ opacity: 0, scale: 0.75 }}
                    animate={{
                      opacity: sealVisuallyActive ? 1 : 0,
                      scale: 1,
                    }}
                    exit={{ opacity: 0, scale: 0.55 }}
                    transition={
                      reducedMotion
                        ? { duration: 0.08 }
                        : {
                            opacity: { duration: sealVisuallyActive ? 0.25 : 0.7 },
                            scale: { type: "spring", stiffness: 260, damping: 20 },
                          }
                    }
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAngleChange(180);
                    }}
                    style={{ transform: "translateZ(6px)" }}
                    className="group absolute top-1/2 right-3 z-40 flex -translate-y-1/2 flex-row-reverse cursor-pointer items-center gap-1.5 focus:outline-none focus-visible:!opacity-100"
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border-2 text-xs font-bold shadow-[0_6px_16px_rgba(0,0,0,0.42)] transition-transform group-hover:scale-110 group-active:scale-95"
                      style={{
                        background: waxAppearance.background,
                        borderColor: waxAppearance.borderColor,
                        color: waxAppearance.textColor,
                      }}
                    >
                      {waxGlyph}
                    </span>
                    <span className="rounded-full border border-white/30 bg-white/88 px-2.5 py-1 text-[11px] font-semibold text-neutral-800 shadow-md backdrop-blur-md">
                      Open
                    </span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* RIGHT HALF (Inside Right + Back Cover) */}
          <motion.div
            data-card-half="right"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: panelWidth,
              height: panelHeight,
              transformOrigin: "left center",
              transformStyle: "preserve-3d",
              x: rightThicknessShift,
              rotateY: rightHalfFold,
            }}
          >
            {/* Interior face: Inside Right */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "translateZ(0.6px)",
              }}
            >
              <CardInsideRight
                theme={theme}
                payload={payload}
                playbackKey={playbackKey}
                hasPlayed={playbackKey > 0}
                reducedMotion={reducedMotion}
                foldCreaseOpacity={0}
              />
              {/* Covered leaf occlusion shade + spring-driven spine valley AO */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-r-[18px]"
                style={{
                  background: "rgba(18, 14, 10, 0.45)",
                  opacity: rightOcclusionOpacity,
                }}
              />
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-10"
                style={{
                  opacity: creaseValleyOpacity,
                  background:
                    "linear-gradient(to right, rgba(48, 34, 22, 0.85) 0%, rgba(48, 34, 22, 0.25) 38%, transparent 100%)",
                }}
              />
            </div>

            {/* Exterior face: Back Cover */}
            <div
              className="absolute inset-0"
              style={{
                backfaceVisibility: "hidden",
                WebkitBackfaceVisibility: "hidden",
                transform: "rotateY(180deg) translateZ(0.6px)",
              }}
            >
              <CardBack theme={theme} stickers={payload.stickers} inStage />
            </div>
          </motion.div>

          {/* Center Spine Micro-Specular Hairline */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-30 w-[1px]"
            style={{
              x: -0.5,
              z: 1,
              opacity: spineHairlineOpacity,
              background:
                "linear-gradient(to bottom, transparent 4%, rgba(160,135,105,0.45) 20%, rgba(255,255,255,0.65) 50%, rgba(160,135,105,0.45) 80%, transparent 96%)",
            }}
          />

          {/* Golden Fold Sparkle Burst when unsealing */}
          {playbackKey > 0 && !reducedMotion && (
            <div
              key={`sparkles-${playbackKey}`}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 z-50 w-0"
              style={{ transform: "translateZ(18px)" }}
            >
              {FOLD_SPARKLES.map((sp) => (
                <motion.span
                  key={sp.id}
                  initial={{ opacity: 0.95, x: 0, y: 0, scale: 0.5 }}
                  animate={{ opacity: 0, x: sp.dx, y: sp.dy, scale: 1.1 }}
                  transition={{ duration: 1.15, delay: sp.delay, ease: "easeOut" }}
                  style={{
                    position: "absolute",
                    top: `${sp.topPct}%`,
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
        </motion.div>
      </motion.div>
    </div>
  );
}
