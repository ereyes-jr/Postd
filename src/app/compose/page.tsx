"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useSearchParams } from "next/navigation";
import QRCode from "qrcode";
import { BookOpen, Gift, ImagePlus, Maximize2, Minimize2, Minus, Music, PanelLeft, PanelRight, Plus, QrCode, Sticker, Trash2, Type } from "lucide-react";
import {
  BRUSH_SIZES,
  INK_COLORS,
  createBlankCardPayload,
  type CardPanelSide,
  type CardPayload,
  type InkStroke,
  type InkTool,
  type PlacedSticker,
  type StickerSurface,
} from "@/lib/cardState";
import { decodeCardFromHash, encodeCardToHash } from "@/lib/compression";
import { useEscapeKey } from "@/lib/useEscapeKey";
import {
  saveThemeCustomAudio,
  saveThemeCustomCover,
  useThemeCustomAudio,
  useThemeCustomBulbs,
  useThemeCustomCover,
} from "@/lib/customOverrides";
import { fileToOptimizedDataUrl } from "@/lib/imageUpload";
import { ENVELOPE_THEMES, resolveEnvelopeSpec } from "@/lib/envelopes";
import { DEFAULT_MUSIC_TRACK_ID, stopMusic } from "@/lib/music";
import { playBulbChime, playGiftCardSlide } from "@/lib/sound";
import { splitSpreadStroke, type EraserKind } from "@/lib/ink";
import {
  getAvailableThemes,
  getThemeById,
  parseAspectRatio,
  PREFERRED_DEFAULT_THEME_ID,
} from "@/lib/themes";
import { MusicPickerModal } from "@/components/studio/MusicPickerModal";
import { HandwritingFontModal } from "@/components/studio/HandwritingFontModal";
import {
  buildCardSubsetFontEmbed,
  collectCardTextCharacters,
  ensureCustomFontLoaded,
  useSavedHandwritingFont,
} from "@/lib/handwritingFont";
import { type GuideStyle, PencilCanvas } from "@/components/studio/PencilCanvas";
import { SpreadInkOverlay } from "@/components/studio/SpreadInkOverlay";
import {
  StudioBottomStickerDock,
  type StickerDropLocation,
  type StickerPickResult,
} from "@/components/studio/StudioBottomStickerDock";
import { StickerLayer } from "@/components/studio/StickerLayer";
import {
  CoverArtworkModal,
  GiftCardModal,
  QrPairingModal,
  StudioBottomTextDock,
  StudioTopBar,
} from "@/components/studio/StudioToolbar";
import { StudioSideInkRail } from "@/components/studio/StudioSideInkRail";
import { CardFront } from "@/components/card/CardFront";
import { ZoomableStage, type StageTransform } from "@/components/studio/ZoomableStage";
import { YouTubeAudioHost } from "@/components/ui/YouTubeAudioHost";
import {
  deriveCardDisplayName,
  exportCardsBackup,
  generateCardId,
  getActiveCardCookie,
  getSaveConsent,
  getSavedCardById,
  LEGACY_DRAFT_STORAGE_KEY,
  readStoredCards,
  setSaveConsent,
  upsertSavedCard,
  useWorkspaceState,
  type SavedCardRecord,
} from "@/lib/workspaceStorage";

interface StrokeHistoryStacks {
  left: InkStroke[][];
  right: InkStroke[][];
}

type StudioViewMode = "envelope" | "cover" | "spread";
type InsideZoomMode = "spread" | "left" | "right";

const GUIDE_ORDER: GuideStyle[] = ["lined", "calligraphy", "dots", "off"];

const subscribeNoop = () => () => {};

