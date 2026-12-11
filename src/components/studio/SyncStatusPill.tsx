"use client";

import { RefreshCw } from "lucide-react";
import { formatPollRateLabel, type DraftSyncStatus } from "@/lib/draftSync";

interface SyncStatusPillProps {
  status: DraftSyncStatus;
  onClick?: () => void;
  compactOnMobile?: boolean;
}

export function getSyncStatusSummary(status: DraftSyncStatus): string {
  const rate = formatPollRateLabel(status.pollIntervalMs);
  switch (status.state) {
    case "syncing":
      return "Syncing changes…";
    case "synced":
      return rate
        ? `Live sync active (${rate}) — strokes appear automatically.`
        : "Live sync active — strokes appear automatically.";
    case "idle":
      return rate
        ? `Standby (${rate}) — speeds up to 1.5s automatically when you draw.`
        : "Standby — speeds up automatically when you draw.";
    case "error":
      return "Connection hiccup — retrying automatically.";
    default:
      return "Preparing live sync session…";
  }
}

export function SyncStatusPill({
  status,
  onClick,
  compactOnMobile = false,
}: SyncStatusPillProps) {
  if (status.state === "off") return null;

  const rate = formatPollRateLabel(status.pollIntervalMs);

  let label = "Synced";
  let toneClass =
    "border-emerald-500/30 bg-emerald-500/12 text-emerald-800 hover:bg-emerald-500/20 dark:border-emerald-400/25 dark:bg-emerald-500/15 dark:text-emerald-200";
  let title = `${getSyncStatusSummary(status)} Click for pairing & sync controls.`;

  if (status.state === "syncing") {
    label = "Syncing…";
    toneClass =
      "border-sky-500/35 bg-sky-500/12 text-sky-800 hover:bg-sky-500/20 dark:border-sky-400/30 dark:bg-sky-500/18 dark:text-sky-200";
    title = "Syncing changes across paired devices…";
  } else if (status.state === "idle") {
    label = "Standby";
    toneClass =
      "border-emerald-500/20 bg-white/78 text-neutral-700 hover:bg-white dark:border-white/15 dark:bg-neutral-900/78 dark:text-neutral-200";
    title = `${getSyncStatusSummary(status)} Click to sync now or manage pairing.`;
  } else if (status.state === "error") {
    label = "Retrying…";
    toneClass =
      "border-amber-500/40 bg-amber-500/15 text-amber-900 hover:bg-amber-500/25 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200";
    title = "Sync connection interrupted — retrying automatically. Click to retry now.";
  }

  return (
    <button
      type="button"
      data-sync-status={status.state}
      data-sync-pill="true"
      onClick={onClick}
      aria-live="polite"
      title={title}
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold shadow-sm backdrop-blur-xl transition ${toneClass}`}
    >
      {status.state === "syncing" ? (
        <RefreshCw className="h-3 w-3 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          {status.state === "synced" && (
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${
              status.state === "error"
                ? "bg-amber-500"
                : status.state === "idle"
                  ? "bg-emerald-500/70"
                  : "bg-emerald-500"
            }`}
          />
        </span>
      )}
      <span
        className={
          compactOnMobile && (status.state === "synced" || status.state === "idle")
            ? "hidden sm:inline"
            : ""
        }
      >
        {label}
      </span>
      {rate && (status.state === "synced" || status.state === "idle") && (
        <span className="hidden text-[10px] font-medium opacity-70 md:inline">
          · {rate}
        </span>
      )}
    </button>
  );
}
