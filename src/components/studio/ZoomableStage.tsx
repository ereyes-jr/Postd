"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

export interface StageTransform {
  scale: number;
  tx: number;
  ty: number;
}

interface ZoomableStageProps {
  transform: StageTransform;
  onChange: (next: StageTransform) => void;
  allowSingleFingerPan?: boolean;
  onGestureActiveChange?: (active: boolean) => void;
  onGestureStart?: () => void;
  onTwoFingerTap?: () => void;
  onThreeFingerTap?: () => void;
  onResetZoom?: () => void;
  allowUnzoomedOverflow?: boolean;
  clipOverflow?: boolean;
  smoothTransition?: boolean;
  committedScale?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

interface PinchSession {
  startTime: number;
  startDist: number;
  startMidX: number;
  startMidY: number;
  startScale: number;
  startTx: number;
  startTy: number;
}

interface MultiTapCandidate {
  startTime: number;
  maxFingers: number;
  movedTooFar: boolean;
  origins: Map<number, { x: number; y: number }>;
}

interface PanSession {
  touchId: number;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

/**
 * Holds back native dimension re-layout during active pinch/transitions so
 * gestures run at 60fps on GPU `scale()`, then commits to native `renderScale`
 * once idle so text and vector ink rasterize sharp at Retina DPI.
 */
export function useCommittedZoomScale(
  scale: number,
  gestureActive: boolean,
  settleDelayMs = 260,
): number {
  const [committedScale, setCommittedScale] = useState(scale);
  const wasGestureRef = useRef(false);

  useEffect(() => {
    if (gestureActive) {
      wasGestureRef.current = true;
      return;
    }
    if (wasGestureRef.current) {
      wasGestureRef.current = false;
      const id = window.setTimeout(() => setCommittedScale(scale), 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => setCommittedScale(scale), settleDelayMs);
    return () => window.clearTimeout(id);
  }, [scale, gestureActive, settleDelayMs]);

  return gestureActive ? committedScale : committedScale;
}

const isBrowserZoomed = (): boolean =>
  typeof window !== "undefined" && (window.visualViewport?.scale ?? 1) > 1.03;

type StylusAwareTouch = Touch & { touchType?: string };

function getDirectTouches(list: TouchList): Touch[] {
  const out: Touch[] = [];
  for (let i = 0; i < list.length; i++) {
    const t = list[i] as StylusAwareTouch;
    if (t.touchType !== "stylus") {
      out.push(t);
    }
  }
  return out;
}

/**
 * Wraps the inside pages stage to provide Safari iPadOS / touch multi-finger
 * pinch-to-zoom, two-finger panning, optional single-finger pan when palm
 * rejection is active, and trackpad/Ctrl+wheel zoom without shifting Apple Pencil
 * or getting stuck after stylus strokes.
 */
export function ZoomableStage({
  transform,
  onChange,
  allowSingleFingerPan = false,
  onGestureActiveChange,
  onGestureStart,
  onTwoFingerTap,
  onThreeFingerTap,
  onResetZoom,
  allowUnzoomedOverflow = false,
  clipOverflow = true,
  smoothTransition = false,
  committedScale = 1,
  className = "",
  style,
  children,
}: ZoomableStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const transformRef = useRef<StageTransform>(transform);
  const allowSingleFingerPanRef = useRef(allowSingleFingerPan);
  const onChangeRef = useRef(onChange);
  const onGestureActiveChangeRef = useRef(onGestureActiveChange);
  const onGestureStartRef = useRef(onGestureStart);
  const onTwoFingerTapRef = useRef(onTwoFingerTap);
  const onThreeFingerTapRef = useRef(onThreeFingerTap);
  const onResetZoomRef = useRef(onResetZoom);

  const pinchRef = useRef<PinchSession | null>(null);
  const panRef = useRef<PanSession | null>(null);
  const tapCandidateRef = useRef<MultiTapCandidate | null>(null);
  const lastSingleTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const gestureActiveRef = useRef(false);
  const [browserZoomed, setBrowserZoomed] = useState(false);

  useEffect(() => {
    const sync = () => {
      const zoomed = isBrowserZoomed();
      setBrowserZoomed((prev) => (prev === zoomed ? prev : zoomed));
    };
    sync();
    const vv = window.visualViewport;
    if (!vv) return undefined;
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);

  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  useEffect(() => {
    allowSingleFingerPanRef.current = allowSingleFingerPan;
  }, [allowSingleFingerPan]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    onGestureActiveChangeRef.current = onGestureActiveChange;
  }, [onGestureActiveChange]);

  useEffect(() => {
    onGestureStartRef.current = onGestureStart;
  }, [onGestureStart]);

  useEffect(() => {
    onTwoFingerTapRef.current = onTwoFingerTap;
  }, [onTwoFingerTap]);

  useEffect(() => {
    onThreeFingerTapRef.current = onThreeFingerTap;
  }, [onThreeFingerTap]);

  useEffect(() => {
    onResetZoomRef.current = onResetZoom;
  }, [onResetZoom]);

  const clampTransform = (scale: number, tx: number, ty: number): StageTransform => {
    const clampedScale = Math.round(Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale)) * 1000) / 1000;
    if (clampedScale <= 1.02) {
      return { scale: 1, tx: 0, ty: 0 };
    }
    const rect = stageRef.current?.getBoundingClientRect();
    const maxTx = rect ? rect.width * 0.65 * clampedScale : 900;
    const maxTy = rect ? rect.height * 0.65 * clampedScale : 900;
    return {
      scale: clampedScale,
      tx: Math.max(-maxTx, Math.min(maxTx, tx)),
      ty: Math.max(-maxTy, Math.min(maxTy, ty)),
    };
  };

