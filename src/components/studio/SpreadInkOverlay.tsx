"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  type InkStroke,
  type InkTool,
  type StrokePoint,
} from "@/lib/cardState";
import {
  type EraserKind,
  erasePathFromStrokes,
  getStrokeOpacity,
  strokeHitsCircle,
  strokeToSvgPath,
} from "@/lib/ink";

interface SpreadInkOverlayProps {
  leftStrokes: InkStroke[];
  rightStrokes: InkStroke[];
  inkColor: string;
  brushSize: number;
  inkTool: InkTool;
  eraserMode: boolean;
  eraserKind: EraserKind;
  palmRejection: boolean;
  disabled?: boolean;
  gestureActive?: boolean;
  registerCancelTouch?: (fn: () => void) => () => void;
  onPenDetected?: () => void;
  onActivateSide: (side: "left" | "right") => void;
  onCommitSpreadStroke: (stroke: InkStroke) => void;
  onEraseSpreadStrokes: (
    nextLeft: InkStroke[],
    nextRight: InkStroke[],
    recordUndoSnapshot: boolean,
  ) => void;
}

const SPREAD_WIDTH = CARD_VIEWBOX_WIDTH * 2;

function computeEffectivePressure(
  tool: InkTool,
  basePressure: number,
  tiltX: number,
  tiltY: number,
  twist: number,
  strokeAngle: number,
  hasTravelAngle: boolean,
): number {
  const tiltDeg = Math.hypot(tiltX, tiltY);
  const tiltMag = Math.min(1, tiltDeg / 70);
  const nibAngle =
    twist > 0
      ? (twist * Math.PI) / 180
      : tiltMag > 0.12
        ? Math.atan2(tiltY, tiltX)
        : Math.PI / 5;

  switch (tool) {
    case "calligraphy": {
      const dirFactor = hasTravelAngle
        ? 0.28 + 0.88 * Math.abs(Math.sin(strokeAngle - nibAngle))
        : 0.72;
      const p = Math.max(0.18, basePressure * 1.08) * dirFactor;
      return Math.round(Math.max(0.12, Math.min(1.45, p)) * 100) / 100;
    }
    case "pencil": {
      const shadeBoost = tiltDeg > 20 ? 1 + ((tiltDeg - 20) / 50) * 0.9 : 1;
      const p = (0.32 + basePressure * 0.55) * shadeBoost;
      return Math.round(Math.max(0.12, Math.min(1.85, p)) * 100) / 100;
    }
    case "marker": {
      const p = 0.86 + basePressure * 0.24 + tiltMag * 0.25;
      return Math.round(Math.max(0.45, Math.min(1.38, p)) * 100) / 100;
    }
    case "fountain":
    default:
      return Math.round(Math.max(0.1, Math.min(1.08, basePressure)) * 100) / 100;
  }
}

