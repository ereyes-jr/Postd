"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  Eraser,
  LayoutGrid,
  PenTool,
  QrCode,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import {
  CUSTOM_HANDWRITING_FONT_FAMILY,
  createBlankCardPayload,
  type CardPayload,
  type InkStroke,
  type StrokePoint,
} from "@/lib/cardState";
import { computeEffectivePressure, strokeToSvgPath } from "@/lib/ink";
import { useAdaptiveDraftPull } from "@/lib/draftSync";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { SyncStatusPill, getSyncStatusSummary } from "./SyncStatusPill";
import { useViewportProfile } from "@/lib/useViewportProfile";
import { PREFERRED_DEFAULT_THEME_ID } from "@/lib/themes";
import {
  ALL_FONT_CHARS,
  FONT_LOWERCASE,
  FONT_SYMBOLS,
  FONT_UPPERCASE,
  GLYPH_ASCENDER_Y,
  GLYPH_BASELINE_Y,
  GLYPH_BOX_H,
  GLYPH_BOX_W,
  GLYPH_DESCENDER_Y,
  GLYPH_XHEIGHT_Y,
  arrayBufferToBase64,
  buildHandwritingTtfBuffer,
  downloadHandwritingTtf,
  ensureCustomFontLoaded,
  saveHandwritingFont,
  useSavedHandwritingFont,
  type HandwritingFontWeight,
  type SavedHandwritingFont,
} from "@/lib/handwritingFont";

type CharTabId = "lower" | "upper" | "symbols";

const CHAR_TABS: Array<{ id: CharTabId; label: string; chars: string[] }> = [
  { id: "lower", label: "a–z", chars: FONT_LOWERCASE },
  { id: "upper", label: "A–Z", chars: FONT_UPPERCASE },
  { id: "symbols", label: "0–9 & !?", chars: FONT_SYMBOLS },
];

const subscribeNoop = () => () => {};

function weightToPadSize(weight: HandwritingFontWeight): number {
  if (weight === "thin") return 3.8;
  if (weight === "bold") return 7.4;
  return 5.4;
}

export interface HandwritingFontStudioProps {
  mode?: "modal" | "page";
  initialDraftId?: string | null;
  cardTextSample?: string;
  onApplyToCard?: (saved: SavedHandwritingFont) => void;
  onClose?: () => void;
}