  const resetAllGestures = () => {
    pinchRef.current = null;
    panRef.current = null;
    tapCandidateRef.current = null;
    if (gestureActiveRef.current) {
      gestureActiveRef.current = false;
      onGestureActiveChangeRef.current?.(false);
    }
  };

  // Native capture-phase hardware TouchEvent handling synced to `e.touches` truth
  // plus Safari WebKit gesture blocking and trackpad Ctrl+wheel zoom.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const setActive = (active: boolean) => {
      if (gestureActiveRef.current === active) return;
      gestureActiveRef.current = active;
      onGestureActiveChangeRef.current?.(active);
    };

    const startPinchFromTouches = (direct: Touch[]) => {
      const p0 = direct[0];
      const p1 = direct[1];
      const startDist = Math.max(10, Math.hypot(p1.clientX - p0.clientX, p1.clientY - p0.clientY));
      const curr = transformRef.current;
      panRef.current = null;
      pinchRef.current = {
        startTime: performance.now(),
        startDist,
        startMidX: (p0.clientX + p1.clientX) / 2,
        startMidY: (p0.clientY + p1.clientY) / 2,
        startScale: curr.scale,
        startTx: curr.tx,
        startTy: curr.ty,
      };
      onGestureStartRef.current?.();
      setActive(true);
    };

