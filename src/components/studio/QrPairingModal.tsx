"use client";

import { RefreshCw, X } from "lucide-react";
import { OFF_SYNC_STATUS, type DraftSyncStatus } from "@/lib/draftSync";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { getSyncStatusSummary } from "./SyncStatusPill";

interface QrPairingModalProps {
  open: boolean;
  onClose: () => void;
  lanIp: string;
  onChangeLanIp: (ip: string) => void;
  qrDataUrl: string;
  pairUrl: string;
  isSynced?: boolean;
  syncStatus?: DraftSyncStatus;
  onSyncNow?: () => void;
  onStopSync?: () => void;
  showLanOverride?: boolean;
}

export function QrPairingModal({
  open,
  onClose,
  lanIp,
  onChangeLanIp,
  qrDataUrl,
  pairUrl,
  isSynced = false,
  syncStatus,
  onSyncNow,
  onStopSync,
  showLanOverride = true,
}: QrPairingModalProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  const resolvedSyncStatus: DraftSyncStatus =
    syncStatus ??
    (isSynced ? { state: "synced", pollIntervalMs: 1500, lastSyncedAt: null } : OFF_SYNC_STATUS);
  const liveSynced = resolvedSyncStatus.state !== "off";

  return (
    <div
      data-qr-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl border border-white/25 bg-white/95 p-5 text-center shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
      >
        <div className="mb-3 flex items-center justify-between text-left">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Open on iPhone or iPad
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Scan with your iPhone or iPad Camera to draw with your finger or Apple Pencil.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-neutral-600 dark:text-neutral-300">
          {liveSynced ? getSyncStatusSummary(resolvedSyncStatus) : "Preparing live sync session…"}
        </p>

        <div className="mx-auto mb-3 flex h-48 w-48 items-center justify-center rounded-2xl bg-white p-2 shadow-inner">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR code to open /compose on iPhone or iPad" className="h-44 w-44" />
          ) : (
            <span className="text-xs text-neutral-400">Generating QR…</span>
          )}
        </div>

        {showLanOverride && (
          <div className="mb-3 text-left">
            <label className="mb-1 block text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
              Local Network IP
            </label>
            <input
              type="text"
              value={lanIp}
              onChange={(e) => onChangeLanIp(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-1.5 text-[16px] text-neutral-900 sm:text-xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>
        )}

        <p
          data-qr-pair-url="true"
          className="truncate rounded-xl bg-black/5 px-3 py-1.5 text-[11px] font-mono text-neutral-600 dark:bg-white/10 dark:text-neutral-300"
        >
          {pairUrl}
        </p>

        {liveSynced && (onSyncNow || onStopSync) && (
          <div className="mt-3 flex items-center justify-center gap-2">
            {onSyncNow && (
              <button
                type="button"
                data-qr-sync-now="true"
                onClick={onSyncNow}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-black/[0.04] px-3 py-1.5 text-xs font-medium text-neutral-800 transition hover:bg-black/[0.08] dark:border-white/15 dark:bg-white/[0.08] dark:text-neutral-100 dark:hover:bg-white/[0.14]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${resolvedSyncStatus.state === "syncing" ? "animate-spin" : ""}`}
                />
                <span>Sync Now</span>
              </button>
            )}
            {onStopSync && (
              <button
                type="button"
                data-qr-stop-sync="true"
                onClick={onStopSync}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-500/18 dark:text-rose-300"
              >
                <X className="h-3.5 w-3.5" />
                <span>Stop Sync</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
