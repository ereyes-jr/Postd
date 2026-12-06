"use client";

import React, { useCallback, useEffect, useRef } from "react";
import {
  registerYoutubeSeekHandler,
  reportYoutubeTelemetry,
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pulseTimersRef = useRef<number[]>([]);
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
      return Math.max(0, Math.min(100, Math.round(baseGain * 65 * gain * fadeScale)));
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
      return;
    }
    registerYoutubeSeekHandler((sec: number) => {
      lastLoopSeekAtRef.current = Date.now();
      fadeStopTriggeredRef.current = false;
      postCommand("seekTo", [Math.max(0, sec), true]);
      postCommand("playVideo");
    });
    return () => registerYoutubeSeekHandler(null);
  }, [activeYoutube, postCommand]);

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
    const timers = pulseTimersRef.current;
    return () => {
      for (const id of timers) {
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
  const src = `https://www.youtube.com/embed/${safeId}?autoplay=1&start=${start}&${loopParams}&rel=0&modestbranding=1&enablejsapi=1${
    origin ? `&origin=${origin}` : ""
  }`;

  const handleLoad = () => {
    subscribeToIframeEvents();
    pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
    const t1 = window.setTimeout(() => {
      subscribeToIframeEvents();
      pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
    }, 450);
    const t2 = window.setTimeout(() => {
      subscribeToIframeEvents();
      pushVolumeToIframe(masterVolume, soundCheckEnabled, loudnessOffsetDb);
    }, 1150);
    pulseTimersRef.current.push(t1, t2);
  };

  return (
    <iframe
      ref={iframeRef}
      key={`${safeId}-${start}`}
      src={src}
      onLoad={handleLoad}
      title={`Audio stream: ${title}`}
      allow="autoplay; encrypted-media"
      referrerPolicy="strict-origin-when-cross-origin"
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none fixed bottom-0 left-0 h-px w-px opacity-0"
    />
  );
}
