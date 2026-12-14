"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence } from "motion/react";
import { Check, Copy, LayoutGrid, Loader2, Lock, ShieldCheck, X } from "lucide-react";
import {
  createDefaultCardPayload,
  hasGiftCardContent,
  type CardPayload,
} from "@/lib/cardState";
import {
  deriveUnlockAuthProof,
  encryptGiftCardWithPasscode,
  generateClientAuthSalt,
  isWebCryptoAvailable,
  MIN_GIFT_CARD_PASSCODE_LENGTH,
} from "@/lib/giftCardCrypto";
import { ensureCustomFontLoaded } from "@/lib/handwritingFont";
import { decodeCardFromHash, encodeCardToHash } from "@/lib/compression";
import {
  useThemeCustomAudio,
  useThemeCustomBulbs,
  useThemeCustomCover,
} from "@/lib/customOverrides";
import {
  DEFAULT_MUSIC_TRACK_ID,
  getMusicSnapshot,
  getMusicTrackById,
  retryBlockedAudio,
  startMusicTrack,
  stopMusic,
  toggleMusicTrack,
  useMusicState,
} from "@/lib/music";
import { playCardOpenChime } from "@/lib/sound";
import { getThemeById, PREFERRED_DEFAULT_THEME_ID } from "@/lib/themes";
import { SnowCanvas } from "./SnowCanvas";
import { EnvelopeStage } from "./EnvelopeStage";
import { CardStage } from "./CardStage";
import { GiftCardInsertOverlay } from "./GiftCardInsertOverlay";
import { FloatingDock } from "../ui/FloatingDock";
import { MusicPill } from "../ui/MusicPill";
import { YouTubeAudioHost } from "../ui/YouTubeAudioHost";
import {
  ZoomableStage,
  useCommittedZoomScale,
  type StageTransform,
} from "../studio/ZoomableStage";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { exportOfflineHtml, exportPrintablePdf } from "@/lib/export";

