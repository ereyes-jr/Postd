"use client";

import {
  useEffect,
  useRef,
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
  pointerId: number;
  startX: number;
  startY: number;
  startTx: number;
  startTy: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

/**
 * Wraps the inside pages stage to provide Safari iPadOS multi-touch
 * pinch-to-zoom, two-finger panning, optional single-finger pan when palm
 * rejection is active, and trackpad/Ctrl+wheel zoom without shifting Apple Pencil
 * or mouse drawing coordinates.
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
  className = "",
  style,
  children,
}: ZoomableStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const transformRef = useRef<StageTransform>(transform);
  const onChangeRef = useRef(onChange);
  const touchPointsRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<PinchSession | null>(null);
  const panRef = useRef<PanSession | null>(null);
  const tapCandidateRef = useRef<MultiTapCandidate | null>(null);
  const lastSingleTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const gestureActiveRef = useRef(false);

  useEffect(() => {
    transformRef.current = transform;
  }, [transform]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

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

  const setGestureActive = (active: boolean) => {
    if (gestureActiveRef.current === active) return;
    gestureActiveRef.current = active;
    onGestureActiveChange?.(active);
  };

  // Prevent browser-level Safari pinch-zoom and handle trackpad/Ctrl+wheel zoom
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const handleGesture = (e: Event) => {
      e.preventDefault();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
      }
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

    el.addEventListener("gesturestart", handleGesture, { passive: false });
    el.addEventListener("gesturechange", handleGesture, { passive: false });
    el.addEventListener("touchmove", handleTouchMove, { passive: false });
    el.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      el.removeEventListener("gesturestart", handleGesture);
      el.removeEventListener("gesturechange", handleGesture);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("wheel", handleWheel);
    };
  }, []);

  const handlePointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;

    touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (touchPointsRef.current.size === 1) {
      tapCandidateRef.current = {
        startTime: performance.now(),
        maxFingers: 1,
        movedTooFar: false,
        origins: new Map([[e.pointerId, { x: e.clientX, y: e.clientY }]]),
      };
    } else if (tapCandidateRef.current) {
      tapCandidateRef.current.maxFingers = Math.max(
        tapCandidateRef.current.maxFingers,
        touchPointsRef.current.size,
      );
      tapCandidateRef.current.origins.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (touchPointsRef.current.size >= 2) {
      panRef.current = null;
      const pts = Array.from(touchPointsRef.current.values());
      const p0 = pts[0];
      const p1 = pts[1];
      const startDist = Math.max(10, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const curr = transformRef.current;
      pinchRef.current = {
        startTime: performance.now(),
        startDist,
        startMidX: (p0.x + p1.x) / 2,
        startMidY: (p0.y + p1.y) / 2,
        startScale: curr.scale,
        startTx: curr.tx,
        startTy: curr.ty,
      };
      onGestureStart?.();
      setGestureActive(true);
      e.stopPropagation();
      return;
    }

    if (
      allowSingleFingerPan &&
      transformRef.current.scale > 1.02 &&
      !(e.target as HTMLElement | null)?.closest("button, input, textarea, [data-placed-sticker]")
    ) {
      panRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTx: transformRef.current.tx,
        startTy: transformRef.current.ty,
      };
    }
  };

  const handlePointerMoveCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;

    if (touchPointsRef.current.has(e.pointerId)) {
      touchPointsRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (tapCandidateRef.current && !tapCandidateRef.current.movedTooFar) {
      const origin = tapCandidateRef.current.origins.get(e.pointerId);
      if (origin && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 16) {
        tapCandidateRef.current.movedTooFar = true;
      }
    }

    if (touchPointsRef.current.size >= 2 && pinchRef.current) {
      e.preventDefault();
      e.stopPropagation();
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const pts = Array.from(touchPointsRef.current.values());
      const p0 = pts[0];
      const p1 = pts[1];
      const dist = Math.max(10, Math.hypot(p1.x - p0.x, p1.y - p0.y));
      const midX = (p0.x + p1.x) / 2;
      const midY = (p0.y + p1.y) / 2;
      const pinch = pinchRef.current;
      const nextScale = Math.max(
        MIN_SCALE,
        Math.min(MAX_SCALE, pinch.startScale * (dist / pinch.startDist)),
      );
      const localX = (pinch.startMidX - cx - pinch.startTx) / pinch.startScale;
      const localY = (pinch.startMidY - cy - pinch.startTy) / pinch.startScale;
      const nextTx = midX - cx - localX * nextScale;
      const nextTy = midY - cy - localY * nextScale;
      onChange(clampTransform(nextScale, nextTx, nextTy));
      return;
    }

    const pan = panRef.current;
    if (pan && pan.pointerId === e.pointerId) {
      e.preventDefault();
      e.stopPropagation();
      onChange(
        clampTransform(
          transformRef.current.scale,
          pan.startTx + (e.clientX - pan.startX),
          pan.startTy + (e.clientY - pan.startY),
        ),
      );
    }
  };

  const handlePointerEndCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch") return;

    if (e.type === "pointercancel" && tapCandidateRef.current) {
      tapCandidateRef.current.movedTooFar = true;
    }

    touchPointsRef.current.delete(e.pointerId);
    if (panRef.current?.pointerId === e.pointerId) {
      panRef.current = null;
    }
    if (touchPointsRef.current.size < 2) {
      const pinch = pinchRef.current;
      pinchRef.current = null;
      if (
        pinch &&
        performance.now() - pinch.startTime < 240 &&
        transformRef.current.scale < pinch.startScale * 0.78 &&
        transformRef.current.scale > 1
      ) {
        onChange({ scale: 1, tx: 0, ty: 0 });
        onResetZoom?.();
      }
    }
    if (touchPointsRef.current.size === 0) {
      setGestureActive(false);
      const tap = tapCandidateRef.current;
      tapCandidateRef.current = null;
      if (tap && !tap.movedTooFar && performance.now() - tap.startTime <= 320) {
        if (tap.maxFingers === 2) {
          onTwoFingerTap?.();
        } else if (tap.maxFingers === 3) {
          onThreeFingerTap?.();
        } else if (
          tap.maxFingers === 1 &&
          allowSingleFingerPan &&
          transformRef.current.scale > 1.05 &&
          !(e.target as HTMLElement | null)?.closest("button, input, textarea, [data-placed-sticker]")
        ) {
          const now = performance.now();
          const prev = lastSingleTapRef.current;
          if (
            prev &&
            now - prev.time <= 300 &&
            Math.hypot(e.clientX - prev.x, e.clientY - prev.y) <= 28
          ) {
            lastSingleTapRef.current = null;
            onChange({ scale: 1, tx: 0, ty: 0 });
            onResetZoom?.();
          } else {
            lastSingleTapRef.current = { time: now, x: e.clientX, y: e.clientY };
          }
        }
      }
    }
  };

  return (
    <div
      ref={stageRef}
      data-zoomable-stage="true"
      onPointerDownCapture={handlePointerDownCapture}
      onPointerMoveCapture={handlePointerMoveCapture}
      onPointerUpCapture={handlePointerEndCapture}
      onPointerCancelCapture={handlePointerEndCapture}
      className={`relative flex w-full items-center justify-center overflow-hidden ${className}`}
      style={{ ...style, touchAction: "none" }}
    >
      <div
        className="flex h-full w-full items-center justify-center"
        style={{
          transform:
            transform.scale === 1 && transform.tx === 0 && transform.ty === 0
              ? undefined
              : `translate(${transform.tx}px, ${transform.ty}px) scale(${transform.scale})`,
          transformOrigin: "center center",
        }}
      >
        {children}
      </div>
    </div>
  );
}