    const handleTouchStartCapture = (e: TouchEvent) => {
      const direct = getDirectTouches(e.touches);
      if (direct.length === 0) {
        // Stylus-only touch: guarantee no residual touch pan/pinch survives
        panRef.current = null;
        pinchRef.current = null;
        setActive(false);
        return;
      }

      if (!tapCandidateRef.current) {
        tapCandidateRef.current = {
          startTime: performance.now(),
          maxFingers: direct.length,
          movedTooFar: false,
          origins: new Map(
            direct.map((t) => [t.identifier, { x: t.clientX, y: t.clientY }]),
          ),
        };
      } else {
        tapCandidateRef.current.maxFingers = Math.max(
          tapCandidateRef.current.maxFingers,
          direct.length,
        );
        for (const t of direct) {
          if (!tapCandidateRef.current.origins.has(t.identifier)) {
            tapCandidateRef.current.origins.set(t.identifier, {
              x: t.clientX,
              y: t.clientY,
            });
          }
        }
      }

      if (direct.length >= 2) {
        if (isBrowserZoomed() && transformRef.current.scale <= 1.02) {
          onGestureStartRef.current?.();
          setActive(true);
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        startPinchFromTouches(direct);
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      if (
        allowSingleFingerPanRef.current &&
        transformRef.current.scale > 1.02 &&
        !targetEl?.closest("button, input, textarea, [data-placed-sticker]")
      ) {
        const finger = direct[0];
        panRef.current = {
          touchId: finger.identifier,
          startX: finger.clientX,
          startY: finger.clientY,
          startTx: transformRef.current.tx,
          startTy: transformRef.current.ty,
        };
      }
    };

    const handleTouchMoveCapture = (e: TouchEvent) => {
      const direct = getDirectTouches(e.touches);
      if (direct.length === 0) return;

      if (tapCandidateRef.current && !tapCandidateRef.current.movedTooFar) {
        for (const t of direct) {
          const origin = tapCandidateRef.current.origins.get(t.identifier);
          if (origin && Math.hypot(t.clientX - origin.x, t.clientY - origin.y) > 16) {
            tapCandidateRef.current.movedTooFar = true;
            break;
          }
        }
      }

      if (direct.length >= 2) {
        if (isBrowserZoomed() && transformRef.current.scale <= 1.02) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (!pinchRef.current) {
          startPinchFromTouches(direct);
          return;
        }
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const p0 = direct[0];
        const p1 = direct[1];
        const dist = Math.max(10, Math.hypot(p1.clientX - p0.clientX, p1.clientY - p0.clientY));
        const midX = (p0.clientX + p1.clientX) / 2;
        const midY = (p0.clientY + p1.clientY) / 2;
        const pinch = pinchRef.current;
        const nextScale = Math.max(
          MIN_SCALE,
          Math.min(MAX_SCALE, pinch.startScale * (dist / pinch.startDist)),
        );
        const localX = (pinch.startMidX - cx - pinch.startTx) / pinch.startScale;
        const localY = (pinch.startMidY - cy - pinch.startTy) / pinch.startScale;
        const nextTx = midX - cx - localX * nextScale;
        const nextTy = midY - cy - localY * nextScale;
        onChangeRef.current(clampTransform(nextScale, nextTx, nextTy));
        return;
      }

      const pan = panRef.current;
      if (pan && direct.length === 1 && direct[0].identifier === pan.touchId) {
        e.preventDefault();
        e.stopPropagation();
        const finger = direct[0];
        onChangeRef.current(
          clampTransform(
            transformRef.current.scale,
            pan.startTx + (finger.clientX - pan.startX),
            pan.startTy + (finger.clientY - pan.startY),
          ),
        );
      }
    };

    const handleTouchEndCapture = (e: TouchEvent) => {
      const direct = getDirectTouches(e.touches);

      if (e.type === "touchcancel" && tapCandidateRef.current) {
        tapCandidateRef.current.movedTooFar = true;
      }

      if (direct.length < 2) {
        const pinch = pinchRef.current;
        pinchRef.current = null;
        if (
          pinch &&
          performance.now() - pinch.startTime < 240 &&
          transformRef.current.scale < pinch.startScale * 0.78 &&
          transformRef.current.scale > 1
        ) {
          onChangeRef.current({ scale: 1, tx: 0, ty: 0 });
          onResetZoomRef.current?.();
        }
      }

      if (direct.length === 1) {
        if (allowSingleFingerPanRef.current && transformRef.current.scale > 1.02) {
          const finger = direct[0];
          panRef.current = {
            touchId: finger.identifier,
            startX: finger.clientX,
            startY: finger.clientY,
            startTx: transformRef.current.tx,
            startTy: transformRef.current.ty,
          };
        } else {
          panRef.current = null;
        }
        return;
      }

      if (direct.length === 0) {
        pinchRef.current = null;
        panRef.current = null;
        setActive(false);

        const tap = tapCandidateRef.current;
        tapCandidateRef.current = null;
        if (tap && !tap.movedTooFar && performance.now() - tap.startTime <= 320) {
          if (tap.maxFingers === 2) {
            onTwoFingerTapRef.current?.();
          } else if (tap.maxFingers === 3) {
            onThreeFingerTapRef.current?.();
          } else if (
            tap.maxFingers === 1 &&
            allowSingleFingerPanRef.current &&
            transformRef.current.scale > 1.05 &&
            !(e.target as HTMLElement | null)?.closest(
              "button, input, textarea, [data-placed-sticker]",
            )
          ) {
            const changed = e.changedTouches[0];
            if (!changed) return;
            const now = performance.now();
            const prev = lastSingleTapRef.current;
            if (
              prev &&
              now - prev.time <= 300 &&
              Math.hypot(changed.clientX - prev.x, changed.clientY - prev.y) <= 28
            ) {
              lastSingleTapRef.current = null;
              onChangeRef.current({ scale: 1, tx: 0, ty: 0 });
              onResetZoomRef.current?.();
            } else {
              lastSingleTapRef.current = {
                time: now,
                x: changed.clientX,
                y: changed.clientY,
              };
            }
          }
        }
      }
    };

    const handleGesture = (e: Event) => {
      if (isBrowserZoomed() && transformRef.current.scale <= 1.02) {
        return;
      }
      e.preventDefault();
    };

    const handleWindowBlur = () => {
      pinchRef.current = null;
      panRef.current = null;
      tapCandidateRef.current = null;
      setActive(false);
    };

    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const curr = transformRef.current;
      const factor = Math.exp(-e.deltaY * 0.004);
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, curr.scale * factor));
      if (nextScale <= 1.02) {
        onChangeRef.current({ scale: 1, tx: 0, ty: 0 });
        return;
      }
      const localX = (e.clientX - cx - curr.tx) / curr.scale;
      const localY = (e.clientY - cy - curr.ty) / curr.scale;
      const nextTx = e.clientX - cx - localX * nextScale;
      const nextTy = e.clientY - cy - localY * nextScale;
      const maxTx = rect.width * 0.65 * nextScale;
      const maxTy = rect.height * 0.65 * nextScale;
      onChangeRef.current({
        scale: Math.round(nextScale * 1000) / 1000,
        tx: Math.max(-maxTx, Math.min(maxTx, nextTx)),
        ty: Math.max(-maxTy, Math.min(maxTy, nextTy)),
      });
    };

    el.addEventListener("touchstart", handleTouchStartCapture, { capture: true, passive: false });
    el.addEventListener("touchmove", handleTouchMoveCapture, { capture: true, passive: false });
    el.addEventListener("touchend", handleTouchEndCapture, { capture: true, passive: false });
    el.addEventListener("touchcancel", handleTouchEndCapture, { capture: true, passive: false });
    el.addEventListener("gesturestart", handleGesture, { passive: false });
    el.addEventListener("gesturechange", handleGesture, { passive: false });
    el.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      el.removeEventListener("touchstart", handleTouchStartCapture, { capture: true });
      el.removeEventListener("touchmove", handleTouchMoveCapture, { capture: true });
      el.removeEventListener("touchend", handleTouchEndCapture, { capture: true });
      el.removeEventListener("touchcancel", handleTouchEndCapture, { capture: true });
      el.removeEventListener("gesturestart", handleGesture);
      el.removeEventListener("gesturechange", handleGesture);
      el.removeEventListener("wheel", handleWheel);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, []);

  const handlePointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    // Switching back to stylus/Apple Pencil guarantees no stale pan/pinch state survives
    if (e.pointerType === "pen") {
      resetAllGestures();
    }
  };

  const safeCommitted = Math.max(0.25, committedScale);
  const residualScale = transform.scale / safeCommitted;
  const hasResidualScale = Math.abs(residualScale - 1) > 0.001;
  const hasOffset = Math.abs(transform.tx) > 0.01 || Math.abs(transform.ty) > 0.01;
  const transformCss = !hasResidualScale && !hasOffset
    ? undefined
    : hasResidualScale
      ? `translate(${transform.tx}px, ${transform.ty}px) scale(${residualScale})`
      : `translate(${transform.tx}px, ${transform.ty}px)`;

  return (
    <div
      ref={stageRef}
      data-zoomable-stage="true"
      onPointerDownCapture={handlePointerDownCapture}
      className={`relative flex w-full items-center justify-center ${
        !clipOverflow || (allowUnzoomedOverflow && transform.scale <= 1.02)
          ? "overflow-visible"
          : "overflow-hidden"
      } ${className}`}
      style={{
        ...style,
        touchAction: browserZoomed && transform.scale <= 1.02 ? "pinch-zoom pan-x pan-y" : "none",
      }}
    >
      <div
        data-zoomable-inner="true"
        className="flex h-full w-full items-center justify-center"
        style={{
          transform: transformCss,
          transformOrigin: "center center",
          transition:
            smoothTransition && hasResidualScale
              ? "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)"
              : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}