function subscribeReducedMotion(cb: () => void): () => void {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function subscribeHash(cb: () => void): () => void {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

function getHashSnapshot(): string {
  return window.location.hash;
}

interface CardViewerProps {
  initialPayload?: CardPayload;
  recipientMode?: boolean;
}

export function CardViewer({
  initialPayload,
  recipientMode = false,
}: CardViewerProps = {}) {
  const searchParams = useSearchParams();
  const queryTheme = recipientMode ? null : searchParams.get("theme");

  const urlHash = useSyncExternalStore(subscribeHash, getHashSnapshot, () => "");
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );

  const payload = useMemo<CardPayload>(() => {
    if (initialPayload) return initialPayload;
    const decoded = decodeCardFromHash(urlHash);
    if (decoded) return decoded;
    return createDefaultCardPayload(queryTheme ?? PREFERRED_DEFAULT_THEME_ID);
  }, [initialPayload, urlHash, queryTheme]);

  const [inEnvelope, setInEnvelope] = useState<boolean>(true);
  const [envelopePhase, setEnvelopePhase] = useState<"sealed" | "unsealed" | "turning">("sealed");
  const [envelopeOpenTrigger, setEnvelopeOpenTrigger] = useState<number>(0);
  const [angle, setAngle] = useState<number>(0);
  const [playbackKey, setPlaybackKey] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [bulbOverrides, setBulbOverrides] = useState<Record<string, boolean>>({});
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const [shareOpen, setShareOpen] = useState<boolean>(false);
  const [sharePasscode, setSharePasscode] = useState<string>("");
  const [shareSaving, setShareSaving] = useState<boolean>(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [sharedUrl, setSharedUrl] = useState<string | null>(null);
  const [sharedCopied, setSharedCopied] = useState<boolean>(false);
  const [scrubGiftAfterShare, setScrubGiftAfterShare] = useState<boolean>(false);
  const [scrubbedLocalNotice, setScrubbedLocalNotice] = useState<boolean>(false);
  const [previewZoom, setPreviewZoom] = useState<StageTransform>({
    scale: 1,
    tx: 0,
    ty: 0,
  });
  const [zoomHintDismissed, setZoomHintDismissed] = useState<boolean>(false);
  const [previewGestureActive, setPreviewGestureActive] = useState<boolean>(false);
  const committedPreviewScale = useCommittedZoomScale(
    previewZoom.scale,
    previewGestureActive,
  );
  const cancelPreviewTouchCallbacksRef = useRef<Set<() => void>>(new Set());
  const registerPreviewCancelTouch = useCallback((fn: () => void) => {
    cancelPreviewTouchCallbacksRef.current.add(fn);
    return () => {
      cancelPreviewTouchCallbacksRef.current.delete(fn);
    };
  }, []);
  const handlePreviewGestureStart = useCallback(() => {
    cancelPreviewTouchCallbacksRef.current.forEach((fn) => fn());
  }, []);

  useEscapeKey(shareOpen, () => setShareOpen(false));

  const hasAutoPlayedRef = useRef(false);
  const userPausedMusicRef = useRef(false);

  const theme = useMemo(() => {
    const requestedTheme = initialPayload
      ? payload.themeId
      : (queryTheme ?? payload.themeId);
    return getThemeById(requestedTheme);
  }, [initialPayload, queryTheme, payload.themeId]);

  const storedCustomCover = useThemeCustomCover(theme.id);
  const storedCustomBulbs = useThemeCustomBulbs(theme.id);
  const storedCustomAudio = useThemeCustomAudio(theme.id);
  const selectedTrackId = payload.musicTrackId ?? DEFAULT_MUSIC_TRACK_ID;
  const musicState = useMusicState();
  const hasMusic = Boolean(
    storedCustomAudio ||
      (selectedTrackId !== "none" &&
        (selectedTrackId !== "yt-custom" || payload.customYoutube?.videoId))
  );
  const displayMusicTitle = storedCustomAudio
    ? storedCustomAudio.name.replace(/\.[^.]+$/, "")
    : selectedTrackId === "yt-custom" && payload.customYoutube?.title
      ? payload.customYoutube.title
      : getMusicTrackById(selectedTrackId).title;

  useEffect(() => () => stopMusic(), []);
  useEffect(() => {
    if (payload.customFont?.ttfBase64) {
      void ensureCustomFontLoaded(payload.customFont.ttfBase64);
    }
  }, [payload.customFont?.ttfBase64]);
  const effectiveCustomCover = payload.customCoverDataUrl ?? storedCustomCover;
  const effectiveCustomBulbs = payload.customBulbs ?? storedCustomBulbs;
  const activeBulbs = useMemo(
    () =>
      effectiveCustomBulbs && effectiveCustomBulbs.length > 0
        ? effectiveCustomBulbs
        : effectiveCustomCover
          ? []
          : theme.bulbs,
    [effectiveCustomBulbs, effectiveCustomCover, theme.bulbs]
  );

  const litBulbs = useMemo<Record<string, boolean>>(
    () =>
      Object.fromEntries(
        activeBulbs.map((b) => [b.id, bulbOverrides[`${theme.id}:${b.id}`] ?? true])
      ),
    [activeBulbs, theme.id, bulbOverrides]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  const handleToggleBulb = useCallback(
    (bulbId: string) => {
      const key = `${theme.id}:${bulbId}`;
      setBulbOverrides((prev) => ({
        ...prev,
        [key]: !(prev[key] ?? true),
      }));
    },
    [theme.id]
  );

  const handleRequestPlayback = useCallback(() => {
    setPlaybackKey((k) => k + 1);
  }, []);

  const handleAngleChange = useCallback(
    (nextAngle: number) => {
      setAngle(nextAngle);
      if (nextAngle < 90) {
        setZoomHintDismissed(false);
        setPreviewZoom((prev) =>
          prev.scale !== 1 || prev.tx !== 0 || prev.ty !== 0
            ? { scale: 1, tx: 0, ty: 0 }
            : prev
        );
      }
      if (nextAngle >= 95 && !hasAutoPlayedRef.current) {
        hasAutoPlayedRef.current = true;
        if (soundEnabled) {
          playCardOpenChime();
          const snap = getMusicSnapshot();
          if (hasMusic && !userPausedMusicRef.current) {
            if (!snap.isPlaying) {
              startMusicTrack(
                selectedTrackId,
                storedCustomAudio,
                payload.customYoutube,
                payload.musicPlayback,
              );
            } else if (snap.autoplayBlocked) {
              retryBlockedAudio();
            }
          }
        }
      }
    },
    [soundEnabled, hasMusic, selectedTrackId, storedCustomAudio, payload.customYoutube, payload.musicPlayback]
  );

  const handleStartUnseal = useCallback(() => {
    if (soundEnabled && hasMusic && !userPausedMusicRef.current && !getMusicSnapshot().isPlaying) {
      startMusicTrack(
        selectedTrackId,
        storedCustomAudio,
        payload.customYoutube,
        payload.musicPlayback,
      );
    }
  }, [soundEnabled, hasMusic, selectedTrackId, storedCustomAudio, payload.customYoutube, payload.musicPlayback]);

  const handleToggleMusicPill = useCallback(() => {
    if (!soundEnabled) {
      setSoundEnabled(true);
      userPausedMusicRef.current = false;
      startMusicTrack(
        selectedTrackId,
        storedCustomAudio,
        payload.customYoutube,
        payload.musicPlayback,
      );
      return;
    }
    if (musicState.isPlaying && musicState.autoplayBlocked) {
      userPausedMusicRef.current = false;
      if (retryBlockedAudio()) return;
    }
    const willPlay = !musicState.isPlaying;
    userPausedMusicRef.current = !willPlay;
    toggleMusicTrack(
      selectedTrackId,
      storedCustomAudio,
      payload.customYoutube,
      payload.musicPlayback,
    );
  }, [
    soundEnabled,
    musicState.isPlaying,
    musicState.autoplayBlocked,
    selectedTrackId,
    storedCustomAudio,
    payload.customYoutube,
    payload.musicPlayback,
  ]);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) {
      stopMusic();
    } else if (hasMusic && !userPausedMusicRef.current && !inEnvelope) {
      startMusicTrack(
        selectedTrackId,
        storedCustomAudio,
        payload.customYoutube,
        payload.musicPlayback,
      );
    }
  }, [soundEnabled, hasMusic, inEnvelope, selectedTrackId, storedCustomAudio, payload.customYoutube, payload.musicPlayback]);

  const handleUnsealed = useCallback(() => {
    setInEnvelope(false);
    setEnvelopePhase("sealed");
    setAngle(0);
  }, []);

  const handleReturnToEnvelope = useCallback(() => {
    setAngle(0);
    setEnvelopePhase("sealed");
    setInEnvelope(true);
    setZoomHintDismissed(false);
    setPreviewZoom({ scale: 1, tx: 0, ty: 0 });
  }, []);

  const handleTogglePreviewZoom = useCallback(() => {
    setZoomHintDismissed(false);
    setPreviewZoom((prev) =>
      prev.scale > 1.05
        ? { scale: 1, tx: 0, ty: 0 }
        : { scale: 1.75, tx: 0, ty: 0 }
    );
  }, []);

  const handleResetPreviewZoom = useCallback(() => {
    setZoomHintDismissed(false);
    setPreviewZoom({ scale: 1, tx: 0, ty: 0 });
  }, []);

  const handlePreviewPanDrag = useCallback((dx: number, dy: number) => {
    if (Math.hypot(dx, dy) > 1) {
      setZoomHintDismissed(true);
    }
    setPreviewZoom((prev) => {
      if (prev.scale <= 1.02) return prev;
      const maxX = Math.round(window.innerWidth * 0.65 * prev.scale);
      const maxY = Math.round(window.innerHeight * 0.65 * prev.scale);
      return {
        ...prev,
        tx: Math.max(-maxX, Math.min(maxX, prev.tx + dx)),
        ty: Math.max(-maxY, Math.min(maxY, prev.ty + dy)),
      };
    });
  }, []);

  useEffect(() => {
    if (inEnvelope || shareOpen) return;
    const handleKeyZoom = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "+" || e.key === "=") {
        if (angle < 90) return;
        e.preventDefault();
        setZoomHintDismissed(false);
        setPreviewZoom((prev) => ({
          ...prev,
          scale: Math.min(3.2, Number((prev.scale + 0.35).toFixed(2))),
        }));
      } else if (e.key === "-") {
        if (previewZoom.scale <= 1.02) return;
        e.preventDefault();
        setPreviewZoom((prev) => {
          const next = Number((prev.scale - 0.35).toFixed(2));
          if (next <= 1.05) {
            setZoomHintDismissed(false);
            return { scale: 1, tx: 0, ty: 0 };
          }
          return { ...prev, scale: next };
        });
      } else if (e.key === "0") {
        if (previewZoom.scale <= 1.02) return;
        e.preventDefault();
        setZoomHintDismissed(false);
        setPreviewZoom({ scale: 1, tx: 0, ty: 0 });
      } else if (
        target &&
        (target.tagName === "BUTTON" ||
          target.tagName === "A" ||
          target.getAttribute("role") === "button")
      ) {
        return;
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleAngleChange(180);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleAngleChange(0);
      } else if (e.key === " ") {
        e.preventDefault();
        handleAngleChange(angle >= 90 ? 0 : 180);
      }
    };
    window.addEventListener("keydown", handleKeyZoom);
    return () => window.removeEventListener("keydown", handleKeyZoom);
  }, [inEnvelope, shareOpen, angle, previewZoom.scale, handleAngleChange]);

  const exportPayload = useMemo<CardPayload>(
    () => ({
      ...payload,
      ...(effectiveCustomCover ? { customCoverDataUrl: effectiveCustomCover } : {}),
      ...(effectiveCustomBulbs ? { customBulbs: effectiveCustomBulbs } : {}),
    }),
    [payload, effectiveCustomCover, effectiveCustomBulbs]
  );

  const hasGiftCard = hasGiftCardContent(exportPayload.giftCard);
  const meetsGiftPasscodeRequirement =
    !hasGiftCard || sharePasscode.trim().length >= MIN_GIFT_CARD_PASSCODE_LENGTH;

  const handleOpenShareModal = useCallback(() => {
    setShareError(null);
    setSharedUrl(null);
    setSharedCopied(false);
    setScrubbedLocalNotice(false);
    setShareOpen(true);
  }, []);

  const handleCreateShortLink = useCallback(async () => {
    const trimmedPass = sharePasscode.trim();
    if (hasGiftCard && trimmedPass.length < MIN_GIFT_CARD_PASSCODE_LENGTH) {
      setShareError(
        `A passcode of at least ${MIN_GIFT_CARD_PASSCODE_LENGTH} characters is required to protect your gift card.`
      );
      return;
    }

    setShareSaving(true);
    setShareError(null);
    try {
      const payloadToUpload: CardPayload = { ...exportPayload };
      let authProof: string | undefined;
      let clientAuthSalt: string | undefined;
      let legacyPasscode: string | undefined;

      if (trimmedPass.length > 0) {
        if (hasGiftCard && !isWebCryptoAvailable()) {
          setShareError(
            "End-to-end encryption requires HTTPS or localhost to share gift cards."
          );
          return;
        }

        if (isWebCryptoAvailable()) {
          if (hasGiftCard && exportPayload.giftCard) {
            payloadToUpload.encryptedGiftCard = await encryptGiftCardWithPasscode(
              exportPayload.giftCard,
              trimmedPass
            );
            delete payloadToUpload.giftCard;
          }
          clientAuthSalt = generateClientAuthSalt();
          authProof = await deriveUnlockAuthProof(trimmedPass, clientAuthSalt);
        } else {
          legacyPasscode = trimmedPass;
        }
      }

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payload: payloadToUpload,
          ...(authProof ? { authProof, clientAuthSalt } : {}),
          ...(legacyPasscode ? { passcode: legacyPasscode } : {}),
        }),
      });
      const data = (await res.json()) as { path?: string; error?: string };
      if (!res.ok || !data.path) {
        setShareError(data.error || "Could not create share link.");
        return;
      }

      if (scrubGiftAfterShare && hasGiftCard && typeof window !== "undefined") {
        if (window.location.hash.startsWith("#c=")) {
          const scrubbed: CardPayload = { ...exportPayload };
          delete scrubbed.giftCard;
          delete scrubbed.encryptedGiftCard;
          window.history.replaceState(null, "", encodeCardToHash(scrubbed));
        }
        setScrubbedLocalNotice(true);
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const fullUrl = `${origin}${data.path}`;
      setSharedUrl(fullUrl);
      try {
        await navigator.clipboard.writeText(fullUrl);
        setSharedCopied(true);
        showToast("Share link created & copied!");
      } catch {
        showToast("Share link created!");
      }
    } catch {
      setShareError("Could not reach the server to save your card.");
    } finally {
      setShareSaving(false);
    }
  }, [exportPayload, hasGiftCard, scrubGiftAfterShare, sharePasscode, showToast]);

  const handleDownloadHtml = useCallback(async () => {
    try {
      const litIds = activeBulbs.filter((b) => litBulbs[b.id] ?? true).map((b) => b.id);
      await exportOfflineHtml(exportPayload, theme, litIds, storedCustomAudio);
      showToast("Saved interactive offline card (.html)");
    } catch (err) {
      console.error(err);
      showToast("Could not save HTML card");
    }
  }, [exportPayload, activeBulbs, theme, litBulbs, storedCustomAudio, showToast]);

  const handleDownloadPdf = useCallback(async () => {
    try {
      setIsExportingPdf(true);
      const litIds = activeBulbs.filter((b) => litBulbs[b.id] ?? true).map((b) => b.id);
      await exportPrintablePdf(exportPayload, theme, litIds);
      showToast("Saved duplex print-ready card (.pdf)");
    } catch (err) {
      console.error(err);
      showToast("Could not generate PDF");
    } finally {
      setIsExportingPdf(false);
    }
  }, [exportPayload, activeBulbs, theme, litBulbs, showToast]);

  const composeHref = useMemo(() => {
    const hash = encodeCardToHash({ ...payload, themeId: theme.id });
    return `/compose${hash}`;
  }, [payload, theme.id]);

  return (
    <main
      id="main-content"
      className="relative flex h-dvh max-h-dvh w-full flex-col items-center justify-between overflow-hidden pb-24 pt-2 sm:pb-28 sm:pt-3"
      style={{ background: theme.palette.backdropGradient }}
    >
      {/* Seamless full-viewport overhead studio glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 no-print"
        style={{
          background:
            "radial-gradient(ellipse 80% 55% at 50% -10%, rgba(255, 244, 214, 0.11) 0%, rgba(147, 197, 253, 0.04) 42%, transparent 74%)",
        }}
      />

      {/* Soft snowy hillside horizon */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[18vh] min-h-[110px] w-full no-print"
      >
        <path
          d="M0 124 Q320 48 720 112 T1440 94 L1440 220 L0 220 Z"
          fill="rgba(226, 236, 248, 0.07)"
        />
        <path
          d="M0 156 Q420 96 860 154 T1440 132 L1440 220 L0 220 Z"
          fill="rgba(250, 246, 238, 0.11)"
        />
      </svg>

      <SnowCanvas disabled={reducedMotion} />
      <YouTubeAudioHost soundEnabled={soundEnabled} />

      {!recipientMode && (
        <Link
          href="/"
          data-viewer-home-link="true"
          className="fixed top-4 left-4 z-40 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/75 px-3 py-1.5 text-xs font-semibold text-neutral-800 shadow-sm backdrop-blur-xl transition hover:bg-white dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100 no-print"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">My Cards</span>
        </Link>
      )}

      {!inEnvelope && theme.artist && (
        /^https:\/\//i.test(theme.artist.url?.trim() ?? "") ? (
          <a
            href={theme.artist.url!.trim()}
            target="_blank"
            rel="noopener noreferrer"
            data-artist-credit="true"
            className="fixed top-4 right-4 z-40 inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/75 px-3 py-1.5 text-[11px] font-medium text-neutral-800 shadow-sm backdrop-blur-xl transition hover:bg-white dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100 no-print"
          >
            <span>Art by {theme.artist.name}</span>
          </a>
        ) : (
          <div
            data-artist-credit="true"
            className="pointer-events-none fixed top-4 right-4 z-40 inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/75 px-3 py-1.5 text-[11px] font-medium text-neutral-800 shadow-sm backdrop-blur-xl dark:border-white/15 dark:bg-neutral-900/75 dark:text-neutral-100 no-print"
          >
            <span>Art by {theme.artist.name}</span>
          </div>
        )
      )}

      {!inEnvelope && angle >= 72 && (
        <GiftCardInsertOverlay
          key={`gc-${theme.id}-${payload.giftCard?.code ?? "none"}-${playbackKey}`}
          giftCard={payload.giftCard}
          visible
          soundEnabled={soundEnabled}
          reducedMotion={reducedMotion}
        />
      )}

      {/* Apple HIG Now-Playing Music Pill */}
      {hasMusic && (
        <div
          className={`pointer-events-none fixed left-1/2 z-40 -translate-x-1/2 no-print ${
            !recipientMode
              ? "top-14 sm:top-4"
              : "top-[max(1rem,env(safe-area-inset-top))]"
          }`}
        >
          <MusicPill
            title={displayMusicTitle}
            isPlaying={musicState.isPlaying}
            soundEnabled={soundEnabled}
            autoplayBlocked={musicState.autoplayBlocked}
            onToggle={handleToggleMusicPill}
          />
        </div>
      )}

      {/* Subtle status toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/25 bg-neutral-900/80 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur-xl"
        >
          {toast}
        </div>
      )}

      {/* Interactive Keepsake Envelope -> 3D Greeting Card */}
      <div className="relative z-20 flex w-full flex-1 items-stretch justify-center">
        <AnimatePresence mode="wait">
          {inEnvelope ? (
            <EnvelopeStage
              key={`env-${theme.id}`}
              theme={theme}
              payload={payload}
              litBulbs={litBulbs}
              customCoverDataUrl={effectiveCustomCover}
              customBulbs={effectiveCustomBulbs}
              soundEnabled={soundEnabled}
              reducedMotion={reducedMotion}
              openTrigger={envelopeOpenTrigger}
              onStartUnseal={handleStartUnseal}
              onPhaseChange={setEnvelopePhase}
              onUnsealed={handleUnsealed}
            />
          ) : (
            <ZoomableStage
              key={`card-${theme.id}`}
              transform={previewZoom}
              onChange={setPreviewZoom}
              allowSingleFingerPan={previewZoom.scale > 1.05}
              allowUnzoomedOverflow
              clipOverflow={false}
              smoothTransition={!previewGestureActive}
              committedScale={committedPreviewScale}
              onGestureActiveChange={setPreviewGestureActive}
              onGestureStart={handlePreviewGestureStart}
              onResetZoom={handleResetPreviewZoom}
              className="flex-1 self-stretch w-full"
            >
              <CardStage
                theme={theme}
                payload={payload}
                targetAngle={angle}
                onAngleChange={handleAngleChange}
                playbackKey={playbackKey}
                soundEnabled={soundEnabled}
                reducedMotion={reducedMotion}
                litBulbs={litBulbs}
                onToggleBulb={handleToggleBulb}
                customCoverDataUrl={effectiveCustomCover}
                customBulbs={effectiveCustomBulbs}
                isZoomed={previewZoom.scale > 1.05}
                renderScale={committedPreviewScale}
                gestureActive={previewGestureActive}
                registerCancelTouch={registerPreviewCancelTouch}
                onPanDrag={handlePreviewPanDrag}
                onResetZoom={handleResetPreviewZoom}
              />
            </ZoomableStage>
          )}
        </AnimatePresence>
      </div>

      {!inEnvelope && previewZoom.scale > 1.05 && !zoomHintDismissed && (
        <div
          role="status"
          aria-live="polite"
          data-preview-zoom-hint="true"
          className="pointer-events-none fixed bottom-32 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-neutral-900/85 px-3.5 py-1.5 text-[11px] font-medium text-white shadow-lg backdrop-blur-xl no-print"
        >
          Drag to pan · Double-tap or press 0 to reset
        </div>
      )}

      <FloatingDock
        angle={angle}
        onAngleChange={handleAngleChange}
        onReplay={handleRequestPlayback}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        onDownloadHtml={handleDownloadHtml}
        onDownloadPdf={handleDownloadPdf}
        onCopyShareLink={recipientMode ? undefined : handleOpenShareModal}
        hideComposeLink={recipientMode}
        isExportingPdf={isExportingPdf}
        composeHref={composeHref}
        inEnvelope={inEnvelope}
        envelopePhase={envelopePhase}
        onOpenEnvelope={() => {
          if (envelopePhase === "sealed") {
            handleStartUnseal();
          }
          setEnvelopeOpenTrigger((c) => c + 1);
        }}
        onReturnToEnvelope={handleReturnToEnvelope}
        zoomScale={previewZoom.scale}
        onToggleZoom={handleTogglePreviewZoom}
      />

      {shareOpen && (
        <div
          data-share-card-modal="true"
          role="dialog"
          aria-modal="true"
          aria-label="Share Greeting Card"
          onClick={() => setShareOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm no-print"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
                  Share Card
                </h2>
                <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
                  Save to create a short link with a rich Discord preview.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share dialog"
                className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              {hasGiftCard && (
                <div
                  data-gift-card-e2ee-banner="true"
                  className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.08] p-3 text-left dark:border-emerald-400/25 dark:bg-emerald-400/10"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="text-[11.5px] leading-snug text-neutral-700 dark:text-neutral-200">
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      End-to-End Encrypted Gift Card
                    </p>
                    <p className="mt-0.5 text-neutral-600 dark:text-neutral-300">
                      A passcode ({MIN_GIFT_CARD_PASSCODE_LENGTH}+ characters) is required. Your gift card code is encrypted with AES-256-GCM in your browser—our server never sees your passcode or code.
                    </p>
                  </div>
                </div>
              )}

              <label className="block">
                <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                  <Lock className="h-3.5 w-3.5" />
                  <span>
                    Passcode / Passphrase{" "}
                    {hasGiftCard
                      ? `(required · ${MIN_GIFT_CARD_PASSCODE_LENGTH}+ characters)`
                      : "(optional)"}
                  </span>
                </span>
                <input
                  type="text"
                  value={sharePasscode}
                  onChange={(e) => setSharePasscode(e.target.value)}
                  data-share-passcode-input="true"
                  required={hasGiftCard}
                  minLength={hasGiftCard ? MIN_GIFT_CARD_PASSCODE_LENGTH : undefined}
                  placeholder={
                    hasGiftCard
                      ? `Required passphrase (${MIN_GIFT_CARD_PASSCODE_LENGTH}+ characters)`
                      : "Optional passcode"
                  }
                  className="w-full rounded-xl border border-black/12 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-[#b91c1c] focus:outline-none dark:border-white/15 dark:bg-neutral-800 dark:text-white"
                />
                {hasGiftCard &&
                  sharePasscode.trim().length > 0 &&
                  sharePasscode.trim().length < MIN_GIFT_CARD_PASSCODE_LENGTH && (
                    <span className="mt-1 block text-[11px] font-medium text-amber-700 dark:text-amber-300">
                      Enter {MIN_GIFT_CARD_PASSCODE_LENGTH - sharePasscode.trim().length} more character
                      {MIN_GIFT_CARD_PASSCODE_LENGTH - sharePasscode.trim().length === 1 ? "" : "s"}
                    </span>
                  )}
              </label>

              {!sharedUrl && hasGiftCard && (
                <label className="flex cursor-pointer items-center gap-2 text-[11.5px] text-neutral-600 dark:text-neutral-300">
                  <input
                    type="checkbox"
                    checked={scrubGiftAfterShare}
                    onChange={(e) => setScrubGiftAfterShare(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-neutral-300 accent-emerald-600"
                  />
                  <span>Remove gift card code from this tab&apos;s URL after sharing</span>
                </label>
              )}

              {shareError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {shareError}
                </p>
              )}

              {sharedUrl ? (
                <div className="space-y-2.5 rounded-2xl border border-black/10 bg-black/[0.03] p-3 dark:border-white/12 dark:bg-white/[0.04]">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      data-generated-share-url="true"
                      value={sharedUrl}
                      className="flex-1 rounded-xl border border-black/10 bg-white px-2.5 py-1.5 font-mono text-xs text-neutral-900 focus:outline-none dark:border-white/12 dark:bg-neutral-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(sharedUrl);
                          setSharedCopied(true);
                          window.setTimeout(() => setSharedCopied(false), 2000);
                        } catch {
                          // ignore
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-neutral-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
                    >
                      {sharedCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{sharedCopied ? "Copied" : "Copy"}</span>
                    </button>
                  </div>

                  {/* Compact Discord Embed Preview */}
                  <div className="rounded-xl border-l-4 border-[#b91c1c] bg-neutral-900/90 p-2.5 text-left text-white">
                    <div className="text-[10px] text-white/60">Discord Link Preview</div>
                    <div className="text-xs font-semibold text-sky-300">
                      {payload.recipient.trim()
                        ? `Special Delivery for ${payload.recipient.trim()}`
                        : "Special Delivery — Greeting Card"}
                    </div>
                    <div className="text-[11px] text-white/75">
                      {hasGiftCard || sharePasscode.trim()
                        ? "Enter your passcode to unseal your interactive card."
                        : "Tap to unseal your interactive card."}
                    </div>
                  </div>

                  {(hasGiftCard || sharePasscode.trim().length > 0) && (
                    <p className="text-[11px] leading-snug text-neutral-600 dark:text-neutral-300">
                      Send the passcode separately—avoid pasting both the link and passcode in the same chat.
                    </p>
                  )}
                  {scrubbedLocalNotice && (
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                      Gift card code removed from this tab&apos;s URL hash.
                    </p>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={shareSaving || !meetsGiftPasscodeRequirement}
                  data-create-share-link="true"
                  onClick={handleCreateShortLink}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-neutral-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50 dark:bg-white dark:text-neutral-900"
                >
                  {shareSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Create Share Link</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
