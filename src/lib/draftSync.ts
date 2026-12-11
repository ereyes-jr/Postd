"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { CardPayload } from "@/lib/cardState";

export type DraftSyncState = "off" | "syncing" | "synced" | "idle" | "error";

export interface DraftSyncStatus {
  state: DraftSyncState;
  pollIntervalMs: number | null;
  lastSyncedAt: number | null;
}

export const OFF_SYNC_STATUS: DraftSyncStatus = {
  state: "off",
  pollIntervalMs: null,
  lastSyncedAt: null,
};

export const SYNC_ACTIVE_POLL_MS = 1500;
export const SYNC_WARM_POLL_MS = 3000;
export const SYNC_COOL_POLL_MS = 6000;
export const SYNC_STANDBY_POLL_MS = 15000;

/**
 * Adaptive ("foveated") polling cadence: fast 1.5s while actively editing or
 * receiving strokes, stepping back smoothly during idle periods to save
 * bandwidth and battery.
 */
export function computeAdaptivePollIntervalMs(idleMs: number): number {
  if (idleMs < 20_000) return SYNC_ACTIVE_POLL_MS;
  if (idleMs < 60_000) return SYNC_WARM_POLL_MS;
  if (idleMs < 180_000) return SYNC_COOL_POLL_MS;
  return SYNC_STANDBY_POLL_MS;
}

export function formatPollRateLabel(ms: number | null): string {
  if (!ms) return "";
  const seconds = ms / 1000;
  return Number.isInteger(seconds) ? `${seconds}s` : `${seconds.toFixed(1)}s`;
}

interface RawSyncPhase {
  phase: Exclude<DraftSyncState, "off">;
  pollIntervalMs: number;
  lastSyncedAt: number | null;
}

interface UseAdaptiveDraftPullOptions {
  draftId: string | null;
  isDirtyRef: MutableRefObject<boolean>;
  lastSyncedAtRef: MutableRefObject<number>;
  onRemotePayload: (payload: CardPayload, updatedAt: number) => void;
  onRetryPush?: () => Promise<number | null>;
}