export function HandwritingFontStudio({
  mode = "modal",
  initialDraftId = null,
  cardTextSample,
  onApplyToCard,
  onClose,
}: HandwritingFontStudioProps) {
  const savedFont = useSavedHandwritingFont();
  const vp = useViewportProfile();
  const showQrButton = !initialDraftId && !(vp.isCompactWidth && vp.isTouch);
  const mobilePadH = Math.max(156, Math.min(260, Math.round(vp.height * 0.34)));
  const mobilePadW = Math.min(
    Math.round(vp.width - 52),
    Math.round(mobilePadH * (GLYPH_BOX_W / GLYPH_BOX_H)),
  );

  const [fontName, setFontName] = useState<string>(
    () => savedFont?.name || "My Handwriting",
  );
  const [weight, setWeight] = useState<HandwritingFontWeight>(
    () => savedFont?.weight ?? "regular",
  );
  const [glyphs, setGlyphs] = useState<Record<string, InkStroke[]>>(
    () => savedFont?.glyphs ?? {},
  );
  const [activeTab, setActiveTab] = useState<CharTabId>("lower");
  const [activeChar, setActiveChar] = useState<string>("a");
  const [previewText, setPreviewText] = useState<string>(
    () =>
      cardTextSample?.trim().slice(0, 80) ||
      "Dear friend, wishing you the best!",
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Live Phone QR Sync
  const [draftId, setDraftId] = useState<string | null>(initialDraftId);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [lanIp, setLanIp] = useState(process.env.NEXT_PUBLIC_LAN_IP || "127.0.0.1");
  const lanIpManualRef = useRef(false);
  const dirtyRemoteRef = useRef(Boolean(initialDraftId));
  const lastRemoteUpdatedRef = useRef(0);

  const browserLocation = useSyncExternalStore(
    subscribeNoop,
    () =>
      `${window.location.origin}|${window.location.port || "3000"}|${window.location.hostname}`,
    () => "|3000|localhost",
  );
  const [origin, detectedPort, hostname] = browserLocation.split("|");

  const phonePairUrl = useMemo(() => {
    const base =
      origin && hostname !== "localhost" && hostname !== "127.0.0.1"
        ? `${origin}/font-maker`
        : `http://${lanIp.trim() || "127.0.0.1"}:${detectedPort || "3000"}/font-maker`;
    return draftId ? `${base}?draft=${encodeURIComponent(draftId)}` : base;
  }, [origin, hostname, lanIp, detectedPort, draftId]);

  // SVG Drawing Refs for responsive zero-lag stroke capture
  const svgRef = useRef<SVGSVGElement | null>(null);
  const livePathRef = useRef<SVGPathElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const [strokeCommitTick, setStrokeCommitTick] = useState(0);

  // Prevent iOS Safari / in-app browser scroll & pull-to-refresh from hijacking single-finger strokes
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const blockSingleTouchScroll = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        e.preventDefault();
      }
    };
    svg.addEventListener("touchstart", blockSingleTouchScroll, { passive: false });
    svg.addEventListener("touchmove", blockSingleTouchScroll, { passive: false });
    return () => {
      svg.removeEventListener("touchstart", blockSingleTouchScroll);
      svg.removeEventListener("touchmove", blockSingleTouchScroll);
    };
  }, []);

  const drawnCharsCount = useMemo(
    () => ALL_FONT_CHARS.filter((c) => (glyphs[c]?.length ?? 0) > 0).length,
    [glyphs],
  );

  // Persist locally + compile live preview TTF cleanly on debounce (skipped while actively drawing a stroke)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activePointerIdRef.current !== null) return;
      try {
        const hasAny = Object.values(glyphs).some((list) => list.length > 0);
        let ttfBase64: string | undefined;
        if (hasAny) {
          const previewChars = Array.from(
            new Set([
              ...Array.from(previewText),
              ...Array.from(fontName),
              ...ALL_FONT_CHARS.filter((c) => (glyphs[c]?.length ?? 0) > 0),
            ]),
          );
          const buf = buildHandwritingTtfBuffer(fontName, glyphs, weight, previewChars);
          ttfBase64 = arrayBufferToBase64(buf);
          void ensureCustomFontLoaded(ttfBase64);
        }
        saveHandwritingFont({
          name: fontName.trim() || "My Handwriting",
          weight,
          glyphs,
          updatedAt: Date.now(),
          ...(ttfBase64 ? { ttfBase64 } : {}),
        });
      } catch {
        // Ignore transient compile errors on incomplete strokes
      }
    }, 360);
    return () => window.clearTimeout(timer);
  }, [fontName, weight, glyphs, previewText, strokeCommitTick]);

  // Hydrate if opened with ?draft=<id> on phone
  useEffect(() => {
    if (!initialDraftId) return undefined;
    let active = true;
    fetch(`/api/drafts/${encodeURIComponent(initialDraftId)}`)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ payload: CardPayload; updatedAt: number }>)
          : null,
      )
      .then((data) => {
        if (!active || !data?.payload?.customFontDraft) return;
        lastRemoteUpdatedRef.current = data.updatedAt;
        dirtyRemoteRef.current = false;
        const incoming = data.payload.customFontDraft;
        setFontName(incoming.name || "My Handwriting");
        setWeight(incoming.weight || "regular");
        setGlyphs(incoming.glyphs || {});
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [initialDraftId]);

  const pushFontDraftNow = useCallback(
    (
      targetDraftId: string,
      nextName: string,
      nextWeight: HandwritingFontWeight,
      nextGlyphs: Record<string, InkStroke[]>,
    ): Promise<number | null> => {
      const syncPayload: CardPayload = {
        ...createBlankCardPayload(PREFERRED_DEFAULT_THEME_ID),
        customFontDraft: {
          name: nextName.trim() || "My Handwriting",
          weight: nextWeight,
          glyphs: nextGlyphs,
        },
      };
      return fetch(`/api/drafts/${encodeURIComponent(targetDraftId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: syncPayload }),
      })
        .then((res) =>
          res.ok ? (res.json() as Promise<{ updatedAt: number }>) : null,
        )
        .then((data) => {
          if (data?.updatedAt) {
            lastRemoteUpdatedRef.current = data.updatedAt;
            dirtyRemoteRef.current = false;
            return data.updatedAt;
          }
          return null;
        })
        .catch(() => null);
    },
    [],
  );

  const handleRemoteFontPayload = useCallback((remotePayload: CardPayload) => {
    const incoming = remotePayload.customFontDraft;
    if (!incoming) return;
    setFontName(incoming.name || "My Handwriting");
    setWeight(incoming.weight || "regular");
    setGlyphs(incoming.glyphs || {});
  }, []);

  const handleRetryFontPush = useCallback((): Promise<number | null> => {
    if (!draftId) return Promise.resolve(null);
    return pushFontDraftNow(draftId, fontName, weight, glyphs);
  }, [draftId, fontName, weight, glyphs, pushFontDraftNow]);

  const {
    syncStatus,
    notifyPushStart,
    notifyPushSuccess,
    notifyPushError,
    syncNow,
  } = useAdaptiveDraftPull({
    draftId,
    isDirtyRef: dirtyRemoteRef,
    lastSyncedAtRef: lastRemoteUpdatedRef,
    onRemotePayload: handleRemoteFontPayload,
    onRetryPush: handleRetryFontPush,
  });

  // Push glyph updates to remote draft when paired
  useEffect(() => {
    if (!draftId || !dirtyRemoteRef.current) return undefined;
    const timer = window.setTimeout(() => {
      notifyPushStart();
      void pushFontDraftNow(draftId, fontName, weight, glyphs).then((updatedAt) => {
        if (updatedAt) notifyPushSuccess(updatedAt);
        else notifyPushError();
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    draftId,
    fontName,
    weight,
    glyphs,
    pushFontDraftNow,
    notifyPushStart,
    notifyPushSuccess,
    notifyPushError,
  ]);

  useEffect(() => {
    if (!qrOpen) return undefined;
    let active = true;
    QRCode.toDataURL(phonePairUrl, { width: 260, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrOpen, phonePairUrl]);

  const handleOpenPhoneQr = () => {
    setQrOpen((o) => !o);
    if (draftId) {
      syncNow();
      return;
    }
    notifyPushStart();
    const initPayload: CardPayload = {
      ...createBlankCardPayload(PREFERRED_DEFAULT_THEME_ID),
      customFontDraft: {
        name: fontName.trim() || "My Handwriting",
        weight,
        glyphs,
      },
    };
    fetch("/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: initPayload }),
    })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ id: string; updatedAt: number; lanIp?: string | null }>)
          : null,
      )
      .then((data) => {
        if (!data?.id) {
          notifyPushError();
          return;
        }
        setDraftId(data.id);
        lastRemoteUpdatedRef.current = data.updatedAt;
        dirtyRemoteRef.current = false;
        notifyPushSuccess(data.updatedAt);
        if (data.lanIp && !lanIpManualRef.current) {
          setLanIp(data.lanIp);
        }
      })
      .catch(() => {
        notifyPushError();
      });
  };

  const handleStopSync = () => {
    dirtyRemoteRef.current = false;
    lastRemoteUpdatedRef.current = 0;
    setDraftId(null);
    setQrOpen(false);
    if (mode === "page" && typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("draft")) {
        url.searchParams.delete("draft");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
    setStatusMsg("Live phone sync stopped.");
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

  const toBoxCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: GLYPH_BOX_W / 2, y: GLYPH_BOX_H / 2 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(
      Math.max(1, rect.width) / GLYPH_BOX_W,
      Math.max(1, rect.height) / GLYPH_BOX_H,
    );
    const offsetX = (rect.width - GLYPH_BOX_W * scale) / 2;
    const offsetY = (rect.height - GLYPH_BOX_H * scale) / 2;
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.round(Math.max(2, Math.min(GLYPH_BOX_W - 2, x)) * 100) / 100,
      y: Math.round(Math.max(2, Math.min(GLYPH_BOX_H - 2, y)) * 100) / 100,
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
    const { x, y } = toBoxCoords(ev.clientX, ev.clientY);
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
      "fountain",
      rawPressure,
      tiltX,
      tiltY,
      twist,
      strokeAngle,
      hasTravelAngle,
    );

    return { x, y, p };
  };

  const paintLivePath = useCallback(() => {
    const el = livePathRef.current;
    if (!el) return;
    const pts = pointsRef.current;
    if (pts.length === 0) {
      el.setAttribute("d", "");
      return;
    }
    const d = strokeToSvgPath({
      id: "live",
      color: "#111827",
      size: weightToPadSize(weight),
      tool: "fountain",
      points: pts,
    });
    el.setAttribute("d", d);
  }, [weight]);

  const handlePadPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (activePointerIdRef.current !== null) return;
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer capture
    }
    activePointerIdRef.current = e.pointerId;
    const native = e.nativeEvent as PointerEvent & { twist?: number };
    const pt = eventToStrokePoint(native);
    pointsRef.current = [pt];
    paintLivePath();
  };

  const handlePadPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const native = e.nativeEvent as PointerEvent & { twist?: number };
    const samples = pickCoalescedOrNative(native);
    let added = false;
    for (const sample of samples) {
      const prev = pointsRef.current[pointsRef.current.length - 1];
      const pt = eventToStrokePoint(sample as PointerEvent & { twist?: number }, prev);
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.35) {
        pointsRef.current.push(pt);
        added = true;
      }
    }
    if (added) {
      paintLivePath();
    }
  };

  const finishPadStroke = (e: ReactPointerEvent<SVGSVGElement>, isCancel = false) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore already-released pointers
    }
    const pts = [...pointsRef.current];
    pointsRef.current = [];
    if (livePathRef.current) livePathRef.current.setAttribute("d", "");
    setStrokeCommitTick((t) => t + 1);
    if (pts.length === 0 || (isCancel && pts.length < 2)) return;

    const stroke: InkStroke = {
      id: `gf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      color: "#111827",
      size: weightToPadSize(weight),
      tool: "fountain",
      points:
        pts.length === 1
          ? [pts[0], { x: pts[0].x + 0.4, y: pts[0].y + 0.4, p: pts[0].p }]
          : pts,
    };

    dirtyRemoteRef.current = true;
    setGlyphs((prev) => ({
      ...prev,
      [activeChar]: [...(prev[activeChar] ?? []), stroke],
    }));
  };

  const currentStrokes = glyphs[activeChar] ?? [];
  const currentTabChars =
    CHAR_TABS.find((t) => t.id === activeTab)?.chars ?? FONT_LOWERCASE;

  const selectChar = (ch: string) => {
    setActiveChar(ch);
    if (FONT_LOWERCASE.includes(ch)) setActiveTab("lower");
    else if (FONT_UPPERCASE.includes(ch)) setActiveTab("upper");
    else setActiveTab("symbols");
  };

  const stepChar = (delta: number) => {
    const idx = ALL_FONT_CHARS.indexOf(activeChar);
    const nextIdx = (idx + delta + ALL_FONT_CHARS.length) % ALL_FONT_CHARS.length;
    selectChar(ALL_FONT_CHARS[nextIdx]);
  };

  const handleUndoChar = () => {
    if (currentStrokes.length === 0) return;
    dirtyRemoteRef.current = true;
    setGlyphs((prev) => ({
      ...prev,
      [activeChar]: (prev[activeChar] ?? []).slice(0, -1),
    }));
  };

  const handleClearChar = () => {
    if (currentStrokes.length === 0) return;
    dirtyRemoteRef.current = true;
    setGlyphs((prev) => {
      const next = { ...prev };
      delete next[activeChar];
      return next;
    });
  };

  const handleDownloadTtf = () => {
    if (drawnCharsCount === 0) {
      setStatusMsg("Draw at least one letter first to export your .ttf font.");
      return;
    }
    const buf = buildHandwritingTtfBuffer(fontName, glyphs, weight);
    downloadHandwritingTtf(fontName, buf);
    setStatusMsg("Downloaded .ttf font! Install it on any device or keep using it in Postd.");
  };

  const handleUseInCard = async () => {
    if (drawnCharsCount === 0) {
      setStatusMsg("Draw at least a few letters first!");
      return;
    }
    const fullBuf = buildHandwritingTtfBuffer(fontName, glyphs, weight);
    const ttfBase64 = arrayBufferToBase64(fullBuf);
    await ensureCustomFontLoaded(ttfBase64);
    const saved: SavedHandwritingFont = {
      name: fontName.trim() || "My Handwriting",
      weight,
      glyphs,
      updatedAt: Date.now(),
      ttfBase64,
    };
    saveHandwritingFont(saved);
    onApplyToCard?.(saved);
    onClose?.();
  };

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-[24px] border border-white/25 bg-[#fbfbfa]/95 shadow-[0_28px_80px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:rounded-[26px] dark:border-white/15 dark:bg-[#161618]/95 ${
        mode === "page" ? "mx-auto w-full max-w-3xl" : "max-h-[94dvh] w-full max-w-3xl"
      }`}
    >
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-black/8 px-3.5 py-2.5 sm:px-5 sm:py-3.5 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          {mode === "page" && (
            <Link
              href="/"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
              aria-label="Back to My Cards"
            >
              <LayoutGrid className="h-4 w-4" />
            </Link>
          )}
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm sm:h-9 sm:w-9">
            <PenTool className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-[14.5px] font-semibold tracking-tight text-neutral-900 sm:text-[16px] dark:text-white">
              Make Your Own Handwriting Font
            </h2>
            <p className="text-[11px] text-neutral-500 sm:text-[11.5px] dark:text-neutral-400">
              {drawnCharsCount} of {ALL_FONT_CHARS.length} characters drawn · Exports a real{" "}
              <code className="font-mono">.ttf</code> font
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <SyncStatusPill
            status={syncStatus}
            onClick={initialDraftId ? syncNow : handleOpenPhoneQr}
            compactOnMobile
          />
          {showQrButton && (
            <button
              type="button"
              data-font-qr-btn="true"
              onClick={handleOpenPhoneQr}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 sm:py-1.5 sm:text-xs ${
                qrOpen
                  ? "bg-sky-600 text-white"
                  : "border border-black/10 bg-white/80 text-neutral-800 hover:bg-black/6 dark:border-white/15 dark:bg-white/10 dark:text-neutral-100"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Pair iPhone / iPad</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Font Maker"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Workspace */}
      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain px-3.5 py-2.5 sm:space-y-4 sm:px-5 sm:py-4">
        {/* Optional QR Sync Box for iPhone / iPad */}
        {qrOpen && showQrButton && (
          <div
            data-font-qr-panel="true"
            className="flex flex-col items-center gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/[0.06] p-4 sm:flex-row dark:border-sky-400/25 dark:bg-sky-400/10"
          >
            {qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt="iPhone or iPad QR pairing code"
                className="h-32 w-32 shrink-0 rounded-xl bg-white p-1.5 shadow"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-neutral-900 dark:text-white">
                <Smartphone className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                <span>Draw letters on iPhone or iPad</span>
              </div>
              <p className="text-[11.5px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                {draftId
                  ? getSyncStatusSummary(syncStatus)
                  : "Scan this QR code with your iPhone or iPad camera. Every letter you draw appears here live!"}
              </p>
              {(hostname === "localhost" || hostname === "127.0.0.1") && (
                <label className="flex items-center gap-2 pt-1 text-[11px] text-neutral-500">
                  <span>Host LAN IP:</span>
                  <input
                    type="text"
                    value={lanIp}
                    onChange={(e) => {
                      lanIpManualRef.current = true;
                      setLanIp(e.target.value);
                    }}
                    className="w-32 rounded-lg border border-black/15 bg-white px-2 py-1 font-mono text-[11px] text-neutral-900 dark:border-white/15 dark:bg-neutral-800 dark:text-white"
                  />
                </label>
              )}
              <p className="truncate font-mono text-[10px] text-neutral-400">{phonePairUrl}</p>
              {draftId && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-font-sync-now="true"
                    onClick={syncNow}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white/85 px-2.5 py-1 text-[11px] font-medium text-neutral-800 hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-neutral-100"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${syncStatus.state === "syncing" ? "animate-spin" : ""}`}
                    />
                    <span>Sync Now</span>
                  </button>
                  <button
                    type="button"
                    data-font-stop-sync="true"
                    onClick={handleStopSync}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-500/18 dark:text-rose-300"
                  >
                    <X className="h-3 w-3" />
                    <span>Stop Sync</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Live Handwriting Preview Input */}
        <div className="rounded-2xl border border-amber-500/25 bg-[#FCF9F2] p-2.5 shadow-inner sm:p-3.5 dark:border-amber-400/25">
          <div className="mb-1 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-amber-900/70 sm:text-[10.5px]">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3 w-3" /> Live Font Preview
            </span>
            <span className={drawnCharsCount === 0 ? "hidden sm:inline" : "truncate"}>
              {drawnCharsCount === 0
                ? "Draw letters below to see your font live"
                : `${fontName || "My Handwriting"}`}
            </span>
          </div>
          <input
            type="text"
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            placeholder="Type anything to test your handwriting…"
            className="w-full bg-transparent text-xl text-[#2A211B] placeholder:text-neutral-400 focus:outline-none sm:text-3xl"
            style={{
              fontFamily:
                drawnCharsCount > 0
                  ? `"${CUSTOM_HANDWRITING_FONT_FAMILY}", var(--font-caveat), cursive`
                  : "var(--font-caveat), cursive",
            }}
          />
        </div>

        {/* Pad + Controls Split */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[236px_1fr] sm:gap-4">
          {/* Touch / Apple Pencil Glyph Pad */}
          <div className="flex flex-col items-center gap-2">
            <div
              className="relative flex aspect-[120/140] w-full touch-none select-none items-center justify-center overflow-hidden rounded-2xl border border-amber-800/20 bg-[#FAF5EB] shadow-inner sm:max-w-[236px]"
              style={
                vp.isCompactWidth
                  ? {
                      width: `${mobilePadW}px`,
                      touchAction: "none",
                      WebkitUserSelect: "none",
                      WebkitTouchCallout: "none",
                    }
                  : {
                      touchAction: "none",
                      WebkitUserSelect: "none",
                      WebkitTouchCallout: "none",
                    }
              }
            >
              <svg
                ref={svgRef}
                data-font-pad-svg="true"
                viewBox={`0 0 ${GLYPH_BOX_W} ${GLYPH_BOX_H}`}
                onPointerDown={handlePadPointerDown}
                onPointerMove={handlePadPointerMove}
                onPointerUp={(e) => finishPadStroke(e, false)}
                onPointerCancel={(e) => finishPadStroke(e, true)}
                style={{
                  touchAction: "none",
                  WebkitUserSelect: "none",
                  WebkitTouchCallout: "none",
                }}
                className="h-full w-full touch-none cursor-crosshair select-none"
                aria-label={`Draw character ${activeChar}`}
              >
                {/* Ruled Handwriting Guides */}
                <line
                  x1={8}
                  y1={GLYPH_ASCENDER_Y}
                  x2={GLYPH_BOX_W - 8}
                  y2={GLYPH_ASCENDER_Y}
                  stroke="#94A3B8"
                  strokeWidth={0.5}
                  strokeDasharray="2 3"
                  opacity={0.5}
                />
                <line
                  x1={8}
                  y1={GLYPH_XHEIGHT_Y}
                  x2={GLYPH_BOX_W - 8}
                  y2={GLYPH_XHEIGHT_Y}
                  stroke="#64748B"
                  strokeWidth={0.6}
                  strokeDasharray="3 3"
                  opacity={0.45}
                />
                <line
                  x1={8}
                  y1={GLYPH_BASELINE_Y}
                  x2={GLYPH_BOX_W - 8}
                  y2={GLYPH_BASELINE_Y}
                  stroke="#B45309"
                  strokeWidth={0.9}
                  opacity={0.55}
                />
                <line
                  x1={8}
                  y1={GLYPH_DESCENDER_Y}
                  x2={GLYPH_BOX_W - 8}
                  y2={GLYPH_DESCENDER_Y}
                  stroke="#94A3B8"
                  strokeWidth={0.5}
                  strokeDasharray="2 3"
                  opacity={0.45}
                />

                {/* Trace Guide Character */}
                <text
                  x={GLYPH_BOX_W / 2}
                  y={GLYPH_BASELINE_Y}
                  textAnchor="middle"
                  fontSize="74"
                  fontFamily="Georgia, serif"
                  fill="#78350F"
                  opacity={currentStrokes.length > 0 ? 0.08 : 0.16}
                  className="pointer-events-none select-none"
                >
                  {activeChar}
                </text>

                {currentStrokes.map((s) => (
                  <path key={s.id} d={strokeToSvgPath(s)} fill="#111827" />
                ))}
                <path ref={livePathRef} d="" fill="#111827" />
              </svg>

              <span className="pointer-events-none absolute top-2 left-2.5 rounded-full bg-black/8 px-2 py-0.5 font-mono text-[10.5px] font-bold text-neutral-700">
                {activeChar}
              </span>
            </div>

            <div
              className="flex w-full items-center justify-between gap-1 sm:max-w-[236px]"
              style={
                vp.isCompactWidth
                  ? { maxWidth: `${Math.max(mobilePadW, 220)}px` }
                  : undefined
              }
            >
              <button
                type="button"
                onClick={() => stepChar(-1)}
                className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
              >
                <ArrowLeft className="h-3 w-3" />
                <span>Prev</span>
              </button>

              <button
                type="button"
                onClick={handleUndoChar}
                disabled={currentStrokes.length === 0}
                title="Undo stroke"
                className="rounded-full p-1.5 text-neutral-600 hover:bg-black/6 disabled:opacity-35 dark:text-neutral-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleClearChar}
                disabled={currentStrokes.length === 0}
                title="Clear letter"
                className="rounded-full p-1.5 text-rose-600 hover:bg-rose-500/10 disabled:opacity-35"
              >
                <Eraser className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => stepChar(1)}
                className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                <span>Next</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Right Column: Settings + Character Picker Grid */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={fontName}
                onChange={(e) => {
                  dirtyRemoteRef.current = true;
                  setFontName(e.target.value);
                }}
                placeholder="Font name (e.g. Alex Script)"
                aria-label="Font name"
                className="min-w-[140px] flex-1 rounded-xl border border-black/12 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-900 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              />
              <div className="inline-flex rounded-full bg-black/6 p-0.5 text-[11px] font-semibold dark:bg-white/10">
                {(["thin", "regular", "bold"] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => {
                      dirtyRemoteRef.current = true;
                      setWeight(w);
                    }}
                    className={`rounded-full px-2.5 py-1 capitalize transition ${
                      weight === w
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-white"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            {/* Set Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-full bg-black/6 p-0.5 text-[11px] font-semibold dark:bg-white/10">
                {CHAR_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`whitespace-nowrap rounded-full px-3 py-1 transition ${
                      activeTab === t.id
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="text-[10.5px] text-neutral-500">
                Tip: missing uppercase auto-reuses lowercase
              </span>
            </div>

            {/* Character Tile Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-9">
              {currentTabChars.map((ch) => {
                const strokes = glyphs[ch] ?? [];
                const isDrawn = strokes.length > 0;
                const isSelected = activeChar === ch;
                return (
                  <button
                    key={ch}
                    type="button"
                    data-font-char={ch}
                    onClick={() => selectChar(ch)}
                    className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                      isSelected
                        ? "border-[#FA2D48] bg-[#FA2D48]/10 text-[#FA2D48] ring-2 ring-[#FA2D48]/30"
                        : isDrawn
                          ? "border-emerald-500/40 bg-emerald-500/[0.08] text-neutral-900 dark:text-white"
                          : "border-black/8 bg-white/75 text-neutral-500 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-neutral-400"
                    }`}
                  >
                    {isDrawn ? (
                      <svg
                        viewBox={`0 0 ${GLYPH_BOX_W} ${GLYPH_BOX_H}`}
                        className="h-7 w-6"
                        aria-hidden="true"
                      >
                        {strokes.map((st) => (
                          <path key={st.id} d={strokeToSvgPath(st)} fill="currentColor" />
                        ))}
                      </svg>
                    ) : (
                      <span>{ch}</span>
                    )}
                    <span className="sr-only">Character {ch}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {statusMsg && (
          <p
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="rounded-xl bg-emerald-500/12 px-3 py-2 text-center text-xs font-medium text-emerald-800 dark:text-emerald-300"
          >
            {statusMsg}
          </p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-black/8 bg-white/80 px-3.5 py-2.5 sm:px-5 sm:py-3 dark:border-white/10 dark:bg-neutral-900/80">
        <button
          type="button"
          data-download-ttf="true"
          onClick={handleDownloadTtf}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 shadow-xs transition hover:bg-black/5 sm:px-4 sm:py-2 dark:border-white/15 dark:bg-white/10 dark:text-white"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Download .ttf Font</span>
        </button>

        <div className="flex items-center gap-2">
          {mode === "page" && (
            <Link
              href="/compose"
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-neutral-800 sm:px-4 sm:py-2 dark:bg-white dark:text-neutral-900"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Done (Saved in Browser)</span>
            </Link>
          )}
          {onApplyToCard && (
            <button
              type="button"
              data-apply-handwriting-font="true"
              onClick={() => void handleUseInCard()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FA2D48] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#e11d48] sm:px-4 sm:py-2"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Use in Card</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface HandwritingFontModalProps extends HandwritingFontStudioProps {
  open: boolean;
  onClose: () => void;
}

export function HandwritingFontModal({
  open,
  onClose,
  ...rest
}: HandwritingFontModalProps) {
  useEscapeKey(open, onClose);
  if (!open) return null;
  return (
    <div
      onClick={onClose}
      data-font-maker-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label="Make Your Own Handwriting Font"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 backdrop-blur-md sm:p-4"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-3xl">
        <HandwritingFontStudio mode="modal" onClose={onClose} {...rest} />
      </div>
    </div>
  );
}
