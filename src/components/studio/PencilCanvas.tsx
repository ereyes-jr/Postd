"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { CardTheme } from "@/themes/types";
import { parseAspectRatio } from "@/lib/themes";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  getCardFontStack,
  getCardTypographySizes,
  type CardPanelSide,
  type CardPayload,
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

export type GuideStyle = "lined" | "calligraphy" | "dots" | "off";

interface PencilCanvasProps {
  theme: CardTheme;
  payload: CardPayload;
  activeSide: CardPanelSide;
  inkColor: string;
  brushSize: number;
  inkTool: InkTool;
  selectMode?: boolean;
  textMode?: boolean;
  eraserMode: boolean;
  eraserKind?: EraserKind;
  palmRejection: boolean;
  guideStyle: GuideStyle;
  isActivePanel?: boolean;
  onActivatePanel?: () => void;
  onUpdatePayload?: (patch: Partial<CardPayload>) => void;
  onEnterTextMode?: () => void;
  compactSpread?: boolean;
  spreadJoined?: boolean;
  fillContainer?: boolean;
  gestureActive?: boolean;
  isStickerDropTarget?: boolean;
  registerCancelTouch?: (fn: () => void) => () => void;
  onCommitStroke: (side: CardPanelSide, stroke: InkStroke) => void;
  onEraseStroke?: (side: CardPanelSide, strokeId: string) => void;
  onReplaceStrokes?: (
    side: CardPanelSide,
    nextStrokes: InkStroke[],
    recordUndoSnapshot: boolean,
  ) => void;
  onPenDetected?: () => void;
  children?: ReactNode;
}

interface HoverNibState {
  x: number;
  y: number;
  tiltX: number;
  tiltY: number;
  tiltDeg: number;
  pressurePct: number;
  active: boolean;
}

const RULED_Y_ROWS = Array.from({ length: 13 }, (_, i) => 78 + i * 34);
const DOT_X_COLS = Array.from({ length: 15 }, (_, i) => 42 + i * 24);
const DOT_Y_ROWS = Array.from({ length: 20 }, (_, i) => 62 + i * 24);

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
      // Tilting Apple Pencil past ~20 degrees widens graphite shading naturally
      const shadeBoost = tiltDeg > 20 ? 1 + ((tiltDeg - 20) / 50) * 0.9 : 1;
      const p = (0.32 + basePressure * 0.55) * shadeBoost;
      return Math.round(Math.max(0.12, Math.min(1.85, p)) * 100) / 100;
    }
    case "marker": {
      const p = 0.86 + basePressure * 0.24 + tiltMag * 0.25;
      return Math.round(Math.max(0.45, Math.min(1.38, p)) * 100) / 100;
    }
    case "fountain":
    default: {
      return Math.round(Math.max(0.1, Math.min(1.08, basePressure)) * 100) / 100;
    }
  }
}

