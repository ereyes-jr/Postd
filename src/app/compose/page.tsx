"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Gift,
  ImagePlus,
  Maximize2,
  Minimize2,
  Minus,
  Music,
  Plus,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  VolumeX,
  X,
} from "lucide-react";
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
import { useAdaptiveDraftPull } from "@/lib/draftSync";
import { setGuidedTipsEnabled, useGuidedTipsEnabled } from "@/lib/guidedTips";
import {
  saveThemeCustomAudio,
  saveThemeCustomCover,
  useThemeCustomAudio,
  useThemeCustomBulbs,
  useThemeCustomCover,
} from "@/lib/customOverrides";
import { fileToOptimizedDataUrl } from "@/lib/imageUpload";
import { ENVELOPE_THEMES, resolveEnvelopeSpec } from "@/lib/envelopes";
import { DEFAULT_MUSIC_TRACK_ID, getMusicTrackById, stopMusic } from "@/lib/music";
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
import {
  type FocusFieldRequest,
  type GuideStyle,
  PencilCanvas,
  type TextFocusInfo,
} from "@/components/studio/PencilCanvas";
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
import { useViewportProfile } from "@/lib/useViewportProfile";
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

type StudioViewMode = "envelope" | "cover" | "spread" | "extras";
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

  // Guided 4-Step Studio Flow (1 Envelope -> 2 Cover -> 3 Inside -> 4 Extras)
  const [viewMode, setViewMode] = useState<StudioViewMode>(() =>
    queryScratch ? "spread" : "envelope"
  );
  const guidedTipsEnabled = useGuidedTipsEnabled();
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
  const [focusFieldRequest, setFocusFieldRequest] = useState<FocusFieldRequest | null>(null);
  const [focusedTextTarget, setFocusedTextTarget] = useState<TextFocusInfo | null>(null);
  const typingAutoZoomedRef = useRef(false);
  const [visualViewportHeight, setVisualViewportHeight] = useState(0);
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
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [inkPopoverOpen, setInkPopoverOpen] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const vp = useViewportProfile();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const goToStep = useCallback(
    (nextView: StudioViewMode) => {
      setViewMode(nextView);
      setSelectedStickerId(null);
      if (nextView === "envelope" || nextView === "extras") {
        setStickerMode(false);
        setTextMode(false);
        setFocusFieldRequest(null);
        setFocusedTextTarget(null);
        setEraserMode(false);
        setSelectMode(false);
      } else if (nextView === "cover") {
        setTextMode(false);
        setFocusFieldRequest(null);
        setFocusedTextTarget(null);
        setEraserMode(false);
      }
      if (guidedTipsEnabled && (vp.isCompactWidth || vp.isCompactHeight)) {
        const compactTip: Record<StudioViewMode, string> = {
          envelope: "Step 1 · Name & envelope color, then Next",
          cover: "Step 2 · Pick theme, photo, or stickers",
          spread: "Step 3 · Draw here, or tap Text below",
          extras: "Step 4 · Add music or gift card, or Preview",
        };
        showToast(compactTip[nextView]);
      }
    },
    [guidedTipsEnabled, vp.isCompactWidth, vp.isCompactHeight, showToast],
  );

  // Pairing
  const [lanIp, setLanIp] = useState<string>(
    process.env.NEXT_PUBLIC_LAN_IP || "127.0.0.1"
  );
  const lanIpManuallyEditedRef = useRef(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  const availableThemes = useMemo(() => getAvailableThemes(), []);
  const theme = useMemo(() => getThemeById(payload.themeId), [payload.themeId]);
  const aspect = parseAspectRatio(theme.aspectRatio);
  const storedCover = useThemeCustomCover(theme.id);
  const storedBulbs = useThemeCustomBulbs(theme.id);
  const storedAudio = useThemeCustomAudio(theme.id);
  const selectedTrackId = payload.musicTrackId ?? DEFAULT_MUSIC_TRACK_ID;

  const activeMusicSummary = useMemo(() => {
    if (storedAudio) {
      return {
        label: storedAudio.name,
        kind: "Uploaded audio",
        active: true,
      };
    }
    if (selectedTrackId === "none") {
      return {
        label: "No music (Silent)",
        kind: "Skipped",
        active: false,
      };
    }
    if (selectedTrackId === "yt-custom" && payload.customYoutube?.title) {
      return {
        label: payload.customYoutube.title,
        kind: "YouTube BGM",
        active: true,
      };
    }
    const track = getMusicTrackById(selectedTrackId);
    return {
      label: track?.title ?? "Theme Soundtrack",
      kind: "Curated library",
      active: true,
    };
  }, [storedAudio, selectedTrackId, payload.customYoutube]);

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

  const handleToggleGuidedTips = useCallback(() => {
    const next = !guidedTipsEnabled;
    setGuidedTipsEnabled(next);
    showToast(
      next
        ? "Guided tips enabled"
        : "Guided tips hidden — turn back on anytime in ••• or Home Tips"
    );
  }, [guidedTipsEnabled, showToast]);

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

  const pushDraftNow = useCallback(
    (draftIdToPush: string, payloadToPush: CardPayload): Promise<number | null> => {
      const syncPayload: CardPayload = { ...payloadToPush };
      delete syncPayload.giftCard;
      delete syncPayload.encryptedGiftCard;
      return fetch(`/api/drafts/${encodeURIComponent(draftIdToPush)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload: syncPayload }),
      })
        .then((res) => (res.ok ? (res.json() as Promise<{ updatedAt: number }>) : null))
        .then((data) => {
          if (data?.updatedAt) {
            lastSyncedAtRef.current = data.updatedAt;
            dirtyForSyncRef.current = false;
            return data.updatedAt;
          }
          return null;
        })
        .catch(() => null);
    },
    [],
  );

  const handleRemoteDraftPayload = useCallback((remotePayload: CardPayload) => {
    setDraftPayload((prev) => ({
      ...remotePayload,
      ...(prev?.giftCard ? { giftCard: prev.giftCard } : {}),
    }));
  }, []);

  const handleRetryDraftPush = useCallback((): Promise<number | null> => {
    if (!activeDraftId || !draftPayload) return Promise.resolve(null);
    return pushDraftNow(activeDraftId, draftPayload);
  }, [activeDraftId, draftPayload, pushDraftNow]);

  const {
    syncStatus,
    notifyPushStart,
    notifyPushSuccess,
    notifyPushError,
    syncNow,
  } = useAdaptiveDraftPull({
    draftId: activeDraftId,
    isDirtyRef: dirtyForSyncRef,
    lastSyncedAtRef,
    onRemotePayload: handleRemoteDraftPayload,
    onRetryPush: handleRetryDraftPush,
  });

  // Push local edits to live D1 draft session whenever synced across PC <-> iPhone/iPad
  // (never transmit giftCard / encryptedGiftCard across temporary pairing drafts)
  useEffect(() => {
    if (!activeDraftId || !draftPayload || !dirtyForSyncRef.current) return undefined;
    const timer = window.setTimeout(() => {
      notifyPushStart();
      void pushDraftNow(activeDraftId, draftPayload).then((updatedAt) => {
        if (updatedAt) notifyPushSuccess(updatedAt);
        else notifyPushError();
      });
    }, 450);
    return () => window.clearTimeout(timer);
  }, [
    activeDraftId,
    draftPayload,
    pushDraftNow,
    notifyPushStart,
    notifyPushSuccess,
    notifyPushError,
  ]);

  const handleOpenQr = useCallback(() => {
    setQrOpen(true);
    if (activeDraftId) {
      syncNow();
    }
    notifyPushStart();
    const syncPayload: CardPayload = { ...payload };
    delete syncPayload.giftCard;
    delete syncPayload.encryptedGiftCard;
    fetch("/api/drafts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        payload: syncPayload,
        draftId: activeDraftId ?? undefined,
      }),
    })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ id: string; updatedAt: number; lanIp?: string | null }>)
          : null
      )
      .then((data) => {
        if (!data?.id) {
          notifyPushError();
          return;
        }
        setActiveDraftId(data.id);
        lastSyncedAtRef.current = data.updatedAt;
        dirtyForSyncRef.current = false;
        notifyPushSuccess(data.updatedAt);
        if (data.lanIp && !lanIpManuallyEditedRef.current) {
          setLanIp(data.lanIp);
        }
      })
      .catch(() => {
        notifyPushError();
      });
  }, [payload, activeDraftId, syncNow, notifyPushStart, notifyPushSuccess, notifyPushError]);

  const handleStopSync = useCallback(() => {
    dirtyForSyncRef.current = false;
    lastSyncedAtRef.current = 0;
    setActiveDraftId(null);
    setQrOpen(false);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("draft")) {
        url.searchParams.delete("draft");
        window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
    showToast("Live sync stopped");
  }, [showToast]);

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
  const stageAreaRef = useRef<HTMLDivElement | null>(null);
  const [stageBox, setStageBox] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const anyModalOpen = coverOpen || musicOpen || giftOpen || fontMakerOpen || qrOpen;
  const [dismissGuardActive, setDismissGuardActive] = useState(false);
  const dismissGuardTimerRef = useRef<number | null>(null);

  const triggerDismissGuard = useCallback((ms = 420) => {
    setDismissGuardActive(true);
    if (dismissGuardTimerRef.current !== null) {
      window.clearTimeout(dismissGuardTimerRef.current);
    }
    dismissGuardTimerRef.current = window.setTimeout(() => {
      dismissGuardTimerRef.current = null;
      setDismissGuardActive(false);
    }, ms);
  }, []);

  useEffect(() => {
    return () => {
      if (dismissGuardTimerRef.current !== null) {
        window.clearTimeout(dismissGuardTimerRef.current);
      }
    };
  }, []);

  const enterTextMode = useCallback(
    (preferredSide?: CardPanelSide) => {
      setSelectedStickerId(null);
      setEraserMode(false);
      setStickerMode(false);
      const targetSide = preferredSide ?? activeSide;
      setActiveSide(targetSide);
      setTextMode(true);
    },
    [activeSide],
  );

  const closeTextMode = useCallback(() => {
    const activeEl = document.activeElement as HTMLElement | null;
    activeEl?.blur?.();
    setTextMode(false);
    setFocusFieldRequest(null);
    setFocusedTextTarget(null);
    typingAutoZoomedRef.current = false;
    resetZoom();
    triggerDismissGuard(420);
  }, [resetZoom, triggerDismissGuard]);

  const handleLeftNoteOverflow = useCallback(
    (fitLeftText: string, overflowText: string) => {
      updatePayload((prev) => {
        const defaultBody = getThemeById(prev.themeId).defaultGreeting.body;
        const currentBody = prev.greetingBody;
        const nextBody =
          !currentBody.trim() || currentBody === defaultBody
            ? overflowText
            : !overflowText
              ? currentBody
              : `${overflowText}${currentBody.startsWith("\n") ? "" : " "}${currentBody}`;
        return {
          ...prev,
          leftNote: fitLeftText,
          greetingBody: nextBody,
        };
      });
      setActiveSide("right");
      if (insideZoom === "left") {
        setInsideZoom("right");
      }
      setFocusedTextTarget({ side: "right", field: "body", caretProgress: 0.48 });
      setFocusFieldRequest({
        side: "right",
        field: "body",
        cursorPos: overflowText.length,
        seq: Date.now(),
      });
      showToast("Continued onto Inside Right →");
    },
    [insideZoom, showToast, updatePayload],
  );

  const handleBodyBackspaceAtStart = useCallback(() => {
    if (!payload.leftNote?.trim()) return;
    setActiveSide("left");
    if (insideZoom === "right") {
      setInsideZoom("left");
    }
    setFocusedTextTarget({ side: "left", field: "left-note", caretProgress: 0.85 });
    setFocusFieldRequest({
      side: "left",
      field: "left-note",
      cursorPos: (payload.leftNote ?? "").length,
      seq: Date.now(),
    });
  }, [insideZoom, payload.leftNote]);

  const closeStickerMode = useCallback(() => {
    setSelectedStickerId(null);
    setStickerMode(false);
    triggerDismissGuard(350);
  }, [triggerDismissGuard]);

  const drawingBlocked =
    textMode ||
    stickerMode ||
    selectMode ||
    topMenuOpen ||
    inkPopoverOpen ||
    anyModalOpen ||
    dismissGuardActive;

  const handleStagePointerDownCapture = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, button, a, [contenteditable='true'], [data-placed-sticker], [data-sticker-handle], [data-inline-left-editor], [data-inline-text-editor]",
        )
      ) {
        return;
      }
      if (stickerMode) {
        e.stopPropagation();
        closeStickerMode();
        return;
      }
      if (textMode) {
        e.stopPropagation();
        closeTextMode();
        return;
      }
      if (inkPopoverOpen) {
        e.stopPropagation();
        setPopoverCloseTick((n) => n + 1);
        triggerDismissGuard(320);
        return;
      }
      if (topMenuOpen) {
        e.stopPropagation();
        setTopMenuOpen(false);
        triggerDismissGuard(320);
      }
    },
    [
      stickerMode,
      textMode,
      inkPopoverOpen,
      topMenuOpen,
      closeStickerMode,
      closeTextMode,
      triggerDismissGuard,
    ],
  );

  const isFocusSpread = focusCanvas && viewMode === "spread";

  useEffect(() => {
    const el = stageAreaRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.floor(rect.width);
      const h = Math.floor(rect.height);
      setStageBox((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, isFocusSpread, textMode, stickerMode, guidedTipsEnabled]);
  const availW = Math.max(180, (stageBox.width || vp.width) - 16);
  const availH = Math.max(140, (stageBox.height || Math.round(vp.height * 0.5)) - 12);
  const spreadNumericWidth =
    stageBox.width > 0
      ? Math.max(180, Math.floor(Math.min(availW, availH * aspect * 2)))
      : Math.min(320, vp.width - 24);
  const spreadNumericHeight = spreadNumericWidth / (aspect * 2);
  const spreadWidthCss =
    stageBox.width > 0
      ? `${spreadNumericWidth}px`
      : `min(96vw, calc(52dvh * ${aspect * 2}))`;
  const singlePageWidthCss =
    stageBox.width > 0
      ? `${Math.max(140, Math.floor(Math.min(availW, availH * aspect)))}px`
      : `min(94vw, calc(52dvh * ${aspect}))`;
  const coverHeightPx = Math.max(
    140,
    Math.floor(Math.min(520, availH, availW / Math.max(0.4, aspect))),
  );

  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!vv) return undefined;
    const sync = () => setVisualViewportHeight(Math.round(vv.height));
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
    };
  }, []);

  useEffect(() => {
    if (!textMode || !focusedTextTarget) {
      if (typingAutoZoomedRef.current) {
        typingAutoZoomedRef.current = false;
        resetZoom();
      }
      return;
    }
    if (!vp.isCompactWidth) return;

    const visibleH = visualViewportHeight > 0 ? visualViewportHeight : vp.height;
    const stageRect = stageAreaRef.current?.getBoundingClientRect();
    const stageCenterY = stageRect ? stageRect.top + stageRect.height / 2 : vp.height / 2;

    if (insideZoom === "spread") {
      const pageW = Math.max(120, spreadNumericWidth / 2);
      const scale = Math.round(Math.min(2.35, Math.max(1.75, (vp.width * 0.92) / pageW)) * 100) / 100;
      const tx = Math.round(
        (focusedTextTarget.side === "left" ? 1 : -1) * (spreadNumericWidth / 4) * scale,
      );
      const localY = (focusedTextTarget.caretProgress - 0.5) * spreadNumericHeight * 0.78;
      const targetY = Math.max(76, visibleH * 0.34);
      const rawTy = targetY - stageCenterY - localY * scale;
      const maxTy = spreadNumericHeight * 0.6 * scale;
      const ty = Math.round(Math.max(-maxTy, Math.min(maxTy, rawTy)));
      typingAutoZoomedRef.current = true;
      setStageTransform({ scale, tx, ty });
    } else {
      const scale = 1.25;
      const localY = (focusedTextTarget.caretProgress - 0.5) * availH * 0.72;
      const targetY = Math.max(76, visibleH * 0.34);
      const ty = Math.round(
        Math.max(-availH * 0.55, Math.min(availH * 0.55, targetY - stageCenterY - localY * scale)),
      );
      typingAutoZoomedRef.current = true;
      setStageTransform({ scale, tx: 0, ty });
    }
  }, [
    textMode,
    focusedTextTarget,
    vp.isCompactWidth,
    vp.width,
    vp.height,
    visualViewportHeight,
    insideZoom,
    spreadNumericWidth,
    spreadNumericHeight,
    availH,
    resetZoom,
  ]);

  return (
    <main
      id="main-content"
      className="studio-no-select relative flex h-dvh max-h-dvh w-full flex-col items-center overflow-hidden"
      style={{ background: theme.palette.backdropGradient }}
    >
      <YouTubeAudioHost soundEnabled />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`pointer-events-none fixed left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/25 bg-neutral-900/85 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-xl ${
            guidedTipsEnabled && !isFocusSpread && !textMode && !stickerMode
              ? "bottom-16"
              : "top-16"
          }`}
        >
          {toast}
        </div>
      )}

      {!isFocusSpread && (
        <StudioTopBar
          homeHref="/"
          viewerHref={viewerHref}
          viewMode={viewMode}
          onChangeViewMode={goToStep}
          insideZoom={insideZoom}
          onChangeInsideZoom={(mode) => {
            setInsideZoom(mode);
            if (mode !== "spread") setActiveSide(mode);
            resetZoom();
          }}
          themes={availableThemes}
          selectedThemeId={theme.id}
          onSelectTheme={handleSelectTheme}
          palmRejection={palmRejection}
          onTogglePalmRejection={() => setPalmRejection((p) => !p)}
          guideStyle={guideStyle}
          onCycleGuideStyle={handleCycleGuideStyle}
          isSynced={Boolean(activeDraftId)}
          syncStatus={syncStatus}
          onSyncNow={syncNow}
          onStopSync={handleStopSync}
          guidedTipsEnabled={guidedTipsEnabled}
          onToggleGuidedTips={handleToggleGuidedTips}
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
          onMenuOpenChange={setTopMenuOpen}
        />
      )}

      {/* Step 2 Contextual Cover Row */}
      {!isFocusSpread && viewMode === "cover" && (
        <div
          data-cover-subbar="true"
          className="z-20 mt-1.5 flex max-w-[calc(100vw-20px)] shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/80 px-2.5 py-1 shadow-sm backdrop-blur-xl sm:rounded-full dark:border-white/15 dark:bg-neutral-900/80"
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

      {/* Non-blocking Guided Step Tip Pill (shown on roomy screens; compact screens get concise step toasts) */}
      {guidedTipsEnabled &&
        !isFocusSpread &&
        !textMode &&
        !stickerMode &&
        !vp.isCompactWidth &&
        !vp.isCompactHeight && (
          <div
            data-step-tip={viewMode}
            role="status"
            aria-live="polite"
            className="z-20 mx-2.5 mt-1 flex max-w-[calc(100vw-20px)] shrink-0 items-center gap-2 rounded-full border border-white/25 bg-white/84 px-3.5 py-1 text-[11px] leading-snug font-medium text-neutral-800 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/84 dark:text-neutral-200"
          >
            <span>
              {viewMode === "envelope" && (
                <>
                  <strong>Step 1</strong> · Type who this card is for and pick an envelope color, then tap{" "}
                  <strong>Next: Front Cover</strong>.
                </>
              )}
              {viewMode === "cover" && (
                <>
                  <strong>Step 2</strong> · Switch themes, upload a cover photo, or add stickers—then tap{" "}
                  <strong>Next: Write Inside</strong>.
                </>
              )}
              {viewMode === "spread" && (
                <>
                  <strong>Step 3</strong> · Draw with Pencil/mouse, or tap <strong>Text</strong> below to type &amp; make your own font · Pair iPhone / iPad in{" "}
                  <strong>•••</strong>.
                </>
              )}
              {viewMode === "extras" && (
                <>
                  <strong>Step 4</strong> · Pick a soundtrack or slip in a gift card—or skip both and tap{" "}
                  <strong>Preview &amp; Send</strong>.
                </>
              )}
            </span>
            <button
              type="button"
              data-hide-step-tip="true"
              onClick={() => {
                setGuidedTipsEnabled(false);
                showToast("Guided tips hidden — turn back on anytime in ••• or Home Tips");
              }}
              aria-label="Hide guided tips"
              title="Hide guided tips (turn back on anytime in •••)"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-neutral-600 transition hover:bg-black/8 dark:text-neutral-300 dark:hover:bg-white/12"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

      {/* Drawing Tools Rail (above stage on mobile < md, fixed left floating rail on >= md) */}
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
          onOpenPanelChange={setInkPopoverOpen}
        />
      )}

      {/* Main Studio Stage — flex-1 min-h-0 measured via ResizeObserver */}
      <div
        ref={stageAreaRef}
        onPointerDownCapture={handleStagePointerDownCapture}
        className={`relative flex min-h-0 w-full flex-1 flex-col items-center px-2 py-1 ${
          viewMode === "spread" && !textMode && !stickerMode
            ? "md:pl-[68px] md:pr-4"
            : "sm:px-3"
        } ${
          viewMode === "envelope" || viewMode === "extras"
            ? "justify-start overflow-y-auto overscroll-contain py-2 sm:justify-center"
            : "justify-center overflow-hidden"
        }`}
      >
        {viewMode === "spread" && (
          <ZoomableStage
            transform={stageTransform}
            onChange={setStageTransform}
            allowSingleFingerPan={palmRejection}
            smoothTransition={!gestureActive}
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
            className="min-h-0 w-full flex-1"
          >
            {insideZoom === "spread" ? (
              <div
                data-compose-spread="true"
                className="relative flex items-stretch justify-center rounded-[18px] shadow-[0_26px_65px_rgba(0,0,0,0.42)] ring-1 ring-black/15"
                style={{
                  width: spreadWidthCss,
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
                      isTouch={vp.isTouch}
                      focusFieldRequest={focusFieldRequest}
                      onTextFocusChange={setFocusedTextTarget}
                      drawingDisabled={drawingBlocked}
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
                      onLeftNoteOverflow={handleLeftNoteOverflow}
                      onEnterTextMode={() => enterTextMode("left")}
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
                      isTouch={vp.isTouch}
                      focusFieldRequest={focusFieldRequest}
                      onTextFocusChange={setFocusedTextTarget}
                      drawingDisabled={drawingBlocked}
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
                      onBodyBackspaceAtStart={handleBodyBackspaceAtStart}
                      onEnterTextMode={() => enterTextMode("right")}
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
                    disabled={drawingBlocked}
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
                    width: singlePageWidthCss,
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
                    isTouch={vp.isTouch}
                    focusFieldRequest={focusFieldRequest}
                    onTextFocusChange={setFocusedTextTarget}
                    drawingDisabled={drawingBlocked}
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
                    onLeftNoteOverflow={handleLeftNoteOverflow}
                    onBodyBackspaceAtStart={handleBodyBackspaceAtStart}
                    onEnterTextMode={() => enterTextMode(insideZoom)}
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
        )}

        {viewMode === "cover" && (
          <div className="flex flex-col items-center gap-2">
            {!guidedTipsEnabled && (
              <p className="text-[11px] font-medium tracking-wide text-white/75">
                Step 2 of 4 · Customize the front cover or add stickers
              </p>
            )}
            <div
              onPointerDown={() => setSelectedStickerId(null)}
              data-sticker-drop-surface="front"
              className="relative"
              style={{ height: `${coverHeightPx}px`, aspectRatio: `${aspect}` }}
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
          <div className="flex flex-col items-center gap-2.5 sm:gap-3">
            {!guidedTipsEnabled && (
              <p className="text-[11px] font-medium tracking-wide text-white/75">
                Step 1 of 4 · Address your envelope &amp; pick its color
              </p>
            )}
            <div
              className="relative flex w-[min(88vw,420px)] max-h-[32dvh] items-center justify-center overflow-hidden rounded-[20px] shadow-[0_24px_60px_rgba(0,0,0,0.42)] ring-1 ring-inset ring-white/25 sm:max-h-none sm:w-[min(92vw,460px)]"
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

            <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/85 px-3.5 py-1.5 backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/80">
              <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                To:
              </span>
              <input
                type="text"
                aria-label="Recipient name"
                value={payload.recipient}
                onChange={(e) =>
                  updatePayload((prev) => ({ ...prev, recipient: e.target.value }))
                }
                placeholder="Recipient name (optional)"
                className="w-48 bg-transparent text-[16px] font-semibold text-neutral-900 focus:outline-none sm:text-xs dark:text-white"
              />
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

        {viewMode === "extras" && (
          <div
            data-compose-extras="true"
            className="flex w-full max-w-2xl flex-col items-center gap-4 px-2 py-3"
          >
            <div className="text-center text-white">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Step 4 of 4 · Optional Extras</span>
              </p>
              <h1 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                Add finishing touches (or skip)
              </h1>
              <p className="mt-1 text-xs text-white/75 sm:text-[13px]">
                Pair your card with a soundtrack or tuck in a digital gift card, then preview &amp; send.
              </p>
            </div>

            <div className="grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Card A: Background Music (Optional) */}
              <section
                aria-label="Soundtrack options"
                className="flex flex-col justify-between gap-4 rounded-3xl border border-white/25 bg-white/90 p-5 text-left shadow-xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/90"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FA2D48]/12 text-[#FA2D48]">
                      <Music className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                        activeMusicSummary.active
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-black/6 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                      }`}
                    >
                      {activeMusicSummary.kind}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
                      Soundtrack
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                      {activeMusicSummary.label}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      Choose a theme-matched song, search YouTube with Smart BGM, upload an MP3, or leave silent.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-extras-pick-music="true"
                    onClick={() => setMusicOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                  >
                    <Music className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{activeMusicSummary.active ? "Change Music" : "Pick Music"}</span>
                  </button>
                  <button
                    type="button"
                    data-extras-skip-music="true"
                    aria-pressed={!activeMusicSummary.active}
                    onClick={() => {
                      stopMusic();
                      saveThemeCustomAudio(theme.id, null);
                      updatePayload((prev) => ({
                        ...prev,
                        musicTrackId: "none",
                        customYoutube: undefined,
                      }));
                      showToast("Card set to silent (no music)");
                    }}
                    className={`inline-flex items-center justify-center gap-1 rounded-full px-3 py-2 text-xs font-semibold transition ${
                      !activeMusicSummary.active
                        ? "bg-amber-500/18 text-amber-800 ring-1 ring-amber-500/40 dark:text-amber-300"
                        : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200"
                    }`}
                  >
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{!activeMusicSummary.active ? "Skipped" : "No Music"}</span>
                  </button>
                </div>
              </section>

              {/* Card B: Digital Gift Card (Optional) */}
              <section
                aria-label="Digital gift card insert"
                className="flex flex-col justify-between gap-4 rounded-3xl border border-white/25 bg-white/90 p-5 text-left shadow-xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/90"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Gift className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                        payload.giftCard
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-black/6 text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
                      }`}
                    >
                      {payload.giftCard ? "Included" : "Optional"}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-[15px] font-semibold text-neutral-900 dark:text-white">
                      Digital Gift Card
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-700 dark:text-neutral-200">
                      {payload.giftCard
                        ? `${payload.giftCard.brand.trim() || "Gift Card"}${
                            payload.giftCard.amount.trim()
                              ? ` · ${payload.giftCard.amount.trim()}`
                              : ""
                          }`
                        : "None tucked in yet"}
                    </p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                      Slides out inside the card as a surprise pocket when your recipient opens it.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-extras-gift-card="true"
                    onClick={() => setGiftOpen(true)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                  >
                    <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{payload.giftCard ? "Edit Gift Card" : "Add Gift Card"}</span>
                  </button>
                  {payload.giftCard && (
                    <button
                      type="button"
                      onClick={() => {
                        updatePayload((prev) => ({ ...prev, giftCard: undefined }));
                        showToast("Removed gift card insert");
                      }}
                      className="inline-flex items-center justify-center rounded-full bg-rose-500/12 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </section>
            </div>

            {/* Quick Checklist Jump Bar */}
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/75 px-3.5 py-2 text-[11.5px] shadow-sm backdrop-blur-xl dark:border-white/12 dark:bg-neutral-900/75">
              <button
                type="button"
                onClick={() => goToStep("envelope")}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
              >
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>
                  1. Envelope:{" "}
                  <strong>
                    {payload.recipient.trim()
                      ? `For ${payload.recipient.trim()}`
                      : "Someone Special"}
                  </strong>
                </span>
              </button>
              <button
                type="button"
                onClick={() => goToStep("cover")}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
              >
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>
                  2. Cover:{" "}
                  <strong>{effectiveCover ? "Custom Photo" : theme.name}</strong>
                </span>
              </button>
              <button
                type="button"
                onClick={() => goToStep("spread")}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 font-medium text-neutral-800 transition hover:bg-black/10 dark:bg-white/10 dark:text-neutral-100"
              >
                <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                <span>
                  3. Inside:{" "}
                  <strong>
                    {payload.leftStrokes.length + payload.rightStrokes.length > 0
                      ? `${payload.leftStrokes.length + payload.rightStrokes.length} ink strokes`
                      : payload.leftNote?.trim()
                        ? "Custom note"
                        : "Card text ready"}
                  </strong>
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {stickerMode ? (
        <StudioBottomStickerDock
          targetSurface={targetStickerSurface}
          showSideToggle={viewMode === "spread" && insideZoom === "spread"}
          onSelectSide={(side) => setActiveSide(side)}
          onAddSticker={handleAddSticker}
          onDragHoverSurface={setDragHoverSurface}
          onDone={closeStickerMode}
        />
      ) : viewMode === "spread" && textMode ? (
        <StudioBottomTextDock
          payload={payload}
          activeTheme={theme}
          customFontName={savedHandwritingFont?.name}
          onOpenFontMaker={() => setFontMakerOpen(true)}
          onUpdate={(patch) => updatePayload((prev) => ({ ...prev, ...patch }))}
          onDone={closeTextMode}
        />
      ) : (
        <div className="relative z-30 flex w-full shrink-0 justify-center px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-3">
          <div
            data-studio-bottom-bar="true"
            className="pointer-events-auto flex max-w-full flex-nowrap items-center justify-center gap-1 rounded-full border border-white/25 bg-white/86 px-1.5 py-1 shadow-[0_14px_40px_rgba(0,0,0,0.28)] backdrop-blur-2xl sm:flex-wrap sm:gap-1.5 sm:p-1.5 dark:border-white/15 dark:bg-neutral-900/86"
          >
            {viewMode === "envelope" && (
              <>
                <button
                  type="button"
                  onClick={() => goToStep("spread")}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-neutral-700 transition hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  <span>Skip to Inside</span>
                </button>
                <button
                  type="button"
                  data-step-next="cover"
                  onClick={() => goToStep("cover")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-xs transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
                >
                  <span>Next: Front Cover</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            {viewMode === "cover" && (
              <>
                <button
                  type="button"
                  onClick={() => goToStep("envelope")}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-neutral-700 transition hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Envelope</span>
                </button>
                <button
                  type="button"
                  data-step-next="spread"
                  onClick={() => goToStep("spread")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-1.5 text-[11.5px] font-semibold text-white shadow-xs transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
                >
                  <span>Next: Write Inside</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            {viewMode === "spread" && (
              <>
                <div className="hidden items-center gap-0.5 rounded-full bg-black/6 p-0.5 text-[11px] font-medium sm:inline-flex dark:bg-white/10">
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
                  className={`hidden items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:inline-flex ${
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
                  <span>
                    {focusCanvas ? "Exit Full" : "Full View"}
                  </span>
                </button>

                <span className="hidden h-4 w-px bg-black/12 sm:inline-block dark:bg-white/15" />

                <button
                  type="button"
                  data-open-stickers="true"
                  onClick={() => {
                    setEraserMode(false);
                    setTextMode(false);
                    setStickerMode(true);
                  }}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold transition sm:px-2.5 sm:text-[11.5px] ${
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
                  onClick={() => enterTextMode()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-neutral-700 transition hover:bg-black/6 sm:px-2.5 sm:text-[11.5px] dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Text</span>
                </button>

                <button
                  type="button"
                  data-step-next="extras"
                  onClick={() => goToStep("extras")}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition hover:bg-neutral-800 sm:gap-1.5 sm:px-3 sm:text-[11.5px] dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
                >
                  <span className="sm:hidden">Next</span>
                  <span className="hidden sm:inline">Next: Music &amp; Gift</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            {viewMode === "extras" && (
              <>
                <button
                  type="button"
                  onClick={() => goToStep("spread")}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11.5px] font-semibold text-neutral-700 transition hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to Inside</span>
                </button>
                <Link
                  href={viewerHref}
                  data-step-finish="true"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FA2D48] px-4 py-1.5 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-[#e11d48]"
                >
                  <span>Preview &amp; Send</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            )}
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
        syncStatus={syncStatus}
        onSyncNow={syncNow}
        onStopSync={handleStopSync}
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
