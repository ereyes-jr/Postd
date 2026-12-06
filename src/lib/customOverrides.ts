"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { LightBulbSpec } from "@/themes/types";

const OVERRIDE_EVENT = "snoops-override-change";

export interface CustomAudioSnippet {
  name: string;
  dataUrl: string;
  startSec: number;
  durationSec: number;
}

const memoryAudioOverrides = new Map<string, string | null>();

function coverKey(themeId: string): string {
  return `snoops:cover:${themeId}`;
}

function bulbsKey(themeId: string): string {
  return `snoops:bulbs:${themeId}`;
}

function audioKey(themeId: string): string {
  return `snoops:audio:${themeId}`;
}

function subscribeOverrides(cb: () => void): () => void {
  const onStorage = () => cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener(OVERRIDE_EVENT, onStorage);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(OVERRIDE_EVENT, onStorage);
  };
}

export function saveThemeCustomCover(themeId: string, dataUrl: string | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (dataUrl) {
      window.localStorage.setItem(coverKey(themeId), dataUrl);
    } else {
      window.localStorage.removeItem(coverKey(themeId));
    }
    window.dispatchEvent(new Event(OVERRIDE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function saveThemeCustomBulbs(
  themeId: string,
  bulbs: LightBulbSpec[] | null
): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (bulbs && bulbs.length > 0) {
      window.localStorage.setItem(bulbsKey(themeId), JSON.stringify(bulbs));
    } else {
      window.localStorage.removeItem(bulbsKey(themeId));
    }
    window.dispatchEvent(new Event(OVERRIDE_EVENT));
    return true;
  } catch {
    return false;
  }
}

export function useThemeCustomCover(themeId: string): string | null {
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(coverKey(themeId));
    } catch {
      return null;
    }
  }, [themeId]);

  return useSyncExternalStore(subscribeOverrides, getSnapshot, () => null);
}

export function useThemeCustomBulbs(themeId: string): LightBulbSpec[] | null {
  const getSnapshot = useCallback(() => {
    try {
      return window.localStorage.getItem(bulbsKey(themeId));
    } catch {
      return null;
    }
  }, [themeId]);

  const raw = useSyncExternalStore(subscribeOverrides, getSnapshot, () => null);

  return useMemo(() => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0
        ? (parsed as LightBulbSpec[])
        : null;
    } catch {
      return null;
    }
  }, [raw]);
}

export function saveThemeCustomAudio(
  themeId: string,
  snippet: CustomAudioSnippet | null,
): boolean {
  if (typeof window === "undefined") return false;
  if (!snippet) {
    memoryAudioOverrides.delete(themeId);
    try {
      window.localStorage.removeItem(audioKey(themeId));
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(new Event(OVERRIDE_EVENT));
    return true;
  }

  const serialized = JSON.stringify(snippet);
  memoryAudioOverrides.set(themeId, serialized);
  try {
    window.localStorage.setItem(audioKey(themeId), serialized);
  } catch {
    // Large audio files remain cached in memory for the current session
  }
  window.dispatchEvent(new Event(OVERRIDE_EVENT));
  return true;
}

export function useThemeCustomAudio(themeId: string): CustomAudioSnippet | null {
  const getSnapshot = useCallback(() => {
    const inMemory = memoryAudioOverrides.get(themeId);
    if (inMemory !== undefined) return inMemory;
    try {
      return window.localStorage.getItem(audioKey(themeId));
    } catch {
      return null;
    }
  }, [themeId]);

  const raw = useSyncExternalStore(subscribeOverrides, getSnapshot, () => null);

  return useMemo(() => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<CustomAudioSnippet>;
      if (
        typeof parsed.dataUrl === "string" &&
        parsed.dataUrl.startsWith("data:audio/") &&
        typeof parsed.name === "string"
      ) {
        return {
          name: parsed.name,
          dataUrl: parsed.dataUrl,
          startSec: typeof parsed.startSec === "number" ? parsed.startSec : 0,
          durationSec:
            typeof parsed.durationSec === "number" ? parsed.durationSec : 15,
        };
      }
      return null;
    } catch {
      return null;
    }
  }, [raw]);
}
