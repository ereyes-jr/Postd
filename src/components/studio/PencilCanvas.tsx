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
  getCardTypographyCqw,
  getCardTypographySizes,
  resolveCardFontSizePt,
  type CardPanelSide,
  type CardPayload,
  type InkStroke,
  type InkTool,
  type StrokePoint,
} from "@/lib/cardState";
import {
  type EraserKind,
  computeEffectivePressure,
  erasePathFromStrokes,
  getStrokeOpacity,
  strokeHitsCircle,
  strokeToSvgPath,
} from "@/lib/ink";

export type GuideStyle = "lined" | "calligraphy" | "dots" | "off";

export interface FocusFieldRequest {
  side: CardPanelSide;
  field: "left-note" | "body";
  cursorPos: number;
  seq: number;
}

export interface TextFocusInfo {
  side: CardPanelSide;
  field: "left-note" | "recipient" | "headline" | "body" | "signature";
  caretProgress: number;
}

interface PencilCanvasProps {
  theme: CardTheme;
  payload: CardPayload;
  activeSide: CardPanelSide;
  inkColor: string;
  brushSize: number;
  inkTool: InkTool;
  selectMode?: boolean;
  textMode?: boolean;
  isTouch?: boolean;
  focusFieldRequest?: FocusFieldRequest | null;
  onTextFocusChange?: (info: TextFocusInfo | null) => void;
  drawingDisabled?: boolean;
  eraserMode: boolean;
  eraserKind?: EraserKind;
  palmRejection: boolean;
  guideStyle: GuideStyle;
  isActivePanel?: boolean;
  onActivatePanel?: () => void;
  onUpdatePayload?: (patch: Partial<CardPayload>) => void;
  onLeftNoteOverflow?: (fitLeftText: string, overflowText: string) => void;
  onBodyBackspaceAtStart?: () => void;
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

function estimateTextareaProgress(el: HTMLTextAreaElement): number {
  const caret = el.selectionStart ?? el.value.length;
  const before = el.value.slice(0, caret);
  const style = window.getComputedStyle(el);
  const fontSize = parseFloat(style.fontSize) || 16;
  const lineHeightRaw = parseFloat(style.lineHeight);
  const lineHeight = Number.isFinite(lineHeightRaw) ? lineHeightRaw : fontSize * 1.5;
  const approxCharsPerLine = Math.max(12, el.clientWidth / (fontSize * 0.55));
  let lineIndex = 0;
  for (const seg of before.split("\n")) {
    lineIndex += Math.max(1, Math.ceil(Math.max(1, seg.length) / approxCharsPerLine));
  }
  const visibleLines = Math.max(1, el.clientHeight / lineHeight);
  const raw = Math.max(0, lineIndex - 0.5) / visibleLines;
  return Math.max(0.08, Math.min(0.92, raw));
}

function splitOverflowText(
  el: HTMLTextAreaElement,
  fullText: string,
): { fitText: string; overflowText: string } | null {
  if (el.clientHeight <= 0 || el.clientWidth <= 0 || el.scrollHeight <= el.clientHeight + 2) {
    return null;
  }
  const style = window.getComputedStyle(el);
  const mirror = document.createElement("div");
  mirror.style.position = "fixed";
  mirror.style.top = "-9999px";
  mirror.style.left = "-9999px";
  mirror.style.visibility = "hidden";
  mirror.style.pointerEvents = "none";
  mirror.style.width = `${el.clientWidth}px`;
  mirror.style.fontFamily = style.fontFamily;
  mirror.style.fontSize = style.fontSize;
  mirror.style.fontWeight = style.fontWeight;
  mirror.style.fontStyle = style.fontStyle;
  mirror.style.lineHeight = style.lineHeight;
  mirror.style.letterSpacing = style.letterSpacing;
  mirror.style.padding = style.padding;
  mirror.style.boxSizing = style.boxSizing;
  mirror.style.whiteSpace = "pre-wrap";
  mirror.style.wordBreak = "break-word";
  mirror.style.overflowWrap = "break-word";

  document.body.appendChild(mirror);
  let best = 0;
  try {
    let lo = 0;
    let hi = fullText.length;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      mirror.textContent = fullText.slice(0, mid) || "\u200b";
      if (mirror.scrollHeight <= el.clientHeight + 1) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
  } finally {
    mirror.remove();
  }

  let splitIdx = best;
  if (
    splitIdx > 0 &&
    splitIdx < fullText.length &&
    !/\s/.test(fullText[splitIdx]) &&
    !/\s/.test(fullText[splitIdx - 1])
  ) {
    const backtrackStart = Math.max(0, splitIdx - 30);
    for (let i = splitIdx - 1; i >= backtrackStart; i--) {
      if (/\s/.test(fullText[i])) {
        splitIdx = i + 1;
        break;
      }
    }
  }

  if (splitIdx <= 0) return null;

  return {
    fitText: fullText.slice(0, splitIdx).trimEnd(),
    overflowText: fullText.slice(splitIdx).replace(/^[ \t\r\n]+/, ""),
  };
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
  isTouch = false,
  focusFieldRequest = null,
  onTextFocusChange,
  drawingDisabled = false,
  eraserMode,
  eraserKind = "object",
  palmRejection,
  guideStyle,
  isActivePanel = true,
  onActivatePanel,
  onUpdatePayload,
  onLeftNoteOverflow,
  onBodyBackspaceAtStart,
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
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);
  const leftTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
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
    if (!svg || selectMode || textMode || drawingDisabled) return undefined;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.03) {
        e.preventDefault();
      }
    };
    svg.addEventListener("touchstart", handleTouchStart, { passive: false });
    return () => {
      svg.removeEventListener("touchstart", handleTouchStart);
    };
  }, [selectMode, textMode, drawingDisabled]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const sync = () => {
      const w = Math.floor(el.clientWidth);
      if (w > 0) setPanelWidth((prev) => (prev === w ? prev : w));
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!focusFieldRequest || !textMode || focusFieldRequest.side !== activeSide) return;
    const raf = window.requestAnimationFrame(() => {
      const target =
        focusFieldRequest.field === "left-note"
          ? leftTextareaRef.current
          : bodyTextareaRef.current;
      if (!target) return;
      target.focus({ preventScroll: true });
      const pos = Math.max(0, Math.min(target.value.length, focusFieldRequest.cursorPos));
      try {
        target.setSelectionRange(pos, pos);
      } catch {
        // Ignore if selection range cannot be set
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [focusFieldRequest, textMode, activeSide]);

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
    if (selectMode || textMode || drawingDisabled) return;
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
    if (selectMode || textMode || drawingDisabled) return;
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
  const resolvedFontPt = resolveCardFontSizePt(payload);
  const typo = getCardTypographySizes(resolvedFontPt, payload.textFieldSizesPt);
  const cqwSizes = getCardTypographyCqw(resolvedFontPt, payload.textFieldSizesPt);
  const leftNoteAlign = payload.leftNoteAlign ?? "left";
  const fontStack = getCardFontStack(payload.fontFamily);
  const customTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : undefined;
  const getFieldScaling = (cqw: number) => {
    const targetPx = panelWidth > 0 ? (panelWidth * cqw) / 100 : 16;
    const useInverseScale = isTouch && panelWidth > 0 && targetPx < 15.9;
    const scale = useInverseScale ? Math.max(0.35, Math.min(1, targetPx / 16)) : 1;
    return { targetPx, useInverseScale, scale };
  };
  const leftScale = getFieldScaling(cqwSizes.leftNote);
  const recipientScale = getFieldScaling(cqwSizes.recipient);
  const headlineScale = getFieldScaling(cqwSizes.headline);
  const bodyScale = getFieldScaling(cqwSizes.body);
  const signatureScale = getFieldScaling(cqwSizes.signature);

  const handleFieldBlur = () => {
    window.requestAnimationFrame(() => {
      const active = document.activeElement as HTMLElement | null;
      if (!active?.closest("[data-inline-left-editor], [data-inline-text-editor]")) {
        onTextFocusChange?.(null);
      }
    });
  };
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
      ref={panelRef}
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
              className="pointer-events-auto flex flex-1 min-h-0 flex-col rounded-lg px-1.5 py-1 transition hover:bg-amber-900/[0.03] focus-within:bg-white/35 focus-within:ring-1 focus-within:ring-amber-800/30"
            >
              <div className="relative min-h-0 flex-1 w-full">
                <textarea
                  ref={leftTextareaRef}
                  data-inline-field="left-note"
                  aria-label="Inside left page note"
                  value={payload.leftNote ?? ""}
                  onFocus={(e) =>
                    onTextFocusChange?.({
                      side: "left",
                      field: "left-note",
                      caretProgress: estimateTextareaProgress(e.currentTarget),
                    })
                  }
                  onClick={(e) =>
                    onTextFocusChange?.({
                      side: "left",
                      field: "left-note",
                      caretProgress: estimateTextareaProgress(e.currentTarget),
                    })
                  }
                  onKeyUp={(e) =>
                    onTextFocusChange?.({
                      side: "left",
                      field: "left-note",
                      caretProgress: estimateTextareaProgress(e.currentTarget),
                    })
                  }
                  onBlur={handleFieldBlur}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    const prevVal = payload.leftNote ?? "";
                    if (onLeftNoteOverflow && nextVal.length > prevVal.length) {
                      const split = splitOverflowText(e.currentTarget, nextVal);
                      if (split && (split.overflowText.length > 0 || nextVal.endsWith("\n"))) {
                        onLeftNoteOverflow(split.fitText, split.overflowText);
                        return;
                      }
                    }
                    onUpdatePayload({ leftNote: nextVal });
                    onTextFocusChange?.({
                      side: "left",
                      field: "left-note",
                      caretProgress: estimateTextareaProgress(e.currentTarget),
                    });
                  }}
                  placeholder="Type here to write a letter"
                  className="resize-none overflow-hidden bg-transparent text-[#3E3026] placeholder:text-[#7C6552]/50 focus:outline-none"
                  style={
                    leftScale.useInverseScale
                      ? {
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: `${(100 / leftScale.scale).toFixed(3)}%`,
                          height: `${(100 / leftScale.scale).toFixed(3)}%`,
                          fontFamily: fontStack,
                          fontSize: "16px",
                          lineHeight: 1.6,
                          textAlign: leftNoteAlign,
                          ...(customTextColor ? { color: customTextColor } : {}),
                          transform: `scale(${leftScale.scale})`,
                          transformOrigin: "top left",
                        }
                      : {
                          width: "100%",
                          height: "100%",
                          fontFamily: fontStack,
                          fontSize: typo.leftNote,
                          lineHeight: 1.6,
                          textAlign: leftNoteAlign,
                          ...(customTextColor ? { color: customTextColor } : {}),
                        }
                  }
                />
              </div>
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
                  ...(customTextColor ? { color: customTextColor } : {}),
                }}
              >
                {payload.leftNote}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Inside Right Printed Greeting + Seamless Inline Text Editor */}
      {activeSide === "right" && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-between text-center ${
            textMode ? "pointer-events-none z-25 opacity-100" : "pointer-events-none opacity-92"
          }`}
          style={{ padding: "6.5cqw 7.5cqw" }}
        >
          {showInsideAsset && insideAsset ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={insideAsset}
              alt=""
              onError={() => setFailedInsideAsset(insideAsset)}
              className="max-h-[14cqw] w-[76%] max-w-[240px] shrink-0 object-contain transition-all"
            />
          ) : (
            <div
              className="w-[76%] max-w-[240px] shrink-0 transition-all [&>svg]:h-auto [&>svg]:w-full"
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
              className="pointer-events-auto my-auto flex w-full max-w-[82%] min-h-0 flex-1 flex-col items-center overflow-y-auto overscroll-contain"
              style={{ fontFamily: fontStack }}
            >
              <div
                className="my-auto flex w-full flex-col items-center"
                style={{ gap: "2.2cqw" }}
              >
                <div className="w-full shrink-0 rounded-md px-1 transition hover:bg-amber-900/[0.04] focus-within:bg-white/45 focus-within:ring-1 focus-within:ring-amber-800/30">
                  <div
                    className="relative w-full"
                    style={{ height: `${Math.max(16, Math.ceil(recipientScale.targetPx * 1.45))}px` }}
                  >
                    <input
                      type="text"
                      data-inline-field="recipient"
                      aria-label="Recipient"
                      value={payload.recipient}
                      onFocus={() =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "recipient",
                          caretProgress: 0.22,
                        })
                      }
                      onBlur={handleFieldBlur}
                      onChange={(e) => {
                        onUpdatePayload({ recipient: e.target.value });
                        onTextFocusChange?.({
                          side: "right",
                          field: "recipient",
                          caretProgress: 0.22,
                        });
                      }}
                      placeholder="Recipient name"
                      className="bg-transparent text-center tracking-[0.16em] uppercase text-[#7C6552] placeholder:text-[#7C6552]/45 focus:outline-none"
                      style={
                        recipientScale.useInverseScale
                          ? {
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: `${(100 / recipientScale.scale).toFixed(3)}%`,
                              height: `${(100 / recipientScale.scale).toFixed(3)}%`,
                              fontSize: "16px",
                              ...(customTextColor ? { color: customTextColor, opacity: 0.85 } : {}),
                              transform: `scale(${recipientScale.scale})`,
                              transformOrigin: "top left",
                            }
                          : {
                              width: "100%",
                              height: "100%",
                              fontSize: typo.recipient,
                              ...(customTextColor ? { color: customTextColor, opacity: 0.85 } : {}),
                            }
                      }
                    />
                  </div>
                </div>

                <div className="w-full shrink-0 rounded-md px-1 transition hover:bg-amber-900/[0.04] focus-within:bg-white/45 focus-within:ring-1 focus-within:ring-amber-800/30">
                  <div
                    className="relative w-full"
                    style={{ height: `${Math.max(20, Math.ceil(headlineScale.targetPx * 1.38))}px` }}
                  >
                    <input
                      type="text"
                      data-inline-field="headline"
                      aria-label="Headline"
                      value={payload.greetingHeadline}
                      onFocus={() =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "headline",
                          caretProgress: 0.36,
                        })
                      }
                      onBlur={handleFieldBlur}
                      onChange={(e) => {
                        onUpdatePayload({ greetingHeadline: e.target.value });
                        onTextFocusChange?.({
                          side: "right",
                          field: "headline",
                          caretProgress: 0.36,
                        });
                      }}
                      placeholder="Card headline"
                      className="bg-transparent text-center font-normal tracking-wide placeholder:opacity-45 focus:outline-none"
                      style={
                        headlineScale.useInverseScale
                          ? {
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: `${(100 / headlineScale.scale).toFixed(3)}%`,
                              height: `${(100 / headlineScale.scale).toFixed(3)}%`,
                              color: customTextColor ?? theme.palette.inkPrimary,
                              fontSize: "16px",
                              transform: `scale(${headlineScale.scale})`,
                              transformOrigin: "top left",
                            }
                          : {
                              width: "100%",
                              height: "100%",
                              color: customTextColor ?? theme.palette.inkPrimary,
                              fontSize: typo.headline,
                            }
                      }
                    />
                  </div>
                </div>

                <div className="grid w-full shrink-0 rounded-md px-1 transition hover:bg-amber-900/[0.04] focus-within:bg-white/45 focus-within:ring-1 focus-within:ring-amber-800/30">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none invisible whitespace-pre-line break-words text-center leading-relaxed"
                    style={{
                      gridArea: "1 / 1",
                      fontSize: typo.body,
                      minHeight: "1.65em",
                      paddingBottom: "0.2em",
                    }}
                  >
                    {(payload.greetingBody || "Write your message…") + "\n"}
                  </div>
                  <div className="relative w-full" style={{ gridArea: "1 / 1" }}>
                    <textarea
                      ref={bodyTextareaRef}
                      rows={1}
                      data-inline-field="body"
                      aria-label="Message"
                      value={payload.greetingBody}
                      onFocus={(e) =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "body",
                          caretProgress: 0.48 + estimateTextareaProgress(e.currentTarget) * 0.26,
                        })
                      }
                      onClick={(e) =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "body",
                          caretProgress: 0.48 + estimateTextareaProgress(e.currentTarget) * 0.26,
                        })
                      }
                      onKeyUp={(e) =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "body",
                          caretProgress: 0.48 + estimateTextareaProgress(e.currentTarget) * 0.26,
                        })
                      }
                      onBlur={handleFieldBlur}
                      onChange={(e) => {
                        onUpdatePayload({ greetingBody: e.target.value });
                        onTextFocusChange?.({
                          side: "right",
                          field: "body",
                          caretProgress: 0.48 + estimateTextareaProgress(e.currentTarget) * 0.26,
                        });
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Backspace" &&
                          e.currentTarget.selectionStart === 0 &&
                          e.currentTarget.selectionEnd === 0 &&
                          !payload.greetingBody &&
                          onBodyBackspaceAtStart
                        ) {
                          e.preventDefault();
                          onBodyBackspaceAtStart();
                        }
                      }}
                      placeholder="Write your message…"
                      className="resize-none overflow-hidden bg-transparent text-center leading-relaxed text-[#4A3B31]/90 placeholder:text-[#4A3B31]/40 focus:outline-none"
                      style={
                        bodyScale.useInverseScale
                          ? {
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: `${(100 / bodyScale.scale).toFixed(3)}%`,
                              height: `${(100 / bodyScale.scale).toFixed(3)}%`,
                              fontSize: "16px",
                              lineHeight: 1.625,
                              ...(customTextColor ? { color: customTextColor } : {}),
                              transform: `scale(${bodyScale.scale})`,
                              transformOrigin: "top left",
                            }
                          : {
                              width: "100%",
                              height: "100%",
                              fontSize: typo.body,
                              ...(customTextColor ? { color: customTextColor } : {}),
                            }
                      }
                    />
                  </div>
                </div>

                <div className="grid w-full shrink-0 rounded-md px-1 pt-0.5 transition hover:bg-amber-900/[0.04] focus-within:bg-white/45 focus-within:ring-1 focus-within:ring-amber-800/30">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none invisible whitespace-pre-line break-words text-center italic leading-snug"
                    style={{
                      gridArea: "1 / 1",
                      fontSize: typo.signature,
                      minHeight: "1.5em",
                      paddingBottom: "0.15em",
                    }}
                  >
                    {(payload.signature || "Signature") + "\n"}
                  </div>
                  <div className="relative w-full" style={{ gridArea: "1 / 1" }}>
                    <textarea
                      rows={1}
                      data-inline-field="signature"
                      aria-label="Signature"
                      value={payload.signature}
                      onFocus={() =>
                        onTextFocusChange?.({
                          side: "right",
                          field: "signature",
                          caretProgress: 0.8,
                        })
                      }
                      onBlur={handleFieldBlur}
                      onChange={(e) => {
                        onUpdatePayload({ signature: e.target.value });
                        onTextFocusChange?.({
                          side: "right",
                          field: "signature",
                          caretProgress: 0.8,
                        });
                      }}
                      placeholder="Signature"
                      className="resize-none overflow-hidden bg-transparent text-center italic text-[#6B5443] placeholder:text-[#6B5443]/40 focus:outline-none"
                      style={
                        signatureScale.useInverseScale
                          ? {
                              position: "absolute",
                              top: 0,
                              left: 0,
                              width: `${(100 / signatureScale.scale).toFixed(3)}%`,
                              height: `${(100 / signatureScale.scale).toFixed(3)}%`,
                              fontSize: "16px",
                              lineHeight: 1.4,
                              ...(customTextColor ? { color: customTextColor, opacity: 0.9 } : {}),
                              transform: `scale(${signatureScale.scale})`,
                              transformOrigin: "top left",
                            }
                          : {
                              width: "100%",
                              height: "100%",
                              fontSize: typo.signature,
                              ...(customTextColor ? { color: customTextColor, opacity: 0.9 } : {}),
                            }
                      }
                    />
                  </div>
                </div>
              </div>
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
                  style={{
                    fontSize: typo.recipient,
                    ...(customTextColor ? { color: customTextColor, opacity: 0.82 } : {}),
                  }}
                >
                  Dear {payload.recipient.trim()},
                </p>
              ) : null}
              {payload.greetingHeadline.trim() ? (
                <h2
                  className="font-normal tracking-wide"
                  style={{
                    color: customTextColor ?? theme.palette.inkPrimary,
                    fontSize: typo.headline,
                  }}
                >
                  {payload.greetingHeadline}
                </h2>
              ) : null}
              <p
                className="leading-relaxed text-[#4A3B31]/90 whitespace-pre-line"
                style={{
                  fontSize: typo.body,
                  ...(customTextColor ? { color: customTextColor } : {}),
                }}
              >
                {payload.greetingBody}
              </p>
              {payload.signature.trim() ? (
                <p
                  className="pt-0.5 italic text-[#6B5443] whitespace-pre-line"
                  style={{
                    fontSize: typo.signature,
                    ...(customTextColor ? { color: customTextColor, opacity: 0.9 } : {}),
                  }}
                >
                  {payload.signature}
                </p>
              ) : null}
            </div>
          )}

          <div className="flex shrink-0 items-center gap-2 opacity-60">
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
        style={{ touchAction: selectMode || textMode || drawingDisabled ? "manipulation" : "none" }}
        className={`relative z-10 h-full w-full overflow-hidden select-none ${
          selectMode || textMode || drawingDisabled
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

      {/* Live Apple Pencil Tilt/Pressure Pill */}
      {hoverNib && isActivePanel && (
        <div className="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-center justify-end gap-2">
          <span
            data-pencil-telemetry="true"
            className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9.5px] font-semibold tabular-nums text-amber-800 dark:text-amber-200"
          >
            Apple Pencil · Tilt {hoverNib.tiltDeg}° · {hoverNib.pressurePct}%
          </span>
        </div>
      )}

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