export function useAdaptiveDraftPull({
  draftId,
  isDirtyRef,
  lastSyncedAtRef,
  onRemotePayload,
  onRetryPush,
}: UseAdaptiveDraftPullOptions) {
  const [rawStatus, setRawStatus] = useState<RawSyncPhase>({
    phase: "synced",
    pollIntervalMs: SYNC_ACTIVE_POLL_MS,
    lastSyncedAt: null,
  });

  const lastActivityAtRef = useRef<number>(0);
  const lastPullAtRef = useRef<number>(0);
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const onRemotePayloadRef = useRef(onRemotePayload);
  const onRetryPushRef = useRef(onRetryPush);
  useEffect(() => {
    onRemotePayloadRef.current = onRemotePayload;
  }, [onRemotePayload]);
  useEffect(() => {
    onRetryPushRef.current = onRetryPush;
  }, [onRetryPush]);

  const clearScheduled = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clearPulse = useCallback(() => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
      pulseTimerRef.current = null;
    }
  }, []);

  const performPullRef = useRef<(options?: { manual?: boolean; forceActive?: boolean }) => void>(
    () => {},
  );

  const scheduleNextTick = useCallback(
    (delayMs?: number) => {
      clearScheduled();
      if (!draftId) return;
      const idleMs = Math.max(0, Date.now() - (lastActivityAtRef.current || Date.now()));
      const nextDelay = delayMs ?? computeAdaptivePollIntervalMs(idleMs);
      timerRef.current = window.setTimeout(() => {
        performPullRef.current();
      }, nextDelay);
    },
    [draftId, clearScheduled],
  );

  const performPull = useCallback(
    (options?: { manual?: boolean; forceActive?: boolean }) => {
      if (!draftId) return;
      if (options?.forceActive) {
        lastActivityAtRef.current = Date.now();
      }
      if (
        (!options?.manual && document.visibilityState !== "visible") ||
        isDirtyRef.current ||
        inFlightRef.current
      ) {
        scheduleNextTick();
        return;
      }

      const since = lastSyncedAtRef.current;
      const query = since > 0 ? `?since=${since}` : "";
      inFlightRef.current = true;
      lastPullAtRef.current = Date.now();

      if (options?.manual) {
        clearPulse();
        setRawStatus((prev) => ({
          ...prev,
          phase: "syncing",
          pollIntervalMs: SYNC_ACTIVE_POLL_MS,
        }));
      }

      fetch(`/api/drafts/${encodeURIComponent(draftId)}${query}`, {
        cache: "no-store",
      })
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{
                id: string;
                updatedAt: number;
                unchanged?: boolean;
                payload?: CardPayload;
              }>)
            : null,
        )
        .then((data) => {
          if (!data) {
            setRawStatus((prev) => ({
              ...prev,
              phase: "error",
              pollIntervalMs: Math.max(SYNC_WARM_POLL_MS, prev.pollIntervalMs),
            }));
            scheduleNextTick(SYNC_WARM_POLL_MS);
            return;
          }

          if (!data.unchanged && data.payload && !isDirtyRef.current) {
            if (data.updatedAt > lastSyncedAtRef.current) {
              lastSyncedAtRef.current = data.updatedAt;
              lastActivityAtRef.current = Date.now();
              onRemotePayloadRef.current(data.payload, data.updatedAt);

              clearPulse();
              setRawStatus({
                phase: "syncing",
                pollIntervalMs: SYNC_ACTIVE_POLL_MS,
                lastSyncedAt: data.updatedAt,
              });
              pulseTimerRef.current = window.setTimeout(() => {
                setRawStatus((prev) =>
                  prev.phase === "syncing"
                    ? { ...prev, phase: "synced", pollIntervalMs: SYNC_ACTIVE_POLL_MS }
                    : prev,
                );
              }, 650);
              scheduleNextTick(SYNC_ACTIVE_POLL_MS);
              return;
            }
          }

          const idleMs = Math.max(0, Date.now() - (lastActivityAtRef.current || Date.now()));
          const nextInterval = computeAdaptivePollIntervalMs(idleMs);
          setRawStatus({
            phase: nextInterval >= SYNC_COOL_POLL_MS ? "idle" : "synced",
            pollIntervalMs: nextInterval,
            lastSyncedAt: lastSyncedAtRef.current || data.updatedAt || null,
          });
          scheduleNextTick(nextInterval);
        })
        .catch(() => {
          setRawStatus((prev) => ({
            ...prev,
            phase: "error",
            pollIntervalMs: Math.max(SYNC_WARM_POLL_MS, prev.pollIntervalMs),
          }));
          scheduleNextTick(SYNC_WARM_POLL_MS);
        })
        .finally(() => {
          inFlightRef.current = false;
        });
    },
    [draftId, isDirtyRef, lastSyncedAtRef, clearPulse, scheduleNextTick],
  );

  useEffect(() => {
    performPullRef.current = performPull;
  }, [performPull]);

  useEffect(() => {
    if (!draftId) {
      clearScheduled();
      clearPulse();
      return undefined;
    }

    lastActivityAtRef.current = Date.now();
    scheduleNextTick(SYNC_ACTIVE_POLL_MS);

    const handleWake = () => {
      if (document.visibilityState !== "visible") return;
      lastActivityAtRef.current = Date.now();
      if (Date.now() - lastPullAtRef.current >= 1200 && !isDirtyRef.current) {
        performPullRef.current({ forceActive: true });
      } else {
        scheduleNextTick(SYNC_ACTIVE_POLL_MS);
      }
    };

    document.addEventListener("visibilitychange", handleWake);
    window.addEventListener("focus", handleWake);
    return () => {
      clearScheduled();
      clearPulse();
      document.removeEventListener("visibilitychange", handleWake);
      window.removeEventListener("focus", handleWake);
    };
  }, [draftId, isDirtyRef, clearScheduled, clearPulse, scheduleNextTick]);

  const notifyPushStart = useCallback(() => {
    lastActivityAtRef.current = Date.now();
    clearPulse();
    setRawStatus((prev) => ({
      ...prev,
      phase: "syncing",
      pollIntervalMs: SYNC_ACTIVE_POLL_MS,
    }));
  }, [clearPulse]);

  const notifyPushSuccess = useCallback(
    (updatedAt: number) => {
      lastActivityAtRef.current = Date.now();
      clearPulse();
      setRawStatus({
        phase: "synced",
        pollIntervalMs: SYNC_ACTIVE_POLL_MS,
        lastSyncedAt: updatedAt,
      });
      scheduleNextTick(SYNC_ACTIVE_POLL_MS);
    },
    [clearPulse, scheduleNextTick],
  );

  const notifyPushError = useCallback(() => {
    clearPulse();
    setRawStatus((prev) => ({
      ...prev,
      phase: "error",
    }));
  }, [clearPulse]);

  const syncNow = useCallback(() => {
    if (!draftId) return;
    lastActivityAtRef.current = Date.now();
    clearScheduled();
    if (isDirtyRef.current && onRetryPushRef.current) {
      clearPulse();
      setRawStatus((prev) => ({
        ...prev,
        phase: "syncing",
        pollIntervalMs: SYNC_ACTIVE_POLL_MS,
      }));
      void onRetryPushRef.current()
        .then((updatedAt) => {
          if (updatedAt) {
            notifyPushSuccess(updatedAt);
          } else {
            notifyPushError();
          }
        })
        .catch(() => {
          notifyPushError();
        });
      return;
    }
    performPullRef.current({ manual: true, forceActive: true });
  }, [draftId, isDirtyRef, clearScheduled, clearPulse, notifyPushSuccess, notifyPushError]);

  const syncStatus = useMemo<DraftSyncStatus>(() => {
    if (!draftId) return OFF_SYNC_STATUS;
    return {
      state: rawStatus.phase,
      pollIntervalMs: rawStatus.pollIntervalMs,
      lastSyncedAt: rawStatus.lastSyncedAt,
    };
  }, [draftId, rawStatus]);

  return {
    syncStatus,
    notifyPushStart,
    notifyPushSuccess,
    notifyPushError,
    syncNow,
  };
}
