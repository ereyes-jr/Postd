"use client";

import { useSyncExternalStore } from "react";

export interface ViewportProfile {
  width: number;
  height: number;
  isCompactWidth: boolean;
  isNarrowPhone: boolean;
  isCompactHeight: boolean;
  isVeryShort: boolean;
  isTouch: boolean;
}

const SERVER_VIEWPORT_PROFILE: ViewportProfile = {
  width: 1280,
  height: 800,
  isCompactWidth: false,
  isNarrowPhone: false,
  isCompactHeight: false,
  isVeryShort: false,
  isTouch: false,
};

let cachedProfile: ViewportProfile = { ...SERVER_VIEWPORT_PROFILE };
const viewportListeners = new Set<() => void>();
let listenersAttached = false;

function readViewportMetrics(): ViewportProfile {
  if (typeof window === "undefined") {
    return SERVER_VIEWPORT_PROFILE;
  }

  const vv = window.visualViewport;
  const rawW = vv ? vv.width : window.innerWidth;
  const rawH = vv ? vv.height : window.innerHeight;
  const width = Math.max(240, Math.round(rawW || window.innerWidth || 1280));
  const height = Math.max(320, Math.round(rawH || window.innerHeight || 800));
  const coarsePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(pointer: coarse)").matches;
  const isTouch =
    coarsePointer ||
    (typeof navigator !== "undefined" && (navigator.maxTouchPoints ?? 0) > 0);

  return {
    width,
    height,
    isCompactWidth: width < 640,
    isNarrowPhone: width < 380,
    isCompactHeight: height <= 680,
    isVeryShort: height <= 590,
    isTouch,
  };
}

function refreshCachedProfile(): void {
  const next = readViewportMetrics();
  if (
    next.width === cachedProfile.width &&
    next.height === cachedProfile.height &&
    next.isTouch === cachedProfile.isTouch
  ) {
    return;
  }
  cachedProfile = next;
  for (const listener of viewportListeners) {
    listener();
  }
}

function subscribeViewport(listener: () => void): () => void {
  viewportListeners.add(listener);

  if (typeof window !== "undefined" && !listenersAttached) {
    listenersAttached = true;
    cachedProfile = readViewportMetrics();
    window.addEventListener("resize", refreshCachedProfile, { passive: true });
    window.addEventListener("orientationchange", refreshCachedProfile, {
      passive: true,
    });
    window.visualViewport?.addEventListener("resize", refreshCachedProfile, {
      passive: true,
    });
  }

  return () => {
    viewportListeners.delete(listener);
  };
}

function getViewportSnapshot(): ViewportProfile {
  if (typeof window === "undefined") {
    return SERVER_VIEWPORT_PROFILE;
  }
  const latest = readViewportMetrics();
  if (
    latest.width !== cachedProfile.width ||
    latest.height !== cachedProfile.height ||
    latest.isTouch !== cachedProfile.isTouch
  ) {
    cachedProfile = latest;
  }
  return cachedProfile;
}

/**
 * Live viewport + visualViewport profile for dynamic sizing across
 * ultra-compact outer foldable screens, iPhones, iPads, and desktops.
 */
export function useViewportProfile(): ViewportProfile {
  return useSyncExternalStore(
    subscribeViewport,
    getViewportSnapshot,
    () => SERVER_VIEWPORT_PROFILE,
  );
}