function subscribeHash(cb: () => void): () => void {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

function getHashSnapshot(): string {
  return window.location.hash;
}

function ComposeStudioInner() {
  const searchParams = useSearchParams();
  const queryTheme = searchParams.get("theme");
  const queryDraftId = searchParams.get("draft");
  const queryCardId = searchParams.get("card");
  const queryNew = searchParams.get("new") === "1";
  const queryScratch = searchParams.get("scratch") === "1";

  const workspace = useWorkspaceState();
  const [activeCardId, setActiveCardId] = useState<string>(() => queryCardId || generateCardId());
  const [activeCardName, setActiveCardName] = useState<string | undefined>(undefined);

  const browserLocation = useSyncExternalStore(
    subscribeNoop,
    () => `${window.location.origin}|${window.location.port || "3000"}|${window.location.hostname}`,
    () => "|3000|localhost"
  );
  const [origin, detectedPort, hostname] = browserLocation.split("|");

  const urlHash = useSyncExternalStore(subscribeHash, getHashSnapshot, () => "");

  const hashPayload = useMemo(() => decodeCardFromHash(urlHash), [urlHash]);
  const defaultPayload = useMemo<CardPayload>(() => {
    const t = getThemeById(queryTheme ?? PREFERRED_DEFAULT_THEME_ID);
    return {
      ...createBlankCardPayload(t.id),
      greetingHeadline: t.defaultGreeting.headline,
      greetingBody: t.defaultGreeting.body,
      signature: t.defaultGreeting.signature,
    };
  }, [queryTheme]);

  // Keep draftPayload null until restored/edited, ensuring SSR and first client render match 100%
  const [draftPayload, setDraftPayload] = useState<CardPayload | null>(null);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(queryDraftId);
  const dirtyForSyncRef = useRef(false);
  const lastSyncedAtRef = useRef(0);
  const payload = draftPayload ?? hashPayload ?? defaultPayload;

  const updatePayload = useCallback(
    (updater: (prev: CardPayload) => CardPayload) => {
      dirtyForSyncRef.current = true;
      setDraftPayload((curr) => updater(curr ?? hashPayload ?? defaultPayload));
    },
    [hashPayload, defaultPayload]
  );

  // Studio All-Views Navigation & Writing Tools (always starts at Envelope first)
  const [viewMode, setViewMode] = useState<StudioViewMode>("envelope");
  const [activeViewTip, setActiveViewTip] = useState<StudioViewMode | null>(null);
  const [insideZoom, setInsideZoom] = useState<InsideZoomMode>("spread");
  const [focusCanvas, setFocusCanvas] = useState(false);
  const [stageTransform, setStageTransform] = useState<StageTransform>({
    scale: 1,
    tx: 0,
    ty: 0,
  });
  const [gestureActive, setGestureActive] = useState(false);
  const cancelTouchCallbacksRef = useRef<Set<() => void>>(new Set());
  const registerCancelTouch = useCallback((fn: () => void) => {
    cancelTouchCallbacksRef.current.add(fn);
    return () => {
      cancelTouchCallbacksRef.current.delete(fn);
    };
  }, []);
  const handleStageGestureStart = useCallback(() => {
    cancelTouchCallbacksRef.current.forEach((fn) => fn());
  }, []);
  const resetZoom = useCallback(() => {
    setStageTransform({ scale: 1, tx: 0, ty: 0 });
  }, []);
  const stepZoom = useCallback((delta: number) => {
    setStageTransform((prev) => {
      const nextScale = Math.max(1, Math.min(4, Math.round((prev.scale + delta) * 100) / 100));
      return nextScale <= 1.02 ? { scale: 1, tx: 0, ty: 0 } : { ...prev, scale: nextScale };
    });
  }, []);
  const [activeSide, setActiveSide] = useState<CardPanelSide>("left");
  const [inkColor, setInkColor] = useState<string>(INK_COLORS[0].hex);
  const [brushSize, setBrushSize] = useState<number>(BRUSH_SIZES[1].size);
  const [inkTool, setInkTool] = useState<InkTool>("fountain");
  const [selectMode, setSelectMode] = useState<boolean>(false);
  const [eraserMode, setEraserMode] = useState<boolean>(false);
  const [eraserKind, setEraserKind] = useState<EraserKind>("object");
  const [palmRejection, setPalmRejection] = useState<boolean>(false);
  const [guideStyle, setGuideStyle] = useState<GuideStyle>("lined");
  const [undoStacks, setUndoStacks] = useState<StrokeHistoryStacks>({ left: [], right: [] });
  const [redoStacks, setRedoStacks] = useState<StrokeHistoryStacks>({ left: [], right: [] });

  // Modals & Stickers
  const [textMode, setTextMode] = useState(false);
  const [fontMakerOpen, setFontMakerOpen] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const savedHandwritingFont = useSavedHandwritingFont();
  const [musicOpen, setMusicOpen] = useState(false);
  const [giftOpen, setGiftOpen] = useState(false);
  const [stickerMode, setStickerMode] = useState(false);
  const [dragHoverSurface, setDragHoverSurface] = useState<StickerSurface | null>(null);
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [popoverCloseTick, setPopoverCloseTick] = useState(0);
  const [qrOpen, setQrOpen] = useState(false);

  // Show one-time contextual spotlight per view (Envelope, Cover, Inside)
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        if (viewMode === "envelope") {
          const seen =
            window.localStorage.getItem("postd-seen-tip-envelope-v1") === "1" ||
            window.localStorage.getItem("postd-seen-view-tip-v1") === "1";
          setActiveViewTip(seen ? null : "envelope");
          return;
        }
        const key =
          viewMode === "cover"
            ? "postd-seen-tip-cover-v1"
            : "postd-seen-tip-spread-v1";
        setActiveViewTip(window.localStorage.getItem(key) === "1" ? null : viewMode);
      } catch {
        // Ignore restricted storage contexts
      }
    });
    return () => {
      active = false;
    };
  }, [viewMode]);

  const dismissViewTip = useCallback(() => {
    setActiveViewTip((curr) => {
      if (!curr) return null;
      try {
        if (curr === "envelope") {
          window.localStorage.setItem("postd-seen-tip-envelope-v1", "1");
          window.localStorage.setItem("postd-seen-view-tip-v1", "1");
        } else if (curr === "cover") {
          window.localStorage.setItem("postd-seen-tip-cover-v1", "1");
        } else {
          window.localStorage.setItem("postd-seen-tip-spread-v1", "1");
        }
      } catch {
        // Ignore restricted storage contexts
      }
      return null;
    });
  }, []);

  useEscapeKey(
    Boolean(activeViewTip && !(focusCanvas && viewMode === "spread")),
    dismissViewTip
  );

  // Pairing
  const [lanIp, setLanIp] = useState<string>(
    process.env.NEXT_PUBLIC_LAN_IP || "127.0.0.1"
  );
  const lanIpManuallyEditedRef = useRef(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);

  const availableThemes = useMemo(() => getAvailableThemes(), []);
  const theme = useMemo(() => getThemeById(payload.themeId), [payload.themeId]);
  const aspect = parseAspectRatio(theme.aspectRatio);
  const storedCover = useThemeCustomCover(theme.id);
  const storedBulbs = useThemeCustomBulbs(theme.id);
  const storedAudio = useThemeCustomAudio(theme.id);
  const selectedTrackId = payload.musicTrackId ?? DEFAULT_MUSIC_TRACK_ID;

  useEffect(() => () => stopMusic(), []);

  useEffect(() => {
    const base64 = payload.customFont?.ttfBase64 ?? savedHandwritingFont?.ttfBase64;
    if (base64) {
      void ensureCustomFontLoaded(base64);
    }
  }, [payload.customFont?.ttfBase64, savedHandwritingFont?.ttfBase64]);

  // Keep embedded subset .ttf synced with all characters used in the card
  const cardTextChars = useMemo(() => collectCardTextCharacters(payload), [payload]);
  useEffect(() => {
    if (payload.fontFamily !== "custom-handwriting" || !savedHandwritingFont) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const nextEmbed = buildCardSubsetFontEmbed(savedHandwritingFont, cardTextChars);
      if (nextEmbed && nextEmbed.ttfBase64 !== payload.customFont?.ttfBase64) {
        setDraftPayload((curr) => ({
          ...(curr ?? hashPayload ?? defaultPayload),
          customFont: nextEmbed,
        }));
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    payload.fontFamily,
    payload.customFont?.ttfBase64,
    savedHandwritingFont,
    cardTextChars,
    hashPayload,
    defaultPayload,
  ]);

  const effectiveCover = payload.customCoverDataUrl ?? storedCover;
  const effectiveBulbs = payload.customBulbs ?? storedBulbs;
  const activeBulbs = useMemo(
    () =>
      effectiveBulbs && effectiveBulbs.length > 0 ? effectiveBulbs : theme.bulbs,
    [effectiveBulbs, theme.bulbs]
  );

  const handleSelectTheme = useCallback(
    (nextThemeId: string) => {
      const nextTheme = getThemeById(nextThemeId);
      updatePayload((prev) => {
        const prevTheme = getThemeById(prev.themeId);
        const headlineUnmodified =
          !prev.greetingHeadline ||
          prev.greetingHeadline === prevTheme.defaultGreeting.headline;
        const bodyUnmodified =
          !prev.greetingBody || prev.greetingBody === prevTheme.defaultGreeting.body;

        return {
          ...prev,
          themeId: nextTheme.id,
          variantId: nextTheme.variants?.[0]?.id,
          ...(prev.customCoverDataUrl?.startsWith("data:image/svg+xml")
            ? { customCoverDataUrl: undefined }
            : {}),
          greetingHeadline: headlineUnmodified
            ? nextTheme.defaultGreeting.headline
            : prev.greetingHeadline,
          greetingBody: bodyUnmodified
            ? nextTheme.defaultGreeting.body
            : prev.greetingBody,
        };
      });
    },
    [updatePayload]
  );

  const litBulbs = useMemo<Record<string, boolean>>(
    () => Object.fromEntries(activeBulbs.map((b) => [b.id, true])),
    [activeBulbs]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const pairUrl = useMemo(() => {
    const base =
      origin && hostname !== "localhost" && hostname !== "127.0.0.1"
        ? `${origin}/compose`
        : `http://${lanIp.trim() || "127.0.0.1"}:${detectedPort || "3000"}/compose`;
    return activeDraftId ? `${base}?draft=${encodeURIComponent(activeDraftId)}` : base;
  }, [origin, hostname, lanIp, detectedPort, activeDraftId]);

  // Hydrate active draft from ?draft=<id> (remote sync), ?card=<id>, or local workspace storage
  useEffect(() => {
    let active = true;
    if (queryDraftId) {
      fetch(`/api/drafts/${encodeURIComponent(queryDraftId)}`)
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ id: string; payload: CardPayload; updatedAt: number }>)
            : null
        )
        .then((data) => {
          if (!active || !data?.payload) return;
          lastSyncedAtRef.current = data.updatedAt;
          dirtyForSyncRef.current = false;
          setDraftPayload(data.payload);
          setActiveDraftId(data.id);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }

    if (queryCardId) {
      queueMicrotask(() => {
        if (!active) return;
        const found = getSavedCardById(queryCardId);
        if (found) {
          dirtyForSyncRef.current = false;
          setActiveCardId(found.id);
          setActiveCardName(found.name);
          setDraftPayload(found.payload);
        }
      });
      return () => {
        active = false;
      };
    }

    if (queryScratch) {
      queueMicrotask(() => {
        if (!active) return;
        try {
          const raw = window.sessionStorage.getItem("postd-pending-scratch-card");
          if (raw) {
            window.sessionStorage.removeItem("postd-pending-scratch-card");
            const parsed = JSON.parse(raw) as CardPayload;
            if (parsed && parsed.v === 1) {
              dirtyForSyncRef.current = false;
              setActiveCardId(generateCardId());
              setActiveCardName("Custom Card");
              setDraftPayload(parsed);
            }
          }
        } catch {
          // Ignore malformed scratch payload
        }
      });
      return () => {
        active = false;
      };
    }

    if (queryNew) {
      queueMicrotask(() => {
        if (!active) return;
        setActiveCardId(generateCardId());
        setActiveCardName(undefined);
      });
      return () => {
        active = false;
      };
    }

    if (!urlHash) {
      queueMicrotask(() => {
        if (!active) return;
        try {
          if (getSaveConsent() === "accepted") {
            const cookieId = getActiveCardCookie();
            const stored = readStoredCards();
            const picked =
              (cookieId ? stored.find((c) => c.id === cookieId) : undefined) ?? stored[0];
            if (picked) {
              dirtyForSyncRef.current = false;
              setActiveCardId(picked.id);
              setActiveCardName(picked.name);
              setDraftPayload(picked.payload);
              return;
            }
          }
          const raw = window.localStorage.getItem(LEGACY_DRAFT_STORAGE_KEY);
          if (!raw) return;
          const parsed = JSON.parse(raw) as CardPayload;
          if (parsed && parsed.v === 1 && getSaveConsent() === "accepted") {
            dirtyForSyncRef.current = false;
            setDraftPayload(parsed);
          }
        } catch {
          // Ignore malformed stored drafts
        }
      });
    }

    return () => {
      active = false;
    };
  }, [queryDraftId, queryCardId, queryScratch, queryNew, urlHash]);

  // Auto-save active card into local workspace when browser save consent is accepted
  useEffect(() => {
    if (!draftPayload || getSaveConsent() !== "accepted") return undefined;
    const timer = window.setTimeout(() => {
      upsertSavedCard({
        id: activeCardId,
        name: activeCardName,
        payload: draftPayload,
      });
    }, 280);
    return () => window.clearTimeout(timer);
  }, [draftPayload, activeCardId, activeCardName]);

  // Push local edits to live D1 draft session whenever synced across PC <-> iPad
  useEffect(() => {
    if (!activeDraftId || !draftPayload || !dirtyForSyncRef.current) return undefined;
    const timer = window.setTimeout(() => {
      fetch(`/api/drafts/${encodeURIComponent(activeDraftId)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: draftPayload }),
      })
        .then((res) => (res.ok ? (res.json() as Promise<{ updatedAt: number }>) : null))
        .then((data) => {
          if (data?.updatedAt) {
            lastSyncedAtRef.current = data.updatedAt;
            dirtyForSyncRef.current = false;
          }
        })
        .catch(() => {});
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeDraftId, draftPayload]);

  // Pull incoming edits from paired device while tab is active
  useEffect(() => {
    if (!activeDraftId) return undefined;
    const interval = window.setInterval(() => {
      if (document.visibilityState !== "visible" || dirtyForSyncRef.current) return;
      fetch(`/api/drafts/${encodeURIComponent(activeDraftId)}`)
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ payload: CardPayload; updatedAt: number }>)
            : null
        )
        .then((data) => {
          if (!data?.payload || dirtyForSyncRef.current) return;
          if (data.updatedAt > lastSyncedAtRef.current) {
            lastSyncedAtRef.current = data.updatedAt;
            setDraftPayload(data.payload);
          }
        })
        .catch(() => {});
    }, 1500);
    return () => window.clearInterval(interval);
  }, [activeDraftId]);

  const handleOpenQr = useCallback(() => {
    setQrOpen(true);
    fetch("/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payload,
        draftId: activeDraftId ?? undefined,
      }),
    })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ id: string; updatedAt: number; lanIp?: string | null }>)
          : null
      )
      .then((data) => {
        if (!data?.id) return;
        setActiveDraftId(data.id);
        lastSyncedAtRef.current = data.updatedAt;
        dirtyForSyncRef.current = false;
        if (data.lanIp && !lanIpManuallyEditedRef.current) {
          setLanIp(data.lanIp);
        }
      })
      .catch(() => {});
  }, [payload, activeDraftId]);

  const handleResetDraft = useCallback(() => {
    dirtyForSyncRef.current = false;
    lastSyncedAtRef.current = 0;
    setActiveDraftId(null);
    setActiveCardId(generateCardId());
    setActiveCardName(undefined);
    setUndoStacks({ left: [], right: [] });
    setRedoStacks({ left: [], right: [] });
    setSelectedStickerId(null);
    setTextMode(false);
    setDraftPayload(defaultPayload);
    showToast("Started a fresh blank card");
  }, [defaultPayload, showToast]);

  useEffect(() => {
    if (!qrOpen) return;
    let active = true;
    QRCode.toDataURL(pairUrl, { width: 320, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [qrOpen, pairUrl]);

  const pushUndo = useCallback((side: CardPanelSide, snapshot: InkStroke[]) => {
    setUndoStacks((u) => ({
      ...u,
      [side]: [...u[side], snapshot].slice(-40),
    }));
    setRedoStacks((r) => ({ ...r, [side]: [] }));
  }, []);

  const handleCommitStroke = useCallback(
    (side: CardPanelSide, stroke: InkStroke) => {
      setActiveSide(side);
      const before = side === "left" ? payload.leftStrokes : payload.rightStrokes;
      pushUndo(side, before);
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: side === "left" ? [...prev.leftStrokes, stroke] : prev.leftStrokes,
        rightStrokes: side === "right" ? [...prev.rightStrokes, stroke] : prev.rightStrokes,
      }));
    },
    [payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload]
  );

  const handleUndo = useCallback(() => {
    const stack = undoStacks[activeSide];
    if (stack.length === 0) return;
    const prevSnapshot = stack[stack.length - 1];
    const currentList = activeSide === "left" ? payload.leftStrokes : payload.rightStrokes;

    setUndoStacks((u) => ({
      ...u,
      [activeSide]: u[activeSide].slice(0, -1),
    }));
    setRedoStacks((r) => ({
      ...r,
      [activeSide]: [...r[activeSide], currentList].slice(-40),
    }));
    updatePayload((prev) =>
      activeSide === "left"
        ? { ...prev, leftStrokes: prevSnapshot }
        : { ...prev, rightStrokes: prevSnapshot }
    );
  }, [activeSide, undoStacks, payload.leftStrokes, payload.rightStrokes, updatePayload]);

  const handleRedo = useCallback(() => {
    const stack = redoStacks[activeSide];
    if (stack.length === 0) return;
    const restoredSnapshot = stack[stack.length - 1];
    const currentList = activeSide === "left" ? payload.leftStrokes : payload.rightStrokes;

    setRedoStacks((r) => ({
      ...r,
      [activeSide]: r[activeSide].slice(0, -1),
    }));
    setUndoStacks((u) => ({
      ...u,
      [activeSide]: [...u[activeSide], currentList].slice(-40),
    }));
    updatePayload((prev) =>
      activeSide === "left"
        ? { ...prev, leftStrokes: restoredSnapshot }
        : { ...prev, rightStrokes: restoredSnapshot }
    );
  }, [activeSide, redoStacks, payload.leftStrokes, payload.rightStrokes, updatePayload]);

  const handleClear = useCallback(() => {
    const currentList = activeSide === "left" ? payload.leftStrokes : payload.rightStrokes;
    if (currentList.length === 0) return;
    pushUndo(activeSide, currentList);
    updatePayload((prev) =>
      activeSide === "left"
        ? { ...prev, leftStrokes: [] }
        : { ...prev, rightStrokes: [] }
    );
  }, [activeSide, payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload]);

  const handleEraseStroke = useCallback(
    (side: CardPanelSide, strokeId: string) => {
      setActiveSide(side);
      const currentList = side === "left" ? payload.leftStrokes : payload.rightStrokes;
      const filtered = currentList.filter((s) => s.id !== strokeId);
      if (filtered.length === currentList.length) return;
      pushUndo(side, currentList);
      updatePayload((prev) =>
        side === "left"
          ? { ...prev, leftStrokes: prev.leftStrokes.filter((s) => s.id !== strokeId) }
          : { ...prev, rightStrokes: prev.rightStrokes.filter((s) => s.id !== strokeId) }
      );
    },
    [payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload]
  );

  const handleReplaceStrokes = useCallback(
    (side: CardPanelSide, nextStrokes: InkStroke[], recordUndoSnapshot: boolean) => {
      setActiveSide(side);
      if (recordUndoSnapshot) {
        const before = side === "left" ? payload.leftStrokes : payload.rightStrokes;
        pushUndo(side, before);
      }
      updatePayload((prev) =>
        side === "left"
          ? { ...prev, leftStrokes: nextStrokes }
          : { ...prev, rightStrokes: nextStrokes }
      );
    },
    [payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload]
  );

  const handleCommitSpreadStroke = useCallback(
    (spreadStroke: InkStroke) => {
      const { left, right } = splitSpreadStroke(spreadStroke);
      if (left.length === 0 && right.length === 0) return;
      if (left.length > 0) pushUndo("left", payload.leftStrokes);
      if (right.length > 0) pushUndo("right", payload.rightStrokes);
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: left.length > 0 ? [...prev.leftStrokes, ...left] : prev.leftStrokes,
        rightStrokes: right.length > 0 ? [...prev.rightStrokes, ...right] : prev.rightStrokes,
      }));
    },
    [payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload],
  );

  const handleEraseSpreadStrokes = useCallback(
    (nextLeft: InkStroke[], nextRight: InkStroke[], recordUndoSnapshot: boolean) => {
      if (recordUndoSnapshot) {
        if (nextLeft.length !== payload.leftStrokes.length || nextLeft !== payload.leftStrokes) {
          pushUndo("left", payload.leftStrokes);
        }
        if (nextRight.length !== payload.rightStrokes.length || nextRight !== payload.rightStrokes) {
          pushUndo("right", payload.rightStrokes);
        }
      }
      updatePayload((prev) => ({
        ...prev,
        leftStrokes: nextLeft,
        rightStrokes: nextRight,
      }));
    },
    [payload.leftStrokes, payload.rightStrokes, pushUndo, updatePayload],
  );

  const handleCycleGuideStyle = useCallback(() => {
    setGuideStyle((curr) => {
      const idx = GUIDE_ORDER.indexOf(curr);
      return GUIDE_ORDER[(idx + 1) % GUIDE_ORDER.length];
    });
  }, []);

  const targetStickerSurface: StickerSurface =
    viewMode === "cover" || viewMode === "envelope"
      ? "front"
      : insideZoom === "left"
        ? "left"
        : insideZoom === "right"
          ? "right"
          : activeSide;

  const handleAddSticker = useCallback(
    (pick: StickerPickResult, drop?: StickerDropLocation) => {
      if (viewMode === "envelope" && !drop) {
        setViewMode("cover");
      }
      const surface: StickerSurface = drop ? drop.surface : targetStickerSurface;
      if (surface === "left" || surface === "right") {
        setActiveSide(surface);
      }
      const count = (payload.stickers ?? []).filter((s) => s.surface === surface).length;
      const offset = (count % 4) * 18 - 18;
      const id = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const created: PlacedSticker = {
        id,
        stickerId: pick.stickerId,
        surface,
        x: drop ? drop.x : 210 + offset,
        y: drop ? drop.y : 260 + offset,
        scale: 1,
        rotation: 0,
        ...(typeof pick.pokemonId === "number" ? { pokemonId: pick.pokemonId } : {}),
        ...(pick.imageUrl ? { imageUrl: pick.imageUrl } : {}),
        ...(pick.customDataUrl ? { customDataUrl: pick.customDataUrl } : {}),
      };
      updatePayload((prev) => ({
        ...prev,
        stickers: [...(prev.stickers ?? []), created],
      }));
      setSelectedStickerId(id);
      playGiftCardSlide();
    },
    [viewMode, targetStickerSurface, payload.stickers, updatePayload]
  );

  const handleUpdateSticker = useCallback(
    (id: string, patch: Partial<PlacedSticker>) => {
      updatePayload((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    [updatePayload]
  );

  const handleDuplicateSticker = useCallback(
    (id: string) => {
      const src = (payload.stickers ?? []).find((s) => s.id === id);
      if (!src) return;
      const copyId = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const dup: PlacedSticker = {
        ...src,
        id: copyId,
        x: Math.min(390, src.x + 22),
        y: Math.min(540, src.y + 22),
      };
      updatePayload((prev) => ({
        ...prev,
        stickers: [...(prev.stickers ?? []), dup],
      }));
      setSelectedStickerId(copyId);
    },
    [payload.stickers, updatePayload]
  );

  const handleDeleteSticker = useCallback(
    (id: string) => {
      updatePayload((prev) => ({
        ...prev,
        stickers: (prev.stickers ?? []).filter((s) => s.id !== id),
      }));
      setSelectedStickerId((curr) => (curr === id ? null : curr));
    },
    [updatePayload]
  );

  const hashString = useMemo(() => encodeCardToHash(payload), [payload]);
  const viewerHref = `/card${hashString}`;

  const handleExportCurrentCardBackup = useCallback(() => {
    const now = Date.now();
    const record: SavedCardRecord = {
      id: activeCardId,
      name: activeCardName || deriveCardDisplayName(payload, getThemeById(payload.themeId).name),
      createdAt: now,
      updatedAt: now,
      payload,
    };
    const slug = (payload.recipient.trim() || "greeting-card")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    exportCardsBackup([record], `postd-card-${slug || "backup"}.json`);
    showToast("Downloaded card backup (.json)");
  }, [activeCardId, activeCardName, payload, showToast]);

  const handleUploadCover = async (file: File) => {
    try {
      const dataUrl = await fileToOptimizedDataUrl(file);
      saveThemeCustomCover(theme.id, dataUrl);
      updatePayload((prev) => ({ ...prev, customCoverDataUrl: dataUrl }));
      showToast("Cover photo applied");
    } catch {
      showToast("Could not read selected image");
    }
  };

  const handleClearCover = () => {
    saveThemeCustomCover(theme.id, null);
    updatePayload((prev) => ({ ...prev, customCoverDataUrl: undefined }));
    showToast("Removed custom cover photo");
  };

  const activeStrokes =
    activeSide === "left" ? payload.leftStrokes : payload.rightStrokes;

  const envSpec = resolveEnvelopeSpec(theme, payload.envelopeThemeId);
  const isFocusSpread = focusCanvas && viewMode === "spread";
  const stageHeightCss = isFocusSpread
    ? stickerMode
      ? "calc(100dvh - 235px)"
      : textMode
        ? "calc(100dvh - 180px)"
        : "calc(100dvh - 78px)"
    : stickerMode
      ? "calc(100dvh - 300px)"
      : textMode
        ? "calc(100dvh - 255px)"
        : "calc(100dvh - 134px)";

  return (
    <main
      id="main-content"
      className={`studio-no-select relative flex min-h-dvh w-full flex-col items-center justify-between overflow-hidden ${
        isFocusSpread
          ? stickerMode
            ? "pb-36 pt-1"
            : textMode
              ? "pb-24 pt-1"
              : "pb-16 pt-1"
          : stickerMode
            ? "pb-40"
            : viewMode === "spread"
              ? textMode
                ? "pb-28"
                : "pb-16"
              : "pb-16"
      }`}
      style={{ background: theme.palette.backdropGradient }}
    >
      <YouTubeAudioHost soundEnabled />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/25 bg-neutral-900/85 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-xl"
        >
          {toast}
        </div>
      )}

      {!isFocusSpread && (
        <StudioTopBar
          homeHref="/"
          viewerHref={viewerHref}
          viewMode={viewMode}
          onChangeViewMode={(nextView) => {
            setViewMode(nextView);
            if (nextView === "envelope") setStickerMode(false);
            if (activeViewTip) dismissViewTip();
          }}
          themes={availableThemes}
          selectedThemeId={theme.id}
          onSelectTheme={handleSelectTheme}
          palmRejection={palmRejection}
          onTogglePalmRejection={() => setPalmRejection((p) => !p)}
          guideStyle={guideStyle}
          onCycleGuideStyle={handleCycleGuideStyle}
          isSynced={Boolean(activeDraftId)}
          elevateForTip={
            activeViewTip === "envelope" || activeViewTip === "spread"
          }
          saveConsent={workspace.consent}
          onEnableSaveConsent={() => {
            setSaveConsent("accepted");
            upsertSavedCard({
              id: activeCardId,
              name: activeCardName,
              payload,
              forceSave: true,
            });
            showToast("Local browser save enabled");
          }}
          onResetDraft={handleResetDraft}
          onExportBackup={handleExportCurrentCardBackup}
          onOpenCover={() => setCoverOpen(true)}
          onOpenQr={handleOpenQr}
        />
      )}

      {/* Contextual Cover Row (always shows Theme Switcher + Photo + Stickers when in Cover view) */}
      {!isFocusSpread && viewMode === "cover" && (
        <div
          data-cover-subbar="true"
          className={`${
            activeViewTip === "cover" ? "z-50" : "z-20"
          } mt-2 flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/80 px-2.5 py-1 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80`}
        >
          <select
            aria-label="Card theme for cover"
            value={theme.id}
            onChange={(e) => handleSelectTheme(e.target.value)}
            className="max-w-[190px] truncate rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-neutral-800 focus:outline-none dark:border-white/15 dark:bg-neutral-800 dark:text-neutral-100"
          >
            <optgroup label="Starter Themes">
              {availableThemes
                .filter((t) => !t.isPrivate && !t.artist)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </optgroup>
            {availableThemes.some((t) => !t.isPrivate && Boolean(t.artist)) && (
              <optgroup label="Featured Artists">
                {availableThemes
                  .filter((t) => !t.isPrivate && Boolean(t.artist))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.artist?.name}
                    </option>
                  ))}
              </optgroup>
            )}
            {availableThemes.some((t) => t.isPrivate) && (
              <optgroup label="Collection">
                {availableThemes
                  .filter((t) => t.isPrivate)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
              </optgroup>
            )}
          </select>

          <button
            type="button"
            onClick={() => setCoverOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-1 text-[11.5px] font-semibold text-neutral-800 transition hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
          >
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{effectiveCover ? "Change Photo" : "Upload Cover"}</span>
          </button>

          {effectiveCover && (
            <button
              type="button"
              onClick={handleClearCover}
              className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              <span>Use Theme</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={stickerMode}
            onClick={() => {
              setEraserMode(false);
              setTextMode(false);
              setStickerMode((s) => !s);
            }}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
              stickerMode
                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
            }`}
          >
            <Sticker className="h-3.5 w-3.5" />
            <span>Stickers</span>
          </button>
        </div>
      )}

      {/* One-Time Contextual Dimmed Spotlights for Envelope, Cover & Inside */}
      {activeViewTip && !isFocusSpread && (
        <div
          onClick={dismissViewTip}
          data-view-spotlight={activeViewTip}
          className={`fixed inset-0 z-40 flex flex-col items-center bg-black/48 backdrop-blur-[2px] ${
            activeViewTip === "spread"
              ? "justify-center px-4"
              : activeViewTip === "cover"
                ? "pt-28"
                : "pt-16"
          }`}
        >
          {activeViewTip === "envelope" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-4 mt-1 flex max-w-sm flex-col items-center rounded-2xl border border-white/25 bg-white/95 p-4 text-center shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
            >
              <div className="-mt-5 mb-1.5 h-2.5 w-2.5 rotate-45 border-t border-l border-white/25 bg-white dark:bg-neutral-900" />
              <p className="text-[13px] font-semibold text-neutral-900 dark:text-white">
                Switch parts of your card up here
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                Start by styling your <strong>Envelope</strong>, then tap{" "}
                <strong>Cover</strong> or <strong>Inside</strong> at the top
                whenever you&apos;re ready.
              </p>
              <button
                type="button"
                onClick={dismissViewTip}
                className="mt-3 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Got it
              </button>
            </div>
          )}

          {activeViewTip === "cover" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="mx-4 mt-1 flex max-w-sm flex-col items-center rounded-2xl border border-white/25 bg-white/95 p-4 text-center shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
            >
              <div className="-mt-5 mb-1.5 h-2.5 w-2.5 rotate-45 border-t border-l border-white/25 bg-white dark:bg-neutral-900" />
              <p className="text-[13px] font-semibold text-neutral-900 dark:text-white">
                Customize your front cover
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-neutral-600 dark:text-neutral-300">
                Switch themes, upload your own <strong>Cover Photo</strong>, or
                add <strong>Stickers</strong> right from this bar. When you&apos;re
                done, tap <strong>Inside</strong> above.
              </p>
              <button
                type="button"
                onClick={dismissViewTip}
                className="mt-3 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Got it
              </button>
            </div>
          )}

          {activeViewTip === "spread" && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-md flex-col gap-3 rounded-[24px] border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
            >
              <div className="text-center">
                <p className="text-[14px] font-semibold text-neutral-900 dark:text-white">
                  Make the inside yours
                </p>
                <p className="mt-0.5 text-[11.5px] text-neutral-500 dark:text-neutral-400">
                  Three helpful tools around your canvas:
                </p>
              </div>

              <div className="space-y-2 text-left">
                <div className="flex items-start gap-2.5 rounded-2xl border border-sky-500/20 bg-sky-500/[0.07] p-3 dark:border-sky-400/20 dark:bg-sky-400/10">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-sky-600/15 text-sky-700 dark:text-sky-300">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <div className="text-[12px] leading-snug text-neutral-700 dark:text-neutral-200">
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      Pair iPad via QR Code (top right •••)
                    </p>
                    <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                      Open the <strong>•••</strong> menu above and tap{" "}
                      <strong>Pair iPad</strong> to write live with Apple Pencil
                      across both screens.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/[0.08] p-3 dark:border-amber-400/25 dark:bg-amber-400/10">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-600/15 text-amber-800 dark:text-amber-300">
                    <Type className="h-4 w-4" />
                  </span>
                  <div className="text-[12px] leading-snug text-neutral-700 dark:text-neutral-200">
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      No stylus? Type or Make Your Own Font (bottom bar)
                    </p>
                    <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                      Tap <strong>Text</strong> below to type a personal letter on
                      the left page, or tap <strong>Make My Font</strong> to turn
                      your handwriting into a downloadable <code>.ttf</code> font.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.07] p-3 dark:border-emerald-400/20 dark:bg-emerald-400/10">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
                    <Gift className="h-4 w-4" />
                  </span>
                  <div className="text-[12px] leading-snug text-neutral-700 dark:text-neutral-200">
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      Tuck in a Gift Card (bottom bar)
                    </p>
                    <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                      Tap <strong>Gift Card</strong> at the bottom to slip a
                      surprise gift code inside—it falls out when opened.
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={dismissViewTip}
                className="w-full rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Got it
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Studio Stage */}
      <div className="flex flex-1 w-full flex-col items-center justify-center px-2 py-1 sm:px-3">
        {viewMode === "spread" && (
          <>
            <ZoomableStage
              transform={stageTransform}
              onChange={setStageTransform}
              allowSingleFingerPan={palmRejection}
              onGestureActiveChange={setGestureActive}
              onGestureStart={handleStageGestureStart}
              onTwoFingerTap={() => {
                if (undoStacks[activeSide].length > 0) {
                  handleUndo();
                  showToast("Undo");
                }
              }}
              onThreeFingerTap={() => {
                if (redoStacks[activeSide].length > 0) {
                  handleRedo();
                  showToast("Redo");
                }
              }}
              onResetZoom={() => {
                resetZoom();
                showToast("Fit to screen (100%)");
              }}
              className="w-full"
              style={{ height: stageHeightCss, minHeight: "300px" }}
            >
              {insideZoom === "spread" ? (
                <div
                  data-compose-spread="true"
                  className="relative flex items-stretch justify-center rounded-[18px] shadow-[0_26px_65px_rgba(0,0,0,0.42)] ring-1 ring-black/15"
                  style={{
                    width: `min(96vw, calc(${stageHeightCss} * ${aspect * 2}))`,
                    aspectRatio: `${aspect * 2}`,
                  }}
                >
                  <div className="h-full w-1/2">
                    <PencilCanvas
                      theme={theme}
                      payload={payload}
                      activeSide="left"
                      inkColor={inkColor}
                      brushSize={brushSize}
                      inkTool={inkTool}
                      selectMode={selectMode}
                      textMode={textMode}
                      eraserMode={eraserMode}
                      eraserKind={eraserKind}
                      palmRejection={palmRejection}
                      guideStyle={guideStyle}
                      isActivePanel={activeSide === "left"}
                      onActivatePanel={() => {
                        setActiveSide("left");
                        setSelectedStickerId(null);
                        setPopoverCloseTick((n) => n + 1);
                      }}
                      onUpdatePayload={(patch) => updatePayload((prev) => ({ ...prev, ...patch }))}
                      onEnterTextMode={() => {
                        setTextMode(true);
                        setEraserMode(false);
                        setSelectedStickerId(null);
                      }}
                      spreadJoined
                      fillContainer
                      gestureActive={gestureActive}
                      isStickerDropTarget={dragHoverSurface === "left"}
                      registerCancelTouch={registerCancelTouch}
                      onCommitStroke={handleCommitStroke}
                      onEraseStroke={handleEraseStroke}
                      onReplaceStrokes={handleReplaceStrokes}
                      onPenDetected={() => setPalmRejection(true)}
                    >
                      <StickerLayer
                        stickers={payload.stickers ?? []}
                        surface="left"
                        selectedId={selectedStickerId}
                        onSelect={setSelectedStickerId}
                        onUpdate={handleUpdateSticker}
                        onDuplicate={handleDuplicateSticker}
                        onDelete={handleDeleteSticker}
                      />
                    </PencilCanvas>
                  </div>
                  <div className="h-full w-1/2">
                    <PencilCanvas
                      theme={theme}
                      payload={payload}
                      activeSide="right"
                      inkColor={inkColor}
                      brushSize={brushSize}
                      inkTool={inkTool}
                      selectMode={selectMode}
                      textMode={textMode}
                      eraserMode={eraserMode}
                      eraserKind={eraserKind}
                      palmRejection={palmRejection}
                      guideStyle={guideStyle}
                      isActivePanel={activeSide === "right"}
                      onActivatePanel={() => {
                        setActiveSide("right");
                        setSelectedStickerId(null);
                        setPopoverCloseTick((n) => n + 1);
                      }}
                      onUpdatePayload={(patch) => updatePayload((prev) => ({ ...prev, ...patch }))}
                      onEnterTextMode={() => {
                        setTextMode(true);
                        setEraserMode(false);
                        setSelectedStickerId(null);
                      }}
                      spreadJoined
                      fillContainer
                      gestureActive={gestureActive}
                      isStickerDropTarget={dragHoverSurface === "right"}
                      registerCancelTouch={registerCancelTouch}
                      onCommitStroke={handleCommitStroke}
                      onEraseStroke={handleEraseStroke}
                      onReplaceStrokes={handleReplaceStrokes}
                      onPenDetected={() => setPalmRejection(true)}
                    >
                      <StickerLayer
                        stickers={payload.stickers ?? []}
                        surface="right"
                        selectedId={selectedStickerId}
                        onSelect={setSelectedStickerId}
                        onUpdate={handleUpdateSticker}
                        onDuplicate={handleDuplicateSticker}
                        onDelete={handleDeleteSticker}
                      />
                    </PencilCanvas>
                  </div>
                  <SpreadInkOverlay
                    leftStrokes={payload.leftStrokes}
                    rightStrokes={payload.rightStrokes}
                    inkColor={inkColor}
                    brushSize={brushSize}
                    inkTool={inkTool}
                    eraserMode={eraserMode}
                    eraserKind={eraserKind}
                    palmRejection={palmRejection}
                    disabled={textMode || stickerMode || selectMode}
                    gestureActive={gestureActive}
                    registerCancelTouch={registerCancelTouch}
                    onPenDetected={() => setPalmRejection(true)}
                    onActivateSide={(side) => {
                      setActiveSide(side);
                      setSelectedStickerId(null);
                      setPopoverCloseTick((n) => n + 1);
                    }}
                    onCommitSpreadStroke={handleCommitSpreadStroke}
                    onEraseSpreadStrokes={handleEraseSpreadStrokes}
                  />
                </div>
              ) : (
                <div
                  data-compose-single-page={insideZoom}
                  className="relative flex items-center justify-center"
                  style={{
                    width: `min(94vw, calc(${stageHeightCss} * ${aspect}))`,
                    aspectRatio: `${aspect}`,
                  }}
                >
                  <PencilCanvas
                    theme={theme}
                    payload={payload}
                    activeSide={insideZoom}
                    inkColor={inkColor}
                    brushSize={brushSize}
                    inkTool={inkTool}
                    selectMode={selectMode}
                    textMode={textMode}
                    eraserMode={eraserMode}
                    eraserKind={eraserKind}
                    palmRejection={palmRejection}
                    guideStyle={guideStyle}
                    isActivePanel
                    onActivatePanel={() => {
                      setSelectedStickerId(null);
                      setPopoverCloseTick((n) => n + 1);
                    }}
                    onUpdatePayload={(patch) => updatePayload((prev) => ({ ...prev, ...patch }))}
                    onEnterTextMode={() => {
                      setTextMode(true);
                      setEraserMode(false);
                      setSelectedStickerId(null);
                    }}
                    fillContainer
                    gestureActive={gestureActive}
                    isStickerDropTarget={dragHoverSurface === insideZoom}
                    registerCancelTouch={registerCancelTouch}
                    onCommitStroke={handleCommitStroke}
                    onEraseStroke={handleEraseStroke}
                    onReplaceStrokes={handleReplaceStrokes}
                    onPenDetected={() => setPalmRejection(true)}
                  >
                    <StickerLayer
                      stickers={payload.stickers ?? []}
                      surface={insideZoom}
                      selectedId={selectedStickerId}
                      onSelect={setSelectedStickerId}
                      onUpdate={handleUpdateSticker}
                      onDuplicate={handleDuplicateSticker}
                      onDelete={handleDeleteSticker}
                    />
                  </PencilCanvas>
                </div>
              )}
            </ZoomableStage>
          </>
        )}

        {viewMode === "cover" && (
          <div className="flex flex-col items-center gap-3">
            <div
              onPointerDown={() => setSelectedStickerId(null)}
              data-sticker-drop-surface="front"
              className={`relative min-h-[300px] ${
                stickerMode
                  ? "h-[calc(100dvh-345px)] max-h-[460px]"
                  : "h-[calc(100dvh-250px)] max-h-[520px]"
              }`}
              style={{ aspectRatio: `${aspect}` }}
            >
              <CardFront
                theme={theme}
                customCoverDataUrl={effectiveCover}
                customBulbs={effectiveBulbs}
                litBulbs={litBulbs}
                onToggleBulb={(_id, idx) => playBulbChime(idx)}
                sheenX={0.5}
                sheenY={0.14}
                sheenActive={false}
                reducedMotion={false}
                recipient={payload.recipient}
                variantId={payload.variantId}
              />
              <StickerLayer
                stickers={payload.stickers ?? []}
                surface="front"
                selectedId={selectedStickerId}
                onSelect={setSelectedStickerId}
                onUpdate={handleUpdateSticker}
                onDuplicate={handleDuplicateSticker}
                onDelete={handleDeleteSticker}
              />
              {dragHoverSurface === "front" && (
                <div
                  aria-hidden="true"
                  data-sticker-drop-active="front"
                  className="pointer-events-none absolute inset-0 z-30 rounded-[18px] bg-sky-400/10 ring-3 ring-inset ring-sky-500/80 transition"
                />
              )}
            </div>
          </div>
        )}

        {viewMode === "envelope" && (
          <div className="flex flex-col items-center gap-3">
            <div
              className="relative flex w-[min(92vw,460px)] items-center justify-center overflow-hidden rounded-[20px] shadow-[0_24px_60px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-white/25"
              style={{
                aspectRatio: `${1 / Math.max(0.55, aspect)}`,
                backgroundColor: envSpec.colorHex,
              }}
            >
              {/* Soft Horizontal V-Flap */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[55%] opacity-90"
                style={{
                  backgroundColor: envSpec.flapColorHex,
                  clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[53%] flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#E2C378] text-xs font-bold text-[#FEF3C7] shadow-lg"
                style={{
                  background:
                    envSpec.sealHex === "#DC2626"
                      ? "radial-gradient(circle at 32% 30%, #DC2626 0%, #991B1B 68%)"
                      : `radial-gradient(circle at 32% 30%, ${envSpec.sealHex} 0%, ${envSpec.flapColorHex} 100%)`,
                }}
              >
                ✦
              </div>
              <div
                className="relative z-10 mt-auto pb-6 text-center"
                style={{ color: envSpec.textColorHex }}
              >
                <div className="text-[10px] tracking-[0.24em] uppercase opacity-75">
                  ✦ Special Delivery ✦
                </div>
                <div className="font-card-serif mt-1 text-lg">
                  {payload.recipient.trim()
                    ? `For ${payload.recipient.trim()}`
                    : "For Someone Special"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/85 px-3 py-1.5 backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                To:
              </span>
              <input
                type="text"
                value={payload.recipient}
                onChange={(e) =>
                  updatePayload((prev) => ({ ...prev, recipient: e.target.value }))
                }
                placeholder="Recipient name"
                className="w-40 bg-transparent text-xs font-semibold text-neutral-900 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  setViewMode("spread");
                  setTextMode(true);
                  setEraserMode(false);
                }}
                className="rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-neutral-900"
              >
                Edit Text
              </button>
            </div>

            {/* Envelope Themes */}
            <div
              data-envelope-themes="true"
              className="flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/80 px-3 py-2 backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80"
            >
              {ENVELOPE_THEMES.map((preset) => {
                const active = (payload.envelopeThemeId ?? "match") === preset.id;
                const swatch =
                  preset.id === "match"
                    ? (theme.envelope?.colorHex ?? preset.swatchHex)
                    : preset.swatchHex;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-envelope-theme={preset.id}
                    aria-pressed={active}
                    onClick={() =>
                      updatePayload((prev) => ({
                        ...prev,
                        envelopeThemeId: preset.id === "match" ? undefined : preset.id,
                      }))
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                        : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full ring-1 ring-black/20 dark:ring-white/25"
                      style={{ backgroundColor: swatch }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {viewMode === "spread" && !textMode && !stickerMode && (
        <StudioSideInkRail
          inkColor={inkColor}
          onChangeColor={setInkColor}
          brushSize={brushSize}
          onChangeBrushSize={setBrushSize}
          inkTool={inkTool}
          onChangeInkTool={(tool) => {
            setSelectMode(false);
            setInkTool(tool);
          }}
          selectMode={selectMode}
          onToggleSelectMode={() => {
            setSelectMode((s) => !s);
            setEraserMode(false);
          }}
          eraserMode={eraserMode}
          onToggleEraser={() => {
            setSelectMode(false);
            setEraserMode((e) => !e);
          }}
          eraserKind={eraserKind}
          onChangeEraserKind={setEraserKind}
          canUndo={undoStacks[activeSide].length > 0}
          canRedo={redoStacks[activeSide].length > 0}
          hasStrokes={activeStrokes.length > 0}
          isZoomed={stageTransform.scale > 1.05}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onClear={handleClear}
          onResetZoom={resetZoom}
          popoverCloseTick={popoverCloseTick}
        />
      )}

      {stickerMode ? (
        <StudioBottomStickerDock
          targetSurface={targetStickerSurface}
          showSideToggle={viewMode === "spread" && insideZoom === "spread"}
          onSelectSide={(side) => setActiveSide(side)}
          onAddSticker={handleAddSticker}
          onDragHoverSurface={setDragHoverSurface}
          onDone={() => setStickerMode(false)}
        />
      ) : viewMode === "spread" && textMode ? (
        <StudioBottomTextDock
          payload={payload}
          activeTheme={theme}
          customFontName={savedHandwritingFont?.name}
          onOpenFontMaker={() => setFontMakerOpen(true)}
          onUpdate={(patch) => updatePayload((prev) => ({ ...prev, ...patch }))}
          onDone={() => setTextMode(false)}
        />
      ) : (
        <div
          className={`pointer-events-none fixed inset-x-0 bottom-3 flex justify-center px-3 ${
            activeViewTip === "spread" ? "z-50" : "z-30"
          }`}
        >
          <div
            data-studio-bottom-bar="true"
            className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/84 p-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.28)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/84"
          >
            {viewMode === "spread" && (
              <>
                <div className="inline-flex rounded-full bg-black/6 p-0.5 text-[11px] font-medium dark:bg-white/10">
                  <button
                    type="button"
                    data-inside-zoom="spread"
                    onClick={() => {
                      setInsideZoom("spread");
                      resetZoom();
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                      insideZoom === "spread"
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    <BookOpen className="h-3 w-3" />
                    <span>Full Spread</span>
                  </button>
                  <button
                    type="button"
                    data-inside-zoom="left"
                    onClick={() => {
                      setInsideZoom("left");
                      setActiveSide("left");
                      resetZoom();
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                      insideZoom === "left"
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    <PanelLeft className="h-3 w-3" />
                    <span>Left</span>
                  </button>
                  <button
                    type="button"
                    data-inside-zoom="right"
                    onClick={() => {
                      setInsideZoom("right");
                      setActiveSide("right");
                      resetZoom();
                    }}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition ${
                      insideZoom === "right"
                        ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    <PanelRight className="h-3 w-3" />
                    <span>Right</span>
                  </button>
                </div>

                <div className="inline-flex items-center gap-0.5 rounded-full bg-black/6 p-0.5 text-[11px] font-medium dark:bg-white/10">
                  <button
                    type="button"
                    onClick={() => stepZoom(-0.5)}
                    disabled={stageTransform.scale <= 1.02}
                    title="Zoom out"
                    aria-label="Zoom out"
                    className="rounded-full p-1 text-neutral-700 hover:bg-black/8 disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-white/10"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-zoom-reset="true"
                    onClick={resetZoom}
                    title="Reset zoom"
                    className="min-w-[38px] rounded-full px-1.5 py-0.5 text-center text-[10.5px] font-semibold tabular-nums text-neutral-800 hover:bg-black/8 dark:text-neutral-100 dark:hover:bg-white/10"
                  >
                    {Math.round(stageTransform.scale * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => stepZoom(0.5)}
                    disabled={stageTransform.scale >= 4}
                    title="Zoom in"
                    aria-label="Zoom in"
                    className="rounded-full p-1 text-neutral-700 hover:bg-black/8 disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-white/10"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                <button
                  type="button"
                  data-focus-canvas="true"
                  aria-pressed={focusCanvas}
                  onClick={() => setFocusCanvas((f) => !f)}
                  title={focusCanvas ? "Show top bar" : "Maximize canvas"}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    focusCanvas
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                  }`}
                >
                  {focusCanvas ? (
                    <Minimize2 className="h-3 w-3" />
                  ) : (
                    <Maximize2 className="h-3 w-3" />
                  )}
                  <span className="hidden sm:inline">
                    {focusCanvas ? "Exit Full" : "Full View"}
                  </span>
                </button>

                <span className="h-4 w-px bg-black/12 dark:bg-white/15" />
              </>
            )}

            <button
              type="button"
              onClick={() => setMusicOpen(true)}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-neutral-700 transition hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
            >
              <Music className="h-3.5 w-3.5" />
              <span>Music</span>
            </button>

            <button
              type="button"
              data-open-stickers="true"
              onClick={() => {
                setEraserMode(false);
                setTextMode(false);
                if (viewMode === "envelope") {
                  setViewMode("cover");
                }
                setStickerMode(true);
              }}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
                (payload.stickers ?? []).length > 0
                  ? "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200"
                  : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
              }`}
            >
              <Sticker className="h-3.5 w-3.5" />
              <span>
                Stickers
                {(payload.stickers ?? []).length > 0
                  ? ` (${(payload.stickers ?? []).length})`
                  : ""}
              </span>
            </button>

            <button
              type="button"
              data-open-card-text="true"
              onClick={() => {
                setSelectedStickerId(null);
                setEraserMode(false);
                setStickerMode(false);
                if (viewMode !== "spread") {
                  setViewMode("spread");
                }
                setTextMode(true);
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-neutral-700 transition hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
            >
              <Type className="h-3.5 w-3.5" />
              <span>Text</span>
            </button>

            <button
              type="button"
              data-open-gift-card="true"
              onClick={() => setGiftOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
                payload.giftCard
                  ? "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200"
                  : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
              }`}
            >
              <Gift className="h-3.5 w-3.5" />
              <span>
                {payload.giftCard?.brand?.trim()
                  ? `Gift · ${payload.giftCard.brand.trim()}`
                  : "Gift Card"}
              </span>
            </button>
          </div>
        </div>
      )}

      <QrPairingModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        lanIp={lanIp}
        onChangeLanIp={(ip) => {
          lanIpManuallyEditedRef.current = true;
          setLanIp(ip);
        }}
        qrDataUrl={qrDataUrl}
        pairUrl={pairUrl}
        isSynced={Boolean(activeDraftId)}
        showLanOverride={hostname === "localhost" || hostname === "127.0.0.1"}
      />

      <CoverArtworkModal
        open={coverOpen}
        onClose={() => setCoverOpen(false)}
        theme={theme}
        customCoverDataUrl={effectiveCover}
        onUploadCover={handleUploadCover}
        onClearCover={handleClearCover}
      />

      <MusicPickerModal
        open={musicOpen}
        theme={theme}
        selectedTrackId={selectedTrackId}
        customAudio={storedAudio}
        customYoutube={payload.customYoutube}
        musicPlayback={payload.musicPlayback}
        onSelectTrack={(trackId, customYt, playback) =>
          updatePayload((prev) => ({
            ...prev,
            musicTrackId: trackId,
            ...(customYt !== undefined ? { customYoutube: customYt } : {}),
            ...(playback !== undefined ? { musicPlayback: playback } : {}),
          }))
        }
        onSaveCustomAudio={(snippet) => saveThemeCustomAudio(theme.id, snippet)}
        onClose={() => setMusicOpen(false)}
      />

      <GiftCardModal
        key={`gift-${theme.id}-${payload.giftCard?.brand ?? ""}-${payload.giftCard?.code ?? ""}`}
        open={giftOpen}
        giftCard={payload.giftCard}
        onSave={(giftCard) => updatePayload((prev) => ({ ...prev, giftCard }))}
        onClose={() => setGiftOpen(false)}
      />

      <HandwritingFontModal
        open={fontMakerOpen}
        onClose={() => setFontMakerOpen(false)}
        cardTextSample={payload.greetingHeadline || payload.greetingBody}
        onApplyToCard={(saved) => {
          const embed = buildCardSubsetFontEmbed(
            saved,
            collectCardTextCharacters(payload),
          );
          updatePayload((prev) => ({
            ...prev,
            fontFamily: "custom-handwriting",
            ...(embed ? { customFont: embed } : {}),
          }));
          showToast(`Applied "${saved.name}" font to card`);
        }}
      />
    </main>
  );
}

export default function ComposePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#0F172A] text-sm text-neutral-300">
          Loading Compose…
        </div>
      }
    >
      <ComposeStudioInner />
    </Suspense>
  );
}