export function SpreadInkOverlay({
  leftStrokes,
  rightStrokes,
  inkColor,
  brushSize,
  inkTool,
  eraserMode,
  eraserKind,
  palmRejection,
  disabled = false,
  gestureActive = false,
  registerCancelTouch,
  onPenDetected,
  onActivateSide,
  onCommitSpreadStroke,
  onEraseSpreadStrokes,
}: SpreadInkOverlayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const livePathRef = useRef<SVGPathElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const activePointerTypeRef = useRef<string | null>(null);
  const erasingPointerId = useRef<number | null>(null);
  const lastErasePtRef = useRef<{ x: number; y: number } | null>(null);
  const didPixelEraseRef = useRef(false);
  const pointsRef = useRef<StrokePoint[]>([]);
  const activeMetaRef = useRef<{
    id: string;
    color: string;
    size: number;
    tool: InkTool;
  } | null>(null);

  const leftRef = useRef(leftStrokes);
  const rightRef = useRef(rightStrokes);
  useEffect(() => {
    leftRef.current = leftStrokes;
    rightRef.current = rightStrokes;
  }, [leftStrokes, rightStrokes]);

  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(
    null,
  );

  const eraserRadius =
    eraserKind === "pixel"
      ? Math.max(6, brushSize * 2.1)
      : Math.max(10, brushSize * 2.0);

  const clearLiveDom = () => {
    activeMetaRef.current = null;
    if (livePathRef.current) {
      livePathRef.current.setAttribute("d", "");
    }
  };

  const paintLiveDom = () => {
    const meta = activeMetaRef.current;
    const pathEl = livePathRef.current;
    if (!meta || !pathEl) return;
    const pts = pointsRef.current;
    if (pts.length === 0) {
      pathEl.setAttribute("d", "");
      return;
    }
    const d = strokeToSvgPath({
      id: meta.id,
      color: meta.color,
      size: meta.size,
      tool: meta.tool,
      points: pts,
    });
    pathEl.setAttribute("d", d);
    pathEl.setAttribute("fill", meta.color);
    pathEl.setAttribute("fill-opacity", String(getStrokeOpacity(meta.tool)));
  };

  useEffect(() => {
    if (!registerCancelTouch) return undefined;
    return registerCancelTouch(() => {
      if (activePointerTypeRef.current === "touch") {
        const svg = svgRef.current;
        for (const id of [activePointerId.current, erasingPointerId.current]) {
          if (svg && id !== null) {
            try {
              if (svg.hasPointerCapture(id)) svg.releasePointerCapture(id);
            } catch {
              // Ignore already-released pointers
            }
          }
        }
        activePointerId.current = null;
        erasingPointerId.current = null;
        activePointerTypeRef.current = null;
        pointsRef.current = [];
        lastErasePtRef.current = null;
        didPixelEraseRef.current = false;
        clearLiveDom();
        setEraserCursor(null);
      }
    });
  }, [registerCancelTouch]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || disabled) return undefined;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.03) {
        e.preventDefault();
      }
    };
    svg.addEventListener("touchstart", handleTouchStart, { passive: false });
    return () => {
      svg.removeEventListener("touchstart", handleTouchStart);
    };
  }, [disabled]);

  const toSpreadCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(
      Math.max(1, rect.width) / SPREAD_WIDTH,
      Math.max(1, rect.height) / CARD_VIEWBOX_HEIGHT,
    );
    const offsetX = (rect.width - SPREAD_WIDTH * scale) / 2;
    const offsetY = (rect.height - CARD_VIEWBOX_HEIGHT * scale) / 2;
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.round(Math.max(0, Math.min(SPREAD_WIDTH, x)) * 100) / 100,
      y: Math.round(Math.max(0, Math.min(CARD_VIEWBOX_HEIGHT, y)) * 100) / 100,
    };
  };

  const eventToPoint = (
    ev: {
      clientX: number;
      clientY: number;
      pressure?: number;
      tiltX?: number;
      tiltY?: number;
      twist?: number;
    },
    prev?: StrokePoint,
  ): StrokePoint => {
    const { x, y } = toSpreadCoords(ev.clientX, ev.clientY);
    const rawPressure =
      typeof ev.pressure === "number" && ev.pressure > 0 ? ev.pressure : 0.5;
    const tiltX = typeof ev.tiltX === "number" ? ev.tiltX : 0;
    const tiltY = typeof ev.tiltY === "number" ? ev.tiltY : 0;
    const twist = typeof ev.twist === "number" ? ev.twist : 0;
    const dx = prev ? x - prev.x : 0;
    const dy = prev ? y - prev.y : 0;
    const hasTravelAngle = Boolean(prev && Math.hypot(dx, dy) > 0.6);
    const strokeAngle = hasTravelAngle ? Math.atan2(dy, dx) : 0;

    return {
      x,
      y,
      p: computeEffectivePressure(
        inkTool,
        rawPressure,
        tiltX,
        tiltY,
        twist,
        strokeAngle,
        hasTravelAngle,
      ),
    };
  };

  const tryEraseAt = (clientX: number, clientY: number, isStart: boolean) => {
    const curL = leftRef.current;
    const curR = rightRef.current;
    if (curL.length === 0 && curR.length === 0) return;

    const { x, y } = toSpreadCoords(clientX, clientY);
    const prev = isStart || !lastErasePtRef.current ? { x, y } : lastErasePtRef.current;
    lastErasePtRef.current = { x, y };

    if (eraserKind === "pixel") {
      const resL = erasePathFromStrokes(curL, prev.x, prev.y, x, y, eraserRadius);
      const resR = erasePathFromStrokes(
        curR,
        prev.x - CARD_VIEWBOX_WIDTH,
        prev.y,
        x - CARD_VIEWBOX_WIDTH,
        y,
        eraserRadius,
      );
      if (resL.changed || resR.changed) {
        leftRef.current = resL.strokes;
        rightRef.current = resR.strokes;
        onEraseSpreadStrokes(resL.strokes, resR.strokes, !didPixelEraseRef.current);
        didPixelEraseRef.current = true;
      }
      return;
    }

    const nextL = curL.filter((s) => !strokeHitsCircle(s, x, y, eraserRadius));
    const nextR = curR.filter(
      (s) => !strokeHitsCircle(s, x - CARD_VIEWBOX_WIDTH, y, eraserRadius),
    );
    if (nextL.length !== curL.length || nextR.length !== curR.length) {
      leftRef.current = nextL;
      rightRef.current = nextR;
      onEraseSpreadStrokes(nextL, nextR, true);
    }
  };

  const pickCoalescedOrNative = (native: PointerEvent): PointerEvent[] => {
    const coalesced =
      typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : null;
    if (!coalesced || coalesced.length === 0) return [native];
    const allValid = coalesced.every(
      (ev) =>
        Number.isFinite(ev.clientX) &&
        Number.isFinite(ev.clientY) &&
        !(ev.clientX === 0 && ev.clientY === 0),
    );
    if (!allValid) return [native];
    const last = coalesced[coalesced.length - 1];
    if (Math.hypot(last.clientX - native.clientX, last.clientY - native.clientY) > 14) {
      return [native];
    }
    return coalesced;
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (disabled || gestureActive) return;
    if (e.pointerType === "pen") {
      onPenDetected?.();
    } else if (palmRejection && e.pointerType === "touch") {
      return;
    }

    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    e.currentTarget.setPointerCapture(e.pointerId);
    const native = e.nativeEvent as PointerEvent & { twist?: number };
    const coords = toSpreadCoords(native.clientX, native.clientY);
    onActivateSide(coords.x <= CARD_VIEWBOX_WIDTH ? "left" : "right");

    if (eraserMode) {
      erasingPointerId.current = e.pointerId;
      activePointerTypeRef.current = e.pointerType;
      didPixelEraseRef.current = false;
      setEraserCursor(coords);
      tryEraseAt(native.clientX, native.clientY, true);
      return;
    }

    activePointerId.current = e.pointerId;
    activePointerTypeRef.current = e.pointerType;
    const pt = eventToPoint(native);
    pointsRef.current = [pt];
    activeMetaRef.current = {
      id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: inkColor,
      size: brushSize,
      tool: inkTool,
    };
    paintLiveDom();
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (disabled || gestureActive) return;
    if (eraserMode && erasingPointerId.current === e.pointerId) {
      e.preventDefault();
      setEraserCursor(toSpreadCoords(e.clientX, e.clientY));
      tryEraseAt(e.clientX, e.clientY, false);
      return;
    }
    if (activePointerId.current !== e.pointerId || !activeMetaRef.current) return;
    e.preventDefault();

    const native = e.nativeEvent;
    const events = pickCoalescedOrNative(native);

    let changed = false;
    for (const ev of events) {
      const last = pointsRef.current[pointsRef.current.length - 1];
      const nextPt = eventToPoint(ev as PointerEvent & { twist?: number }, last);
      if (
        !last ||
        Math.hypot(nextPt.x - last.x, nextPt.y - last.y) >= 0.35
      ) {
        pointsRef.current.push(nextPt);
        changed = true;
      }
    }
    if (changed) {
      paintLiveDom();
    }
  };

  const finishStroke = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (eraserMode && erasingPointerId.current === e.pointerId) {
      erasingPointerId.current = null;
      activePointerTypeRef.current = null;
      lastErasePtRef.current = null;
      didPixelEraseRef.current = false;
      setEraserCursor(null);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      return;
    }

    if (activePointerId.current !== e.pointerId || !activeMetaRef.current) return;
    const meta = activeMetaRef.current;
    const pts = [...pointsRef.current];
    activePointerId.current = null;
    activePointerTypeRef.current = null;
    pointsRef.current = [];
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    clearLiveDom();

    if (pts.length > 0) {
      const normalizedPts =
        pts.length === 1
          ? [pts[0], { x: pts[0].x + 0.35, y: pts[0].y + 0.35, p: pts[0].p }]
          : pts;
      onCommitSpreadStroke({
        id: meta.id,
        color: meta.color,
        size: meta.size,
        tool: meta.tool,
        points: normalizedPts,
      });
    }
  };

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SPREAD_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishStroke}
      onPointerCancel={finishStroke}
      onContextMenu={(e) => e.preventDefault()}
      data-spread-ink-overlay="true"
      style={{ touchAction: disabled ? "manipulation" : "none" }}
      className={`absolute inset-0 z-20 h-full w-full overflow-hidden select-none ${
        disabled ? "pointer-events-none" : "cursor-crosshair"
      }`}
    >
      <path
        ref={livePathRef}
        d=""
        fill={inkColor}
        fillOpacity={getStrokeOpacity(inkTool)}
      />
      {eraserMode && eraserCursor && (
        <circle
          cx={eraserCursor.x}
          cy={eraserCursor.y}
          r={eraserRadius}
          fill="rgba(255,255,255,0.16)"
          stroke="rgba(15,23,42,0.72)"
          strokeWidth={1.3}
          strokeDasharray={eraserKind === "pixel" ? "3 2" : undefined}
          className="pointer-events-none"
        />
      )}
    </svg>
  );
}
