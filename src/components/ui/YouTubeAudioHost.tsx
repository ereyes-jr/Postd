"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  registerYoutubeRetryHandler,
  registerYoutubeSeekHandler,
  reportYoutubeTelemetry,
  setMusicAutoplayBlocked,
  stopMusic,
  useMusicState,
} from "@/lib/music";
import {
  dbToLinearGain,
  perceptualVolumeGain,
  useMasterVolume,
  useSoundCheck,
} from "@/lib/sound";

/**
 * Visually-hidden YouTube embed audio player for TOS-compliant streaming.
 * Subscribes to YouTube IFrame postMessage telemetry (`infoDelivery`) to
 * power Start/End clip boundaries, seamless Smart BGM intro-skipping loops,
 * gentle Play Once fade-outs, Sound Check normalization, and live scrubbing.
 */
export function YouTubeAudioHost({ soundEnabled }: { soundEnabled: boolean }) {
  const musicState = useMusicState();
  const masterVolume = useMasterVolume();
  const soundCheckEnabled = useSoundCheck();
  const [showTapToPlay, setShowTapToPlay] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pulseTimersRef = useRef<number[]>([]);
  const watchdogTimerRef = useRef<number | null>(null);
  const mountWatchdogTimerRef = useRef<number | null>(null);
  const hasConfirmedPlayRef = useRef(false);
  const lastLoopSeekAtRef = useRef(0);
  const fadeStopTriggeredRef = useRef(false);
  const lastKnownDurationRef = useRef(0);

  const activeYoutube =
    soundEnabled && musicState.isPlaying ? musicState.activeYoutube : null;

  const activeYoutubeRef = useRef(activeYoutube);
  const masterVolRef = useRef(masterVolume);
  const soundCheckRef = useRef(soundCheckEnabled);

  useEffect(() => {
    activeYoutubeRef.current = activeYoutube;
    fadeStopTriggeredRef.current = false;
    lastKnownDurationRef.current = activeYoutube?.durationSec ?? 0;
    hasConfirmedPlayRef.current = false;
    queueMicrotask(() => {
      setShowTapToPlay(false);
    });
  }, [activeYoutube]);

  useEffect(() => {
    masterVolRef.current = masterVolume;
  }, [masterVolume]);

  useEffect(() => {
    soundCheckRef.current = soundCheckEnabled;
  }, [soundCheckEnabled]);

  const computeEffectiveYoutubePct = useCallback(
    (vol: number, scEnabled: boolean, offsetDb: number, fadeScale = 1) => {
      const baseGain = perceptualVolumeGain(vol);
      const gain = scEnabled ? dbToLinearGain(offsetDb) : 1;
      return Math.max(0, Math.min(100, Math.round(baseGain * 48 * gain * fadeScale)));
    },
    [],
  );

  const postCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify({ event: "command", func, args }), "*");
  }, []);

  const pushVolumeToIframe = useCallback(
    (vol: number, scEnabled: boolean, offsetDb: number, fadeScale = 1) => {
      const pct = computeEffectiveYoutubePct(vol, scEnabled, offsetDb, fadeScale);
      if (pct === 0) {
        postCommand("mute");
      } else {
        postCommand("unMute");
        postCommand("setVolume", [pct]);
      }
    },
    [computeEffectiveYoutubePct, postCommand],
  );

  const subscribeToIframeEvents = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      "*",
    );
  }, []);

  useEffect(() => {
    if (!activeYoutube) {
      registerYoutubeSeekHandler(null);
      registerYoutubeRetryHandler(null);
      return;
    }
    registerYoutubeSeekHandler((sec: number) => {
      lastLoopSeekAtRef.current = Date.now();
      fadeStopTriggeredRef.current = false;
      postCommand("seekTo", [Math.max(0, sec), true]);
      postCommand("playVideo");
    });
    registerYoutubeRetryHandler(() => {
      subscribeToIframeEvents();
      pushVolumeToIframe(
        masterVolRef.current,
        soundCheckRef.current,
        activeYoutube.loudnessOffsetDb,
      );
      postCommand("playVideo");
      setShowTapToPlay(true);
    });
    return () => {
      registerYoutubeSeekHandler(null);
      registerYoutubeRetryHandler(null);
    };
  }, [activeYoutube, postCommand, pushVolumeToIframe, subscribeToIframeEvents]);

  useEffect(() => {
    if (!activeYoutube) return;
    pushVolumeToIframe(
      masterVolume,
      soundCheckEnabled,
      activeYoutube.loudnessOffsetDb,
    );
  }, [activeYoutube, masterVolume, soundCheckEnabled, pushVolumeToIframe]);

  // Listen to YouTube IFrame `infoDelivery` for live time, loop-back, & fade-out
  useEffect(() => {
    if (!activeYoutube) return undefined;

    const handleMessage = (event: MessageEvent) => {
      if (typeof event.origin !== "string" || !event.origin.includes("youtube.com")) {
        return;
      }
      if (typeof event.data !== "string") return;

      let parsed: {
        event?: string;
        info?: {
          currentTime?: number;
          duration?: number;
          playerState?: number;
        };
      };
      try {
        parsed = JSON.parse(event.data);
      } catch {
        return;
      }

      if (parsed.event !== "infoDelivery" || !parsed.info) return;

      const yt = activeYoutubeRef.current;
      if (!yt) return;

      const cur =
        typeof parsed.info.currentTime === "number" ? parsed.info.currentTime : undefined;
      const incomingDur =
        typeof parsed.info.duration === "number" && parsed.info.duration > 0
          ? parsed.info.duration
          : undefined;
      if (incomingDur !== undefined) {
        lastKnownDurationRef.current = incomingDur;
      }
      const dur =
        incomingDur ??
        (lastKnownDurationRef.current > 0 ? lastKnownDurationRef.current : undefined) ??
        (yt.durationSec && yt.durationSec > 0 ? yt.durationSec : undefined);
      const pState =
        typeof parsed.info.playerState === "number" ? parsed.info.playerState : undefined;

      if (cur !== undefined) {
        reportYoutubeTelemetry(cur, dur ?? 0);
      }

      if (pState === 1 || (cur !== undefined && cur > (yt.startSec || 0) + 0.15)) {
        hasConfirmedPlayRef.current = true;
        if (watchdogTimerRef.current !== null) {
          window.clearTimeout(watchdogTimerRef.current);
          watchdogTimerRef.current = null;
        }
        if (mountWatchdogTimerRef.current !== null) {
          window.clearTimeout(mountWatchdogTimerRef.current);
          mountWatchdogTimerRef.current = null;
        }
        setMusicAutoplayBlocked(false);
        setShowTapToPlay(false);
      }

      const vol = masterVolRef.current;
      const sc = soundCheckRef.current;
      const startSec = Math.max(0, yt.startSec || 0);
      const userEnd =
        typeof yt.endSec === "number" && yt.endSec > startSec + 1 ? yt.endSec : undefined;

      if (yt.loopMode === "once") {
        const naturalEnd = dur && dur > 5 ? dur - 0.6 : undefined;
        const effectiveEnd =
          userEnd && naturalEnd
            ? Math.min(userEnd, naturalEnd)
            : userEnd ?? naturalEnd;

        if (pState === 0) {
          stopMusic();
          return;
        }
        if (effectiveEnd !== undefined && cur !== undefined) {
          const remaining = effectiveEnd - cur;
          if (remaining <= 0 && !fadeStopTriggeredRef.current) {
            fadeStopTriggeredRef.current = true;
            postCommand("pauseVideo");
            stopMusic();
            return;
          }
          if (remaining > 0 && remaining <= 1.2) {
            pushVolumeToIframe(vol, sc, yt.loudnessOffsetDb, remaining / 1.2);
          }
        }
        return;
      }

      // Smart BGM loop or normal Loop
      const fallbackTrim = yt.loopMode === "bgm" ? 2.4 : 0.8;
      const naturalEnd = dur && dur > 12 ? dur - fallbackTrim : undefined;
      const effectiveEnd =
        userEnd && naturalEnd
          ? Math.min(userEnd, naturalEnd)
          : userEnd ?? naturalEnd;

      const loopReturnSec =
        yt.loopMode === "bgm"
          ? Math.max(0, yt.loopStartSec ?? startSec)
          : startSec;

      if (pState === 0) {
        lastLoopSeekAtRef.current = Date.now();
        postCommand("seekTo", [loopReturnSec, true]);
        postCommand("playVideo");
        return;
      }

      if (effectiveEnd !== undefined && cur !== undefined) {
        const remaining = effectiveEnd - cur;
        if (
          remaining <= 0 &&
          Date.now() - lastLoopSeekAtRef.current > 1200
        ) {
          lastLoopSeekAtRef.current = Date.now();
          if (yt.loopMode === "bgm") {
            pushVolumeToIframe(vol, sc, yt.loudnessOffsetDb, 0.2);
            postCommand("seekTo", [loopReturnSec, true]);
            window.setTimeout(() => {
              const latest = activeYoutubeRef.current;
              if (latest) {
                pushVolumeToIframe(
                  masterVolRef.current,
                  soundCheckRef.current,
                  latest.loudnessOffsetDb,
                  1,
                );
              }
            }, 350);
          } else {
            postCommand("seekTo", [loopReturnSec, true]);
          }
        } else if (yt.loopMode === "bgm" && remaining > 0 && remaining <= 0.45) {
          pushVolumeToIframe(
            vol,
            sc,
            yt.loudnessOffsetDb,
            Math.max(0.25, remaining / 0.45),
          );
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [activeYoutube, postCommand, pushVolumeToIframe]);

  useEffect(() => {
    if (!activeYoutube?.videoId) return undefined;
    mountWatchdogTimerRef.current = window.setTimeout(() => {
      if (activeYoutubeRef.current && !hasConfirmedPlayRef.current) {
        setMusicAutoplayBlocked(true);
        setShowTapToPlay(true);
      }
    }, 3200);
    return () => {
      if (mountWatchdogTimerRef.current !== null) {
        window.clearTimeout(mountWatchdogTimerRef.current);
        mountWatchdogTimerRef.current = null;
      }
      if (watchdogTimerRef.current !== null) {
        window.clearTimeout(watchdogTimerRef.current);
        watchdogTimerRef.current = null;
      }
      for (const id of pulseTimersRef.current) {
        window.clearTimeout(id);
      }
      pulseTimersRef.current = [];
    };
  }, [activeYoutube?.videoId]);

  if (!activeYoutube?.videoId) {
    return null;
  }

  const { videoId, startSec, title, loudnessOffsetDb, loopMode } = activeYoutube;
  const safeId = encodeURIComponent(videoId);
  const start = Math.max(0, Math.floor(startSec || 0));
  const origin =
    typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
  const loopParams = loopMode === "once" ? "loop=0" : `loop=1&playlist=${safeId}`;
  const src = `https://www.youtube.com/embed/${safeId}?autoplay=1&playsinline=1&start=${start}&${loopParams}&rel=0&modestbranding=1&enablejsapi=1${
    origin ? `&origin=${origin}` : ""
  }`;
  const tapOverlayVisible = Boolean(activeYoutube) && showTapToPlay;

  const handleLoad = () => {
    subscribeToIframeEvents();
    pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
    postCommand("playVideo");
    const t1 = window.setTimeout(() => {
      subscribeToIframeEvents();
      pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
      if (!hasConfirmedPlayRef.current) postCommand("playVideo");
    }, 450);
    const t2 = window.setTimeout(() => {
      subscribeToIframeEvents();
      pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
    }, 1150);
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
    }
    watchdogTimerRef.current = window.setTimeout(() => {
      if (activeYoutubeRef.current && !hasConfirmedPlayRef.current) {
        setMusicAutoplayBlocked(true);
        setShowTapToPlay(true);
      }
    }, 1700);
    pulseTimersRef.current.push(t1, t2);
  };

  return (
    <div
      data-youtube-tap-card={tapOverlayVisible ? "true" : undefined}
      className={
        tapOverlayVisible
          ? "fixed top-[max(4.5rem,env(safe-area-inset-top))] left-1/2 z-[70] w-[min(272px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-white/25 bg-neutral-950/92 p-2.5 text-white shadow-[0_20px_50px_rgba(0,0,0,0.48)] backdrop-blur-2xl"
          : "pointer-events-none fixed -left-[9999px] bottom-0 h-[112px] w-[200px] opacity-[0.01]"
      }
    >
      {tapOverlayVisible && (
        <div className="mb-2 flex items-center justify-between gap-2 px-0.5 text-[11px] font-medium text-neutral-100">
          <span className="truncate">Tap ▶ below to play music on mobile</span>
          <button
            type="button"
            onClick={() => {
              setShowTapToPlay(false);
              stopMusic();
            }}
            aria-label="Close mobile music player"
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-300 transition hover:bg-white/15 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <iframe
        ref={iframeRef}
        key={`${safeId}-${start}`}
        data-youtube-audio-iframe="true"
        src={src}
        onLoad={handleLoad}
        title={`Audio stream: ${title}`}
        allow="autoplay; encrypted-media"
        referrerPolicy="strict-origin-when-cross-origin"
        aria-hidden={!tapOverlayVisible}
        tabIndex={tapOverlayVisible ? 0 : -1}
        className={tapOverlayVisible ? "h-[146px] w-full rounded-xl border-0" : "h-full w-full border-0"}
      />
    </div>
  );
}
