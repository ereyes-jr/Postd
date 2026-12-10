"use client";

import { useSyncExternalStore } from "react";

export const GUIDED_TIPS_STORAGE_KEY = "postd-guided-tips-enabled-v1";
const GUIDED_TIPS_EVENT = "postd-guided-tips-change";

function subscribeGuidedTips(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === GUIDED_TIPS_STORAGE_KEY) {
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(GUIDED_TIPS_EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(GUIDED_TIPS_EVENT, cb);
  };
}

function getGuidedTipsSnapshot(): boolean {
  try {
    return window.localStorage.getItem(GUIDED_TIPS_STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

export function setGuidedTipsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(GUIDED_TIPS_STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore restricted storage contexts
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GUIDED_TIPS_EVENT));
  }
}

export function useGuidedTipsEnabled(): boolean {
  return useSyncExternalStore(
    subscribeGuidedTips,
    getGuidedTipsSnapshot,
    () => false,
  );
}