export function PencilCanvas({
  theme,
  payload,
  activeSide,
  inkColor,
  brushSize,
  inkTool,
  selectMode = false,
  textMode = false,
  eraserMode,
  eraserKind = "object",
  palmRejection,
  guideStyle,
  isActivePanel = true,
  onActivatePanel,
  onUpdatePayload,
  onEnterTextMode,
  compactSpread = false,
  spreadJoined = false,
  fillContainer = false,
  gestureActive = false,
  isStickerDropTarget = false,
  registerCancelTouch,
  onCommitStroke,
  onEraseStroke,
  onReplaceStrokes,
  onPenDetected,
  children,
}: PencilCanvasProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const panelClipId = `pencil-panel-clip-${uid}`;
  const svgRef = useRef<SVGSVGElement | null>(null);
  const livePathRef = useRef<SVGPathElement | null>(null);
  const activeStrokeMetaRef = useRef<{
    id: string;
    color: string;
    size: number;
    tool: InkTool;
  } | null>(null);
  const [hoverNib, setHoverNib] = useState<HoverNibState | null>(null);
  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(null);
  const [failedInsideAsset, setFailedInsideAsset] = useState<string | null>(null);
  const activePointerId = useRef<number | null>(null);
  const activePointerTypeRef = useRef<string | null>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const erasingPointerId = useRef<number | null>(null);
  const lastErasePtRef = useRef<{ x: number; y: number } | null>(null);
  const didPixelEraseRef = useRef(false);

  const strokes = activeSide === "left" ? payload.leftStrokes : payload.rightStrokes;
  const strokesRef = useRef<InkStroke[]>(strokes);
  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);

  const clearLiveStrokeDom = () => {
    activeStrokeMetaRef.current = null;
    if (livePathRef.current) {
      livePathRef.current.setAttribute("d", "");
    }
  };

  const paintLiveStrokeDom = () => {
    const meta = activeStrokeMetaRef.current;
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
        clearLiveStrokeDom();
        setEraserCursor(null);
      }
    });
  }, [registerCancelTouch]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || selectMode || textMode) return undefined;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
      }
    };
    svg.addEventListener("touchstart", handleTouchStart, { passive: false });
    return () => {
      svg.removeEventListener("touchstart", handleTouchStart);
    };
  }, [selectMode, textMode]);

  const eraserRadius =
    eraserKind === "pixel" ? Math.max(6, brushSize * 2.1) : Math.max(10, brushSize * 2.0);
  const motifMarkup = useMemo(() => theme.renderInsideRightMotifSvg(), [theme]);
  const insideAsset = theme.assets?.insideRight;
  const showInsideAsset = Boolean(insideAsset && failedInsideAsset !== insideAsset);

  const committedPaths = useMemo(
    () =>
      strokes.map((s) => ({
        id: s.id,
        color: s.color,
        opacity: getStrokeOpacity(s.tool),
        d: strokeToSvgPath(s),
      })),
    [strokes]
  );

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

  const toViewBoxCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(
      Math.max(1, rect.width) / CARD_VIEWBOX_WIDTH,
      Math.max(1, rect.height) / CARD_VIEWBOX_HEIGHT,
    );
    const offsetX = (rect.width - CARD_VIEWBOX_WIDTH * scale) / 2;
    const offsetY = (rect.height - CARD_VIEWBOX_HEIGHT * scale) / 2;
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.round(Math.max(0, Math.min(CARD_VIEWBOX_WIDTH, x)) * 100) / 100,
      y: Math.round(Math.max(0, Math.min(CARD_VIEWBOX_HEIGHT, y)) * 100) / 100,
    };
  };

  const eventToStrokePoint = (
    ev: {
      clientX: number;
      clientY: number;
      pressure?: number;
      tiltX?: number;
      tiltY?: number;
      twist?: number;
    },
    prevPoint?: StrokePoint,
  ): StrokePoint => {
    const { x, y } = toViewBoxCoords(ev.clientX, ev.clientY);
    const rawPressure =
      typeof ev.pressure === "number" && ev.pressure > 0 ? ev.pressure : 0.5;
    const tiltX = typeof ev.tiltX === "number" ? ev.tiltX : 0;
    const tiltY = typeof ev.tiltY === "number" ? ev.tiltY : 0;
    const twist = typeof ev.twist === "number" ? ev.twist : 0;

    const dx = prevPoint ? x - prevPoint.x : 0;
    const dy = prevPoint ? y - prevPoint.y : 0;
    const hasTravelAngle = Boolean(prevPoint && Math.hypot(dx, dy) > 0.6);
    const strokeAngle = hasTravelAngle ? Math.atan2(dy, dx) : 0;

    const p = computeEffectivePressure(
      inkTool,
      rawPressure,
      tiltX,
      tiltY,
      twist,
      strokeAngle,
      hasTravelAngle,
    );

    return { x, y, p };
  };

  const tryEraseAt = (clientX: number, clientY: number, isStart: boolean) => {
    const current = strokesRef.current;
    if (current.length === 0) return;
    const { x, y } = toViewBoxCoords(clientX, clientY);

    if (eraserKind === "pixel" && onReplaceStrokes) {
      const prev = isStart || !lastErasePtRef.current ? { x, y } : lastErasePtRef.current;
      lastErasePtRef.current = { x, y };
      const res = erasePathFromStrokes(current, prev.x, prev.y, x, y, eraserRadius);
      if (res.changed) {
        strokesRef.current = res.strokes;
        onReplaceStrokes(activeSide, res.strokes, !didPixelEraseRef.current);
        didPixelEraseRef.current = true;
      }
      return;
    }

    if (!onEraseStroke) return;
    for (let i = current.length - 1; i >= 0; i--) {
      const s = current[i];
      if (strokeHitsCircle(s, x, y, eraserRadius)) {
        onEraseStroke(activeSide, s.id);
        break;
      }
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    onActivatePanel?.();
    if (selectMode || textMode) return;
    if (gestureActive && e.pointerType === "touch") return;
    if (e.pointerType === "pen") {
      onPenDetected?.();
    } else if (palmRejection) {
      return;
    }

    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerTypeRef.current = e.pointerType;

    const native = e.nativeEvent as PointerEvent & { twist?: number };
    const { x, y } = toViewBoxCoords(native.clientX, native.clientY);
    if (eraserMode) {
      if (e.pointerType === "pen") setHoverNib(null);
      erasingPointerId.current = e.pointerId;
      didPixelEraseRef.current = false;
      lastErasePtRef.current = null;
      setEraserCursor({ x, y });
      tryEraseAt(native.clientX, native.clientY, true);
      return;
    }

    if (e.pointerType === "pen") {
      setHoverNib(null);
    }

    activePointerId.current = e.pointerId;
    const pt = eventToStrokePoint(native);
    pointsRef.current = [pt];
    activeStrokeMetaRef.current = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: inkColor,
      size: brushSize,
      tool: inkTool,
    };
    paintLiveStrokeDom();
  };

  const handlePointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (selectMode || textMode) return;
    if (gestureActive && e.pointerType === "touch") return;
    const native = e.nativeEvent as PointerEvent & {
      twist?: number;
    };

    // Apple Pencil Hover Preview (only when hovering before drawing/erasing)
    if (
      e.pointerType === "pen" &&
      activePointerId.current === null &&
      erasingPointerId.current === null
    ) {
      const { x, y } = toViewBoxCoords(native.clientX, native.clientY);
      const tiltX = native.tiltX ?? 0;
      const tiltY = native.tiltY ?? 0;
      setHoverNib({
        x,
        y,
        tiltX,
        tiltY,
        tiltDeg: Math.round(Math.hypot(tiltX, tiltY)),
        pressurePct: Math.round((native.pressure || 0) * 100),
        active: e.buttons > 0,
      });
    }

    if (eraserMode) {
      setEraserCursor(toViewBoxCoords(native.clientX, native.clientY));
    }

    if (eraserMode && erasingPointerId.current === e.pointerId) {
      e.preventDefault();
      tryEraseAt(native.clientX, native.clientY, false);
      return;
    }

    if (activePointerId.current !== e.pointerId) return;
    if (palmRejection && e.pointerType !== "pen") return;
    e.preventDefault();

    const events = pickCoalescedOrNative(native);
    let added = false;
    for (const ev of events) {
      const prev = pointsRef.current[pointsRef.current.length - 1];
      const pt = eventToStrokePoint(ev as PointerEvent & { twist?: number }, prev);
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.35) {
        pointsRef.current.push(pt);
        added = true;
      }
    }

    if (added) {
      paintLiveStrokeDom();
    }
  };

  const finishStroke = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "pen") {
      setHoverNib((curr) => (curr ? { ...curr, active: false } : null));
    }

    if (erasingPointerId.current === e.pointerId) {
      erasingPointerId.current = null;
      activePointerTypeRef.current = null;
      lastErasePtRef.current = null;
      didPixelEraseRef.current = false;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      return;
    }

    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    activePointerTypeRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const meta = activeStrokeMetaRef.current;
    const finalPoints = pointsRef.current;
    const committed: InkStroke = {
      id: meta?.id ?? `s-${Date.now()}`,
      color: meta?.color ?? inkColor,
      size: meta?.size ?? brushSize,
      tool: meta?.tool ?? inkTool,
      points: finalPoints,
    };

    clearLiveStrokeDom();
    pointsRef.current = [];

    if (finalPoints.length > 0) {
      onCommitStroke(activeSide, committed);
    }
  };

  const aspect = parseAspectRatio(theme.aspectRatio);
  const typo = getCardTypographySizes(payload.textSizeScale);
  const leftNoteAlign = payload.leftNoteAlign ?? "left";
  const fontStack = getCardFontStack(payload.fontFamily);
  const sizeClass = spreadJoined
    ? fillContainer
      ? "h-full w-full"
      : "h-full w-auto max-w-[47vw]"
    : fillContainer
      ? "h-full w-full"
      : compactSpread
        ? "h-full max-h-[calc(100dvh-275px)] w-auto max-w-[46vw]"
        : "h-full max-h-[calc(100dvh-265px)] w-auto max-w-[calc(100vw-28px)]";

  const frameClass = spreadJoined
    ? activeSide === "left"
      ? "rounded-l-[18px] rounded-r-none"
      : "rounded-r-[18px] rounded-l-none"
    : `rounded-[18px] shadow-[0_20px_50px_rgba(0,0,0,0.36)] ${
        isActivePanel
          ? "ring-2 ring-[#b91c1c]/55 dark:ring-[#f87171]/60"
          : "ring-1 ring-black/10 opacity-95 hover:opacity-100"
      }`;

  return (
    <div
      data-canvas-panel={activeSide}
      data-sticker-drop-surface={activeSide}
      data-guide-style={guideStyle}
      className={`relative overflow-hidden paper-grain select-none transition-shadow ${sizeClass} ${frameClass}`}
      style={{
        backgroundColor: theme.palette.paperInnerBg,
        containerType: "inline-size",
        ...(fillContainer ? {} : { aspectRatio: `${aspect}` }),
        WebkitUserSelect: "none",
        WebkitTouchCallout: "none",
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Subtle stationery perimeter border */}
      <div
        className="pointer-events-none absolute inset-[12px] rounded-[11px] border"
        style={{ borderColor: "rgba(182, 139, 66, 0.25)" }}
      />

      {/* Writing Guide Overlay (studio-only, never saved in share link or exports) */}
      {guideStyle !== "off" && (
        <svg
          viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <line
            x1={34}
            y1={56}
            x2={34}
            y2={CARD_VIEWBOX_HEIGHT - 48}
            stroke="#DC2626"
            strokeWidth="0.7"
            opacity="0.22"
          />
          <line
            x1={CARD_VIEWBOX_WIDTH - 34}
            y1={56}
            x2={CARD_VIEWBOX_WIDTH - 34}
            y2={CARD_VIEWBOX_HEIGHT - 48}
            stroke="#94A3B8"
            strokeWidth="0.6"
            strokeDasharray="3 4"
            opacity="0.24"
          />

          {guideStyle === "lined" &&
            RULED_Y_ROWS.map((y) => (
              <g key={y}>
                <line
                  x1={34}
                  y1={y}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y}
                  stroke="#64748B"
                  strokeWidth="0.9"
                  opacity="0.38"
                />
                <line
                  x1={34}
                  y1={y - 11}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y - 11}
                  stroke="#94A3B8"
                  strokeWidth="0.6"
                  strokeDasharray="3 5"
                  opacity="0.2"
                />
              </g>
            ))}

          {guideStyle === "calligraphy" &&
            RULED_Y_ROWS.filter((_, idx) => idx % 2 === 0).map((y) => (
              <g key={y}>
                <line
                  x1={34}
                  y1={y - 24}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y - 24}
                  stroke="#B68B42"
                  strokeWidth="0.7"
                  strokeDasharray="4 4"
                  opacity="0.26"
                />
                <line
                  x1={34}
                  y1={y - 14}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y - 14}
                  stroke="#64748B"
                  strokeWidth="0.65"
                  strokeDasharray="2 4"
                  opacity="0.28"
                />
                <line
                  x1={34}
                  y1={y}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y}
                  stroke="#475569"
                  strokeWidth="1.05"
                  opacity="0.42"
                />
                <line
                  x1={34}
                  y1={y + 10}
                  x2={CARD_VIEWBOX_WIDTH - 34}
                  y2={y + 10}
                  stroke="#94A3B8"
                  strokeWidth="0.65"
                  strokeDasharray="4 4"
                  opacity="0.24"
                />
              </g>
            ))}

          {guideStyle === "dots" &&
            DOT_Y_ROWS.map((y) =>
              DOT_X_COLS.map((x) => (
                <circle
                  key={`${x}-${y}`}
                  cx={x}
                  cy={y}
                  r={1.1}
                  fill="#64748B"
                  opacity="0.34"
                />
              ))
            )}
        </svg>
      )}

      {/* Inside Left Typed Note + Inline Text Editor */}
      {activeSide === "left" && (textMode || Boolean(payload.leftNote?.trim())) && (
        <div
          className={`absolute inset-0 flex flex-col ${
            textMode
              ? "pointer-events-none z-25"
              : selectMode && onEnterTextMode
                ? "pointer-events-none z-20"
                : "pointer-events-none z-5 opacity-92"
          }`}
          style={{ padding: "12cqw 8.5cqw 7cqw" }}
        >
          {textMode && onUpdatePayload ? (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                onActivatePanel?.();
              }}
              data-inline-left-editor="true"
              className="pointer-events-auto flex flex-1 flex-col rounded-xl border border-dashed border-amber-800/35 bg-white/45 p-3 transition hover:border-amber-800/65 focus-within:border-[#b91c1c] focus-within:bg-white/85 focus-within:ring-2 focus-within:ring-[#b91c1c]/20"
            >
              <span className="mb-1.5 block font-sans text-[8.5px] font-semibold tracking-[0.14em] uppercase text-[#7C6552]">
                Left Page Note (Optional)
              </span>
              <textarea
                data-inline-field="left-note"
                aria-label="Inside left page note"
                value={payload.leftNote ?? ""}
                onChange={(e) => onUpdatePayload({ leftNote: e.target.value })}
                placeholder="Type a personal letter or note here if you aren't drawing with a stylus…"
                className="w-full flex-1 resize-none bg-transparent text-[#3E3026] placeholder:text-[#7C6552]/45 focus:outline-none"
                style={{
                  fontFamily: fontStack,
                  fontSize: typo.leftNote,
                  lineHeight: 1.6,
                  textAlign: leftNoteAlign,
                }}
              />
            </div>
          ) : (
            <div
              onClick={
                selectMode && onEnterTextMode
                  ? (e) => {
                      e.stopPropagation();
                      onActivatePanel?.();
                      onEnterTextMode();
                    }
                  : undefined
              }
              title={selectMode ? "Click to edit left page note" : undefined}
              className={`w-full overflow-hidden ${
                selectMode && onEnterTextMode
                  ? "pointer-events-auto z-25 cursor-text rounded-xl p-2 transition hover:bg-white/40 hover:ring-1 hover:ring-dashed hover:ring-amber-800/50"
                  : ""
              }`}
              style={{ fontFamily: fontStack }}
            >
              <p
                className="whitespace-pre-line break-words text-[#3E3026]/92"
                style={{
                  fontSize: typo.leftNote,
                  lineHeight: 1.6,
                  textAlign: leftNoteAlign,
                }}
              >
                {payload.leftNote}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Inside Right Printed Greeting + Inline Text Editor */}
      {activeSide === "right" && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-between text-center ${
            textMode ? "pointer-events-none z-25 opacity-100" : "pointer-events-none opacity-88"
          }`}
          style={{ padding: "6.5cqw 7.5cqw" }}
        >
          {showInsideAsset && insideAsset ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={insideAsset}
              alt=""
              onError={() => setFailedInsideAsset(insideAsset)}
              className={`${textMode ? "max-h-[42px]" : "max-h-[14cqw]"} w-[76%] max-w-[240px] object-contain transition-all`}
            />
          ) : (
            <div
              className={`${textMode ? "max-h-[42px] w-[54%]" : "w-[76%]"} max-w-[240px] transition-all [&>svg]:h-auto [&>svg]:w-full`}
              dangerouslySetInnerHTML={{ __html: motifMarkup }}
            />
          )}

          {textMode && onUpdatePayload ? (
            <div
              onPointerDown={(e) => {
                e.stopPropagation();
                onActivatePanel?.();
              }}
              data-inline-text-editor="true"
              className="pointer-events-auto my-auto flex w-full max-w-[84%] flex-col gap-1.5"
              style={{ fontFamily: fontStack }}
            >
              <label className="block rounded-lg border border-dashed border-amber-800/35 bg-white/45 px-2 py-1 text-center transition hover:border-amber-800/65 focus-within:border-[#b91c1c] focus-within:bg-white/85 focus-within:ring-2 focus-within:ring-[#b91c1c]/20">
                <span className="block font-sans text-[8px] font-semibold tracking-[0.14em] uppercase text-[#7C6552]">
                  Recipient
                </span>
                <input
                  type="text"
                  data-inline-field="recipient"
                  aria-label="Recipient"
                  value={payload.recipient}
                  onChange={(e) => onUpdatePayload({ recipient: e.target.value })}
                  placeholder="Recipient name"
                  className="w-full bg-transparent text-center tracking-[0.16em] uppercase text-[#7C6552] placeholder:text-[#7C6552]/45 focus:outline-none"
                  style={{ fontSize: typo.recipient }}
                />
              </label>

              <label className="block rounded-lg border border-dashed border-amber-800/35 bg-white/45 px-2 py-1 text-center transition hover:border-amber-800/65 focus-within:border-[#b91c1c] focus-within:bg-white/85 focus-within:ring-2 focus-within:ring-[#b91c1c]/20">
                <span className="block font-sans text-[8px] font-semibold tracking-[0.14em] uppercase text-[#7C6552]">
                  Headline
                </span>
                <input
                  type="text"
                  data-inline-field="headline"
                  aria-label="Headline"
                  value={payload.greetingHeadline}
                  onChange={(e) => onUpdatePayload({ greetingHeadline: e.target.value })}
                  placeholder="Card headline"
                  className="w-full bg-transparent text-center font-normal tracking-wide placeholder:opacity-45 focus:outline-none"
                  style={{ color: theme.palette.inkPrimary, fontSize: typo.headline }}
                />
              </label>

              <label className="block rounded-lg border border-dashed border-amber-800/35 bg-white/45 px-2 py-1 text-center transition hover:border-amber-800/65 focus-within:border-[#b91c1c] focus-within:bg-white/85 focus-within:ring-2 focus-within:ring-[#b91c1c]/20">
                <span className="block font-sans text-[8px] font-semibold tracking-[0.14em] uppercase text-[#7C6552]">
                  Message
                </span>
                <textarea
                  rows={3}
                  data-inline-field="body"
                  aria-label="Message"
                  value={payload.greetingBody}
                  onChange={(e) => onUpdatePayload({ greetingBody: e.target.value })}
                  placeholder="Write your message…"
                  className="w-full resize-none bg-transparent text-center leading-relaxed text-[#4A3B31]/90 placeholder:text-[#4A3B31]/40 focus:outline-none"
                  style={{ fontSize: typo.body }}
                />
              </label>

              <label className="block rounded-lg border border-dashed border-amber-800/35 bg-white/45 px-2 py-1 text-center transition hover:border-amber-800/65 focus-within:border-[#b91c1c] focus-within:bg-white/85 focus-within:ring-2 focus-within:ring-[#b91c1c]/20">
                <span className="block font-sans text-[8px] font-semibold tracking-[0.14em] uppercase text-[#7C6552]">
                  Signature
                </span>
                <textarea
                  rows={2}
                  data-inline-field="signature"
                  aria-label="Signature"
                  value={payload.signature}
                  onChange={(e) => onUpdatePayload({ signature: e.target.value })}
                  placeholder="Signature"
                  className="w-full resize-none bg-transparent text-center italic text-[#6B5443] placeholder:text-[#6B5443]/40 focus:outline-none"
                  style={{ fontSize: typo.signature }}
                />
              </label>
            </div>
          ) : (
            <div
              onClick={
                selectMode && onEnterTextMode
                  ? (e) => {
                      e.stopPropagation();
                      onActivatePanel?.();
                      onEnterTextMode();
                    }
                  : undefined
              }
              title={selectMode ? "Click to edit card text" : undefined}
              className={`my-auto flex w-full max-w-[82%] flex-col items-center ${
                selectMode && onEnterTextMode
                  ? "pointer-events-auto z-25 cursor-text rounded-xl px-3 py-2 transition hover:bg-white/40 hover:ring-1 hover:ring-dashed hover:ring-amber-800/50"
                  : ""
              }`}
              style={{ fontFamily: fontStack, gap: "2.2cqw" }}
            >
              {payload.recipient.trim() ? (
                <p
                  className="tracking-[0.16em] uppercase text-[#7C6552]"
                  style={{ fontSize: typo.recipient }}
                >
                  Dear {payload.recipient.trim()},
                </p>
              ) : null}
              <h2
                className="font-normal tracking-wide"
                style={{ color: theme.palette.inkPrimary, fontSize: typo.headline }}
              >
                {payload.greetingHeadline || theme.defaultGreeting.headline}
              </h2>
              <p
                className="leading-relaxed text-[#4A3B31]/90 whitespace-pre-line"
                style={{ fontSize: typo.body }}
              >
                {payload.greetingBody}
              </p>
              {payload.signature.trim() ? (
                <p
                  className="pt-0.5 italic text-[#6B5443] whitespace-pre-line"
                  style={{ fontSize: typo.signature }}
                >
                  {payload.signature}
                </p>
              ) : null}
            </div>
          )}

          <div className="flex items-center gap-2 opacity-60">
            <span className="h-[1px] w-7 bg-[#C29B52]" />
            <span className="text-[9px] text-[#B68B42]">✦</span>
            <span className="h-[1px] w-7 bg-[#C29B52]" />
          </div>
        </div>
      )}

      {/* Interactive Apple Pencil / Pointer SVG Canvas */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={(e) => {
          if (e.pointerType === "pen") setHoverNib(null);
          setEraserCursor(null);
        }}
        style={{ touchAction: "none" }}
        className={`relative z-10 h-full w-full overflow-hidden select-none ${
          selectMode || textMode
            ? "cursor-default"
            : eraserMode
              ? "cursor-cell"
              : "cursor-crosshair"
        }`}
        aria-label={`Handwriting canvas for ${activeSide === "left" ? "Inside Left" : "Inside Right"} panel`}
      >
        <defs>
          <clipPath id={panelClipId}>
            <rect x={0} y={0} width={CARD_VIEWBOX_WIDTH} height={CARD_VIEWBOX_HEIGHT} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${panelClipId})`}>
          {committedPaths.map((s) => (
            <path key={s.id} d={s.d} fill={s.color} fillOpacity={s.opacity} />
          ))}
          <path
            ref={livePathRef}
            d=""
            fill={inkColor}
            fillOpacity={getStrokeOpacity(inkTool)}
          />
        </g>

        {/* Live Sized Procreate-Style Eraser Ring Cursor (Object vs Pixel) */}
        {eraserMode && eraserCursor && (
          <g
            data-eraser-cursor="true"
            data-eraser-cursor-kind={eraserKind}
            className="pointer-events-none"
          >
            <circle
              cx={eraserCursor.x}
              cy={eraserCursor.y}
              r={eraserRadius}
              fill={eraserKind === "pixel" ? "rgba(225, 29, 72, 0.08)" : "none"}
              stroke="#E11D48"
              strokeWidth={1.3}
              strokeDasharray={eraserKind === "object" ? "3 2.5" : undefined}
            />
            {eraserKind === "object" && (
              <path
                d={`M ${eraserCursor.x - 2.5} ${eraserCursor.y - 2.5} L ${
                  eraserCursor.x + 2.5
                } ${eraserCursor.y + 2.5} M ${eraserCursor.x + 2.5} ${
                  eraserCursor.y - 2.5
                } L ${eraserCursor.x - 2.5} ${eraserCursor.y + 2.5}`}
                stroke="#E11D48"
                strokeWidth={1.1}
                strokeLinecap="round"
              />
            )}
          </g>
        )}

        {/* Apple Pencil Hover Nib + Tilt Vector Ring */}
        {hoverNib && !eraserMode && (
          <g className="pointer-events-none">
            <circle
              cx={hoverNib.x}
              cy={hoverNib.y}
              r={Math.max(3, brushSize * (hoverNib.active ? 0.65 : 0.9))}
              fill="none"
              stroke={inkColor}
              strokeWidth={1.1}
              strokeOpacity={hoverNib.active ? 0.7 : 0.45}
            />
            {hoverNib.tiltDeg > 5 && (
              <line
                x1={hoverNib.x}
                y1={hoverNib.y}
                x2={hoverNib.x + hoverNib.tiltX * 0.35}
                y2={hoverNib.y + hoverNib.tiltY * 0.35}
                stroke={inkColor}
                strokeWidth={1}
                strokeOpacity={0.5}
              />
            )}
          </g>
        )}
      </svg>

      {children}

      {isStickerDropTarget && (
        <div
          aria-hidden="true"
          data-sticker-drop-active={activeSide}
          className="pointer-events-none absolute inset-0 z-30 rounded-[inherit] bg-sky-400/10 ring-3 ring-inset ring-sky-500/80 transition"
        />
      )}

      {/* Realistic center fold crease shadow when joined as a real open card */}
      {spreadJoined && (
        <div
          aria-hidden="true"
          data-card-spine={activeSide}
          className={`pointer-events-none absolute inset-y-0 z-20 ${
            activeSide === "left"
              ? "right-0 w-7 bg-gradient-to-l from-black/[0.13] via-black/[0.04] to-transparent"
              : "left-0 w-7 border-l border-black/[0.08] bg-gradient-to-r from-black/[0.11] via-black/[0.03] to-transparent"
          }`}
        />
      )}

      {/* Top Panel Watermark + Live Apple Pencil Tilt/Pressure Pill */}
      <div className="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-center justify-between gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium transition-colors ${
            spreadJoined && isActivePanel
              ? "bg-[#b91c1c]/12 text-[#991b1b]"
              : "bg-black/5 text-neutral-500"
          }`}
        >
          {activeSide === "left" ? "Inside Left" : "Inside Right"}
        </span>
        {hoverNib && isActivePanel && (
          <span
            data-pencil-telemetry="true"
            className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-semibold tabular-nums text-amber-800 dark:text-amber-200"
          >
            Apple Pencil · Tilt {hoverNib.tiltDeg}° · {hoverNib.pressurePct}%
          </span>
        )}
      </div>

      {strokes.length === 0 && !payload.leftNote?.trim() && !textMode && activeSide === "left" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
          <span className="rounded-full bg-black/5 px-3 py-1 text-[10.5px] font-medium text-neutral-500">
            {palmRejection
              ? "Apple Pencil ready — pressure & tilt active"
              : "Draw here or tap Text below to type a note"}
          </span>
        </div>
      )}
    </div>
  );
}
