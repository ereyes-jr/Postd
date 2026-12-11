"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import {
  BookOpen,
  ChevronDown,
  Cookie,
  Download,
  Hand,
  ImagePlus,
  LayoutGrid,
  Lightbulb,
  Mail,
  MoreHorizontal,
  PenTool,
  Play,
  QrCode,
  RectangleVertical,
  RefreshCw,
  RotateCcw,
  Rows3,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  CARD_FONT_OPTIONS,
  CARD_TEXT_PRESETS,
  CUSTOM_HANDWRITING_FONT_FAMILY,
  type CardPayload,
  type CardTextSizeScale,
  type GiftCardInsert,
} from "@/lib/cardState";
import type { SaveConsentState } from "@/lib/workspaceStorage";
import { OFF_SYNC_STATUS, type DraftSyncStatus } from "@/lib/draftSync";
import { COVER_IMAGE_GUIDELINES, inspectCoverImageFile } from "@/lib/imageUpload";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { useViewportProfile } from "@/lib/useViewportProfile";
import type { CardTheme } from "@/themes/types";
import type { GuideStyle } from "./PencilCanvas";
import { getSyncStatusSummary, SyncStatusPill } from "./SyncStatusPill";

const GUIDE_LABELS: Record<GuideStyle, string> = {
  lined: "Ruled",
  calligraphy: "Script",
  dots: "Dots",
  off: "No Lines",
};

export type ComposeViewOption = "envelope" | "cover" | "spread" | "extras";

interface StudioTopBarProps {
  homeHref?: string;
  viewerHref: string;
  viewMode: ComposeViewOption;
  onChangeViewMode: (view: ComposeViewOption) => void;
  insideZoom?: "spread" | "left" | "right";
  onChangeInsideZoom?: (mode: "spread" | "left" | "right") => void;
  themes: CardTheme[];
  selectedThemeId: string;
  onSelectTheme: (themeId: string) => void;
  palmRejection: boolean;
  onTogglePalmRejection: () => void;
  guideStyle: GuideStyle;
  onCycleGuideStyle: () => void;
  isSynced?: boolean;
  syncStatus?: DraftSyncStatus;
  onSyncNow?: () => void;
  onStopSync?: () => void;
  elevateForTip?: boolean;
  guidedTipsEnabled?: boolean;
  onToggleGuidedTips?: () => void;
  saveConsent?: SaveConsentState;
  onEnableSaveConsent?: () => void;
  onResetDraft?: () => void;
  onExportBackup?: () => void;
  onOpenCover: () => void;
  onOpenQr: () => void;
  onMenuOpenChange?: (open: boolean) => void;
}

export function StudioTopBar({
  homeHref = "/",
  viewerHref,
  viewMode,
  onChangeViewMode,
  insideZoom = "spread",
  onChangeInsideZoom,
  themes,
  selectedThemeId,
  onSelectTheme,
  palmRejection,
  onTogglePalmRejection,
  guideStyle,
  onCycleGuideStyle,
  isSynced = false,
  syncStatus,
  onSyncNow,
  onStopSync,
  elevateForTip = false,
  guidedTipsEnabled = true,
  onToggleGuidedTips,
  saveConsent = "accepted",
  onEnableSaveConsent,
  onResetDraft,
  onExportBackup,
  onOpenCover,
  onOpenQr,
  onMenuOpenChange,
}: StudioTopBarProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [stepsMenuOpen, setStepsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const stepsMenuRef = useRef<HTMLDivElement>(null);
  const vp = useViewportProfile();
  const publicThemes = themes.filter((t) => !t.isPrivate);
  const privateThemes = themes.filter((t) => t.isPrivate);
  const resolvedSyncStatus: DraftSyncStatus =
    syncStatus ??
    (isSynced ? { state: "synced", pollIntervalMs: 1500, lastSyncedAt: null } : OFF_SYNC_STATUS);
  const liveSynced = resolvedSyncStatus.state !== "off";

  useEscapeKey(toolsOpen, () => setToolsOpen(false));
  useEscapeKey(stepsMenuOpen, () => setStepsMenuOpen(false));

  useEffect(() => {
    onMenuOpenChange?.(toolsOpen || stepsMenuOpen);
  }, [toolsOpen, stepsMenuOpen, onMenuOpenChange]);

  useEffect(() => {
    if (!toolsOpen && !stepsMenuOpen) return;
    const onPointerDown = (ev: PointerEvent) => {
      const target = ev.target as Node;
      if (toolsOpen && toolsMenuRef.current && !toolsMenuRef.current.contains(target)) {
        setToolsOpen(false);
      }
      if (stepsMenuOpen && stepsMenuRef.current && !stepsMenuRef.current.contains(target)) {
        setStepsMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [toolsOpen, stepsMenuOpen]);

  const composeSteps = [
    { id: "envelope", step: 1, label: "Envelope", icon: Mail },
    { id: "cover", step: 2, label: "Cover", icon: RectangleVertical },
    { id: "spread", step: 3, label: "Inside", icon: BookOpen },
    { id: "extras", step: 4, label: "Extras", icon: Sparkles },
  ] as const;
  const activeStep = composeSteps.find((s) => s.id === viewMode) ?? composeSteps[0];
  const ActiveStepIcon = activeStep.icon;

  return (
    <header
      className={`${
        elevateForTip || stepsMenuOpen || toolsOpen ? "z-50" : "z-40"
      } flex w-full max-w-[920px] shrink-0 select-none items-center justify-between gap-1.5 px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] sm:justify-center sm:gap-2 sm:px-3 sm:pt-2.5`}
    >
      {/* 1. Gallery Home (compact circular icon on mobile, pill on sm+) */}
      <Link
        href={homeHref}
        data-my-cards-link="true"
        aria-label="My Cards"
        title="My Cards"
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/25 bg-white/78 text-xs font-semibold text-neutral-800 shadow-sm backdrop-blur-xl transition hover:bg-white sm:h-auto sm:w-auto sm:px-3 sm:py-1.5 dark:border-white/15 dark:bg-neutral-900/78 dark:text-neutral-100"
      >
        <LayoutGrid className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">My Cards</span>
      </Link>

      {/* 2a. Compact Single-Pill Step Switcher (< sm) */}
      <div ref={stepsMenuRef} className="relative flex justify-center sm:hidden">
        <button
          type="button"
          data-mobile-step-trigger="true"
          aria-expanded={stepsMenuOpen}
          aria-haspopup="menu"
          onClick={() => setStepsMenuOpen((o) => !o)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/25 bg-white/84 px-2.5 text-[11.5px] font-semibold text-neutral-800 shadow-sm backdrop-blur-xl transition hover:bg-white dark:border-white/15 dark:bg-neutral-900/84 dark:text-neutral-100"
        >
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-neutral-900 text-[9.5px] font-bold text-white dark:bg-white dark:text-neutral-900">
            {activeStep.step}
          </span>
          <ActiveStepIcon className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          <span>{activeStep.label}</span>
          <span className="text-[10px] font-normal text-neutral-500 dark:text-neutral-400">
            {activeStep.step}/4
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 opacity-70 transition-transform ${
              stepsMenuOpen ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>

        {stepsMenuOpen && (
          <div
            data-mobile-step-menu="true"
            role="menu"
            aria-label="Card creation steps"
            className="absolute left-1/2 top-full z-50 mt-1.5 w-48 max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-2xl border border-black/10 bg-white/95 p-1.5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
          >
            {composeSteps.map((item) => {
              const Icon = item.icon;
              const active = viewMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  data-compose-view={item.id}
                  onClick={() => {
                    onChangeViewMode(item.id);
                    setStepsMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                      : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
                  }`}
                >
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white dark:bg-neutral-900/18 dark:text-neutral-900"
                        : "bg-black/8 text-neutral-700 dark:bg-white/14 dark:text-neutral-200"
                    }`}
                  >
                    {item.step}
                  </span>
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            {viewMode === "spread" && onChangeInsideZoom && (
              <>
                <div className="my-1.5 border-t border-black/8 dark:border-white/10" />
                <div className="px-1.5 pb-1">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Page View
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/6 p-0.5 dark:bg-white/10">
                    {(
                      [
                        { id: "spread", label: "Spread" },
                        { id: "left", label: "Left" },
                        { id: "right", label: "Right" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-mobile-page-view={opt.id}
                        aria-pressed={insideZoom === opt.id}
                        onClick={() => {
                          onChangeInsideZoom(opt.id);
                          setStepsMenuOpen(false);
                        }}
                        className={`rounded-lg py-1 text-[10.5px] font-semibold transition ${
                          insideZoom === opt.id
                            ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                            : "text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* 2b. Full Guided Step Switcher (sm+) */}
      <nav
        aria-label="Card creation steps"
        data-compose-views="true"
        className="hidden max-w-full flex-wrap items-center justify-center gap-0.5 rounded-full border border-white/25 bg-white/78 p-1 shadow-sm backdrop-blur-xl sm:inline-flex dark:border-white/15 dark:bg-neutral-900/78"
      >
        {composeSteps.map((item) => {
          const Icon = item.icon;
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-compose-view={item.id}
              aria-current={active ? "step" : undefined}
              onClick={() => onChangeViewMode(item.id)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                active
                  ? "bg-neutral-900 text-white shadow-xs dark:bg-white dark:text-neutral-900"
                  : "text-neutral-700 hover:bg-black/6 dark:text-neutral-200 dark:hover:bg-white/10"
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold leading-none ${
                  active
                    ? "bg-white/20 text-white dark:bg-neutral-900/18 dark:text-neutral-900"
                    : "bg-black/8 text-neutral-700 dark:bg-white/14 dark:text-neutral-200"
                }`}
              >
                {item.step}
              </span>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 3 & 4. Sync Pill + Secondary Studio Tools Menu + Interactive 3D Preview */}
      <div className="flex shrink-0 items-center gap-1.5 sm:contents">
        <SyncStatusPill
          status={resolvedSyncStatus}
          onClick={onOpenQr}
          compactOnMobile
        />
        <div ref={toolsMenuRef} className="relative">
          <button
            type="button"
            data-studio-tools-btn="true"
            aria-label="More studio tools"
            aria-expanded={toolsOpen}
            onClick={() => setToolsOpen((o) => !o)}
            className={`relative flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur-xl transition ${
              toolsOpen
                ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                : "border-white/25 bg-white/78 text-neutral-700 hover:bg-white dark:border-white/15 dark:bg-neutral-900/78 dark:text-neutral-200"
            }`}
          >
            <MoreHorizontal className="h-4 w-4" />
            {!syncStatus && isSynced && (
              <span
                aria-label="Live sync active"
                className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-emerald-500"
              />
            )}
          </button>

          {toolsOpen && (
            <div className="absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-24px)] rounded-2xl border border-black/10 bg-white/95 p-2 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95">
            <div className="px-2 py-1.5">
              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Card Theme
              </label>
              <select
                aria-label="Select card theme"
                value={selectedThemeId}
                onChange={(e) => {
                  onSelectTheme(e.target.value);
                  setToolsOpen(false);
                }}
                className="w-full rounded-xl border border-black/10 bg-white px-2.5 py-1.5 text-[16px] font-medium text-neutral-800 focus:outline-none sm:text-xs dark:border-white/15 dark:bg-neutral-800 dark:text-neutral-100"
              >
                <optgroup label="Public Themes">
                  {publicThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
                {privateThemes.length > 0 && (
                  <optgroup label="Private Collection">
                    {privateThemes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="my-1 border-t border-black/8 dark:border-white/10" />

            {viewMode === "spread" && onChangeInsideZoom && (
              <>
                <div className="px-2 py-1.5">
                  <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Page View
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-black/6 p-0.5 dark:bg-white/10">
                    {(
                      [
                        { id: "spread", label: "Spread" },
                        { id: "left", label: "Left" },
                        { id: "right", label: "Right" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-top-page-view={opt.id}
                        aria-pressed={insideZoom === opt.id}
                        onClick={() => {
                          onChangeInsideZoom(opt.id);
                          setToolsOpen(false);
                        }}
                        className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                          insideZoom === opt.id
                            ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                            : "text-neutral-600 dark:text-neutral-300"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="my-1 border-t border-black/8 dark:border-white/10" />
              </>
            )}

            {viewMode === "cover" && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenCover();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                <span className="inline-flex items-center gap-2">
                  <ImagePlus className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Cover Photo</span>
                </span>
              </button>
            )}

            {viewMode === "spread" && (
              <>
                <button
                  type="button"
                  data-cycle-guides="true"
                  onClick={onCycleGuideStyle}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    <Rows3 className="h-3.5 w-3.5 text-neutral-500" />
                    <span>Writing Guides</span>
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    {GUIDE_LABELS[guideStyle]}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onTogglePalmRejection}
                  className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
                >
                  <span className="inline-flex items-center gap-2">
                    {palmRejection ? (
                      <PenTool className="h-3.5 w-3.5 text-amber-500" />
                    ) : (
                      <Hand className="h-3.5 w-3.5 text-neutral-500" />
                    )}
                    <span>Input Mode</span>
                  </span>
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    {palmRejection ? "Pencil Only" : "Touch + Pen"}
                  </span>
                </button>
              </>
            )}

            {(!vp.isCompactWidth || !vp.isTouch || liveSynced) && (
              <button
                type="button"
                data-open-qr="true"
                onClick={() => {
                  setToolsOpen(false);
                  onOpenQr();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                <span className="inline-flex items-center gap-2">
                  <QrCode className="h-3.5 w-3.5 text-neutral-500" />
                  <span>
                    {vp.isCompactWidth && vp.isTouch && liveSynced
                      ? "Paired to Desktop"
                      : "Pair iPhone / iPad"}
                  </span>
                </span>
                {liveSynced && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      resolvedSyncStatus.state === "error"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : resolvedSyncStatus.state === "syncing"
                          ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {resolvedSyncStatus.state === "syncing"
                      ? "Syncing…"
                      : resolvedSyncStatus.state === "idle"
                        ? "Standby"
                        : resolvedSyncStatus.state === "error"
                          ? "Retrying"
                          : "Synced"}
                  </span>
                )}
              </button>
            )}

            {liveSynced && (onSyncNow || onStopSync) && (
              <div className="flex items-center gap-1 px-1 pb-1">
                {onSyncNow && (
                  <button
                    type="button"
                    data-sync-now-menu="true"
                    onClick={() => {
                      setToolsOpen(false);
                      onSyncNow();
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black/[0.04] px-2 py-1 text-[11px] font-medium text-neutral-700 hover:bg-black/[0.08] dark:bg-white/[0.06] dark:text-neutral-200 dark:hover:bg-white/[0.12]"
                  >
                    <RefreshCw className="h-3 w-3" />
                    <span>Sync Now</span>
                  </button>
                )}
                {onStopSync && (
                  <button
                    type="button"
                    data-stop-sync-menu="true"
                    onClick={() => {
                      setToolsOpen(false);
                      onStopSync();
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-500/18 dark:text-rose-300"
                  >
                    <X className="h-3 w-3" />
                    <span>Stop Sync</span>
                  </button>
                )}
              </div>
            )}

            {onToggleGuidedTips && (
              <button
                type="button"
                data-toggle-guided-tips="true"
                aria-pressed={Boolean(guidedTipsEnabled)}
                onClick={onToggleGuidedTips}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                <span className="inline-flex items-center gap-2">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  <span>Guided Tips</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    guidedTipsEnabled
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-black/6 text-neutral-500 dark:bg-white/10 dark:text-neutral-400"
                  }`}
                >
                  {guidedTipsEnabled ? "On" : "Off"}
                </span>
              </button>
            )}

            {onExportBackup && (
              <button
                type="button"
                data-export-card-backup="true"
                onClick={() => {
                  setToolsOpen(false);
                  onExportBackup();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-800 hover:bg-black/6 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Export Backup (.json)</span>
                </span>
              </button>
            )}

            {saveConsent !== "accepted" && onEnableSaveConsent && (
              <button
                type="button"
                onClick={() => {
                  setToolsOpen(false);
                  onEnableSaveConsent();
                }}
                className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300"
              >
                <span className="inline-flex items-center gap-2">
                  <Cookie className="h-3.5 w-3.5" />
                  <span>Enable Local Save</span>
                </span>
              </button>
            )}

            {onResetDraft && (
              <>
                <div className="my-1 border-t border-black/8 dark:border-white/10" />
                <button
                  type="button"
                  data-new-card="true"
                  onClick={() => {
                    setToolsOpen(false);
                    onResetDraft();
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Start Fresh Blank Card</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

        {/* 4. Interactive 3D Preview */}
        <Link
          href={viewerHref}
          data-view-card-link="true"
          className="inline-flex h-8 items-center gap-1 rounded-full bg-neutral-900 px-2.5 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-neutral-800 sm:h-auto sm:gap-1.5 sm:px-3.5 sm:py-1.5 sm:text-xs dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>Preview</span>
        </Link>
      </div>
    </header>
  );
}

interface StudioBottomTextDockProps {
  payload: CardPayload;
  activeTheme: CardTheme;
  customFontName?: string;
  onOpenFontMaker?: () => void;
  onUpdate: (patch: Partial<CardPayload>) => void;
  onDone: () => void;
}

export function StudioBottomTextDock({
  payload,
  activeTheme,
  customFontName,
  onOpenFontMaker,
  onUpdate,
  onDone,
}: StudioBottomTextDockProps) {
  const activeFontId = payload.fontFamily ?? "sf-serif";
  const activeSize: CardTextSizeScale = payload.textSizeScale ?? "md";
  const activeLeftAlign = payload.leftNoteAlign ?? "left";
  const effectiveCustomName = customFontName || payload.customFont?.name;

  return (
    <div
      data-text-dock="true"
      className="relative z-30 flex w-full shrink-0 justify-center px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 sm:pb-3"
    >
      <div className="pointer-events-auto flex max-h-[30dvh] max-w-[96vw] flex-col gap-2 overflow-y-auto overscroll-contain rounded-3xl border border-white/25 bg-white/85 px-3 py-2 shadow-[0_16px_44px_rgba(0,0,0,0.34)] backdrop-blur-2xl sm:max-h-[38dvh] sm:px-4 sm:py-2.5 dark:border-white/15 dark:bg-neutral-900/85">
        {/* Top Dock Row: Font Label + Always-Visible Done */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Font &amp; Style
          </span>
          <button
            type="button"
            data-text-dock-done="true"
            onClick={onDone}
            className="shrink-0 rounded-full bg-neutral-900 px-3.5 py-1 text-[11px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
          >
            Done
          </button>
        </div>

        {/* Font Picker Strip + Custom Handwriting Font Maker */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {effectiveCustomName && (
            <button
              type="button"
              data-font-choice="custom-handwriting"
              aria-pressed={activeFontId === "custom-handwriting"}
              onClick={() => onUpdate({ fontFamily: "custom-handwriting" })}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                activeFontId === "custom-handwriting"
                  ? "bg-[#FA2D48] text-white shadow-sm"
                  : "border border-[#FA2D48]/35 bg-[#FA2D48]/10 text-[#b91c1c] hover:bg-[#FA2D48]/18 dark:text-rose-200"
              }`}
              style={{
                fontFamily: `"${CUSTOM_HANDWRITING_FONT_FAMILY}", var(--font-caveat), cursive`,
              }}
            >
              {effectiveCustomName}
            </button>
          )}
          {CARD_FONT_OPTIONS.map((f) => {
            const selected = activeFontId === f.id;
            return (
              <button
                key={f.id}
                type="button"
                data-font-choice={f.id}
                aria-pressed={selected}
                onClick={() => onUpdate({ fontFamily: f.id })}
                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-medium transition ${
                  selected
                    ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                    : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/15"
                }`}
                style={{ fontFamily: f.family }}
              >
                {f.label}
              </button>
            );
          })}
          {onOpenFontMaker && (
            <button
              type="button"
              data-open-font-maker="true"
              onClick={onOpenFontMaker}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-500/22 dark:border-amber-400/35 dark:text-amber-200"
            >
              <PenTool className="h-3 w-3" />
              <span>{effectiveCustomName ? "Edit My Font" : "Make My Font"}</span>
            </button>
          )}
        </div>

        {/* Size + Left Align + Presets + Optional Variant */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 border-t border-black/8 pt-2 dark:border-white/10">
          {/* Consistent Size Scale */}
            <div
              role="group"
              aria-label="Text size"
              className="inline-flex items-center rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
            >
              {(
                [
                  { id: "sm", label: "S" },
                  { id: "md", label: "M" },
                  { id: "lg", label: "L" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  data-text-size={s.id}
                  aria-pressed={activeSize === s.id}
                  onClick={() => onUpdate({ textSizeScale: s.id })}
                  className={`rounded-full px-2 py-0.5 transition ${
                    activeSize === s.id
                      ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                      : "text-neutral-600 dark:text-neutral-300"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Left Page Alignment */}
            <div
              role="group"
              aria-label="Left note alignment"
              className="inline-flex items-center rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
            >
              {(["left", "center"] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  data-left-align={al}
                  aria-pressed={activeLeftAlign === al}
                  onClick={() => onUpdate({ leftNoteAlign: al })}
                  className={`rounded-full px-2 py-0.5 capitalize transition ${
                    activeLeftAlign === al
                      ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                      : "text-neutral-600 dark:text-neutral-300"
                  }`}
                >
                  {al}
                </button>
              ))}
            </div>

            <span className="h-3.5 w-px bg-black/10 dark:bg-white/15" />

            {CARD_TEXT_PRESETS.map((preset) => {
              const isMatch = payload.greetingHeadline === preset.headline;
              return (
                <button
                  key={preset.id}
                  type="button"
                  data-text-preset={preset.id}
                  onClick={() =>
                    onUpdate({
                      greetingHeadline: preset.headline,
                      greetingBody: preset.body,
                      signature: preset.signature,
                      fontFamily: preset.fontFamily,
                    })
                  }
                  className={`whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    isMatch
                      ? "border-[#b91c1c] bg-[#b91c1c]/12 text-[#b91c1c] dark:border-[#f87171] dark:text-[#fca5a5]"
                      : "border-black/10 bg-black/4 text-neutral-700 hover:bg-black/8 dark:border-white/12 dark:bg-white/8 dark:text-neutral-200"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            {activeTheme.variants && activeTheme.variants.length > 0 && (
              <select
                aria-label="Scene variant"
                value={payload.variantId ?? activeTheme.variants[0].id}
                onChange={(e) => onUpdate({ variantId: e.target.value })}
                className="ml-1 rounded-full border border-black/12 bg-white/90 px-2.5 py-1 text-[16px] font-medium text-neutral-800 focus:outline-none sm:text-[11px] dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              >
                {activeTheme.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            )}
        </div>
      </div>
    </div>
  );
}

interface CardDetailsModalProps {
  open: boolean;
  onClose: () => void;
  themes: CardTheme[];
  payload: CardPayload;
  onSelectTheme: (themeId: string) => void;
  onUpdate: (patch: Partial<CardPayload>) => void;
}

export function CardDetailsModal({
  open,
  onClose,
  themes,
  payload,
  onSelectTheme,
  onUpdate,
}: CardDetailsModalProps) {
  useEscapeKey(open, onClose);

  if (!open) return null;

  const activeTheme = themes.find((t) => t.id === payload.themeId) ?? themes[0];
  const artistThemes = themes.filter((t) => !t.isPrivate && Boolean(t.artist));
  const publicThemes = themes.filter((t) => !t.isPrivate && !t.artist);
  const privateThemes = themes.filter((t) => t.isPrivate);

  const activeFontId = payload.fontFamily ?? "sf-serif";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Card Text &amp; Fonts
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Choose a preset, font, or customize your message.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close card text modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 text-sm">
          {/* Quick Message Presets */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Message Presets
            </span>
            <div className="flex flex-wrap gap-1.5">
              {CARD_TEXT_PRESETS.map((preset) => {
                const isMatch = payload.greetingHeadline === preset.headline;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-text-preset={preset.id}
                    onClick={() =>
                      onUpdate({
                        greetingHeadline: preset.headline,
                        greetingBody: preset.body,
                        signature: preset.signature,
                        fontFamily: preset.fontFamily,
                      })
                    }
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      isMatch
                        ? "border-neutral-900 bg-neutral-900 text-white dark:border-white dark:bg-white dark:text-neutral-900"
                        : "border-black/10 bg-black/5 text-neutral-700 hover:bg-black/10 dark:border-white/15 dark:bg-white/10 dark:text-neutral-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Picker */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Font
            </span>
            <div className="grid grid-cols-4 gap-2">
              {CARD_FONT_OPTIONS.map((f) => {
                const selected = activeFontId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    data-font-choice={f.id}
                    aria-pressed={selected}
                    onClick={() => onUpdate({ fontFamily: f.id })}
                    className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center transition ${
                      selected
                        ? "border-[#b91c1c] bg-[#b91c1c]/10 text-[#b91c1c] dark:border-[#f87171] dark:text-[#fca5a5]"
                        : "border-black/10 bg-white/80 text-neutral-800 hover:bg-black/5 dark:border-white/12 dark:bg-white/5 dark:text-neutral-200"
                    }`}
                  >
                    <span className="text-base leading-none" style={{ fontFamily: f.family }}>
                      {f.sample}
                    </span>
                    <span className="whitespace-nowrap text-[10.5px] font-medium">{f.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Card Theme
            </label>
            <select
              value={payload.themeId}
              onChange={(e) => onSelectTheme(e.target.value)}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-amber-500 focus:outline-none dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            >
              <optgroup label="Public Themes">
                {publicThemes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </optgroup>
              {artistThemes.length > 0 && (
                <optgroup label="Featured Artists">
                  {artistThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.artist!.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {privateThemes.length > 0 && (
                <optgroup label="Private Collection">
                  {privateThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            {activeTheme?.description && (
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {activeTheme.description}
              </p>
            )}
            {activeTheme?.artist && (
              <p className="mt-1 text-[11px] font-medium text-neutral-600 dark:text-neutral-300">
                Artwork by{" "}
                {/^https:\/\//i.test(activeTheme.artist.url ?? "") ? (
                  <a
                    href={activeTheme.artist.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-amber-500/60 underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
                  >
                    {activeTheme.artist.name}
                  </a>
                ) : (
                  <span>{activeTheme.artist.name}</span>
                )}
                {activeTheme.artist.handle ? ` (${activeTheme.artist.handle})` : ""}
              </p>
            )}
          </div>

          {activeTheme?.variants && activeTheme.variants.length > 0 && (
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Scene Variant
              </label>
              <select
                value={payload.variantId ?? activeTheme.variants[0].id}
                onChange={(e) => onUpdate({ variantId: e.target.value })}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              >
                {activeTheme.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeTheme?.interactiveProps?.hasDigitalGiftSlot && (
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Digital Gift Link or Code (Inside Pocket)
              </label>
              <input
                type="text"
                value={payload.giftSlotText ?? ""}
                onChange={(e) => onUpdate({ giftSlotText: e.target.value })}
                placeholder="https://... or GIFT-CODE-2026"
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Recipient Name
            </label>
            <input
              type="text"
              value={payload.recipient}
              onChange={(e) => onUpdate({ recipient: e.target.value })}
              placeholder="Recipient name"
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Headline
            </label>
            <input
              type="text"
              value={payload.greetingHeadline}
              onChange={(e) => onUpdate({ greetingHeadline: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Message
            </label>
            <textarea
              rows={3}
              value={payload.greetingBody}
              onChange={(e) => onUpdate({ greetingBody: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Signature
            </label>
            <textarea
              rows={2}
              value={payload.signature}
              onChange={(e) => onUpdate({ signature: e.target.value })}
              className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-white"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-neutral-900"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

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

interface CoverArtworkModalProps {
  open: boolean;
  onClose: () => void;
  theme: CardTheme;
  customCoverDataUrl?: string | null;
  bulbCount?: number;
  hasCustomBulbs?: boolean;
  onUploadCover: (file: File) => void;
  onClearCover: () => void;
  onOpenCalibrator?: () => void;
}

export function CoverArtworkModal({
  open,
  onClose,
  theme,
  customCoverDataUrl,
  onUploadCover,
  onClearCover,
}: CoverArtworkModalProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [pastedNotice, setPastedNotice] = useState(false);
  const [dimensionWarning, setDimensionWarning] = useState<string | null>(null);

  const handleSelectedCoverFile = useCallback(
    (file: File) => {
      onUploadCover(file);
      void inspectCoverImageFile(file)
        .then((info) => setDimensionWarning(info.warning))
        .catch(() => setDimensionWarning(null));
    },
    [onUploadCover],
  );

  useEffect(() => {
    if (!open) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleSelectedCoverFile(file);
            setPastedNotice(true);
            window.setTimeout(() => setPastedNotice(false), 2600);
          }
          break;
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [open, handleSelectedCoverFile]);

  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = Array.from(e.dataTransfer.files).find((f) =>
      f.type.startsWith("image/"),
    );
    if (file) {
      handleSelectedCoverFile(file);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Cover
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Upload a custom cover image for this card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {pastedNotice && (
          <div className="mb-3 rounded-xl bg-emerald-500/12 px-3 py-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
            Cover image applied
          </div>
        )}

        {customCoverDataUrl ? (
          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-black/10 bg-neutral-100/70 p-2.5 dark:border-white/10 dark:bg-neutral-800/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={customCoverDataUrl}
              alt="Custom cover preview"
              className="h-24 w-17 rounded-xl object-cover shadow-sm"
            />
            <div className="flex-1 text-xs">
              <div className="font-semibold text-neutral-900 dark:text-white">
                Custom Cover
              </div>
              <div className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                Active for {theme.name}
              </div>
              <button
                type="button"
                onClick={() => {
                  setDimensionWarning(null);
                  onClearCover();
                }}
                className="mt-2 inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : null}

        <div className="space-y-2.5">
          <label
            data-cover-dropzone="true"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border border-dashed px-4 py-4 text-center transition ${
              isDragging
                ? "border-[#b91c1c] bg-[#b91c1c]/12 text-[#b91c1c]"
                : "border-black/15 bg-black/[0.025] text-neutral-800 hover:bg-black/[0.05] dark:border-white/20 dark:bg-white/[0.04] dark:text-neutral-100"
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <ImagePlus className="h-4 w-4" />
              <span>
                {customCoverDataUrl ? "Replace Cover Image" : "Upload Cover Image"}
              </span>
            </div>
            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Click, drop file, or paste with Ctrl+V
            </span>
            <span
              data-cover-resolution-hint="true"
              className="mt-0.5 text-[10.5px] font-medium text-neutral-600 dark:text-neutral-300"
            >
              Recommended: {COVER_IMAGE_GUIDELINES.recommendedWidth} × {COVER_IMAGE_GUIDELINES.recommendedHeight} px ({COVER_IMAGE_GUIDELINES.aspectLabel}) · Min {COVER_IMAGE_GUIDELINES.minWidth} × {COVER_IMAGE_GUIDELINES.minHeight} px
            </span>
            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
              Larger photos auto-resize up to {COVER_IMAGE_GUIDELINES.maxWidth} × {COVER_IMAGE_GUIDELINES.maxHeight} px
            </span>
            <input
              type="file"
              accept="image/*"
              data-cover-upload-input="true"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectedCoverFile(file);
                e.target.value = "";
              }}
            />
          </label>
          {dimensionWarning && (
            <p
              role="status"
              data-cover-dimension-warning="true"
              className="rounded-xl bg-amber-500/12 px-3 py-2 text-[11.5px] font-medium text-amber-800 dark:text-amber-300"
            >
              {dimensionWarning}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

const GIFT_PRESETS: Array<{ label: string; brand: string; url: string; color: string }> = [
  { label: "Steam", brand: "Steam", url: "https://store.steampowered.com/account/redeemwalletcode", color: "#1D4ED8" },
  { label: "Nintendo", brand: "Nintendo eShop", url: "https://ec.nintendo.com/redeem", color: "#DC2626" },
  { label: "Apple", brand: "Apple Gift Card", url: "https://apps.apple.com/redeem", color: "#334155" },
  { label: "Coffee", brand: "Starbucks", url: "https://www.starbucks.com/card", color: "#15803D" },
  { label: "Spotify", brand: "Spotify", url: "https://www.spotify.com/redeem", color: "#166534" },
];

const GIFT_COLORS = ["#B91C1C", "#1D4ED8", "#15803D", "#7C3AED", "#334155"];

interface GiftCardModalProps {
  open: boolean;
  giftCard?: GiftCardInsert;
  onSave: (giftCard?: GiftCardInsert) => void;
  onClose: () => void;
}

export function GiftCardModal({ open, giftCard, onSave, onClose }: GiftCardModalProps) {
  const [brand, setBrand] = useState(giftCard?.brand ?? "");
  const [amount, setAmount] = useState(giftCard?.amount ?? "$25");
  const [code, setCode] = useState(giftCard?.code ?? "");
  const [note, setNote] = useState(giftCard?.note ?? "");
  const [redeemUrl, setRedeemUrl] = useState(giftCard?.redeemUrl ?? "");
  const [accentHex, setAccentHex] = useState(giftCard?.accentHex ?? "#B91C1C");

  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleSave = () => {
    if (!brand.trim() && !code.trim()) {
      onSave(undefined);
    } else {
      onSave({
        brand: brand.trim() || "Gift Card",
        amount: amount.trim(),
        code: code.trim(),
        note: note.trim() || undefined,
        redeemUrl: redeemUrl.trim() || undefined,
        accentHex,
      });
    }
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Gift Card Insert"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Gift Card
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Include a digital gift card inside your card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gift card modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Security Notice */}
        <div className="mb-3 flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-snug text-neutral-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-neutral-200">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>
            <strong>End-to-End Encrypted:</strong> Sharing a card with a gift card requires a passcode (6+ characters), and your code is encrypted in your browser before leaving your device.
          </span>
        </div>

        {/* Presets */}
        <div className="mb-3 flex flex-wrap gap-1.5">
              {GIFT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setBrand(preset.brand);
                setRedeemUrl(preset.url);
                setAccentHex(preset.color);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                brand === preset.brand
                  ? "border-amber-600 bg-amber-500/15 text-amber-900 dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200"
                  : "border-black/10 bg-black/[0.04] text-neutral-700 hover:border-black/20 hover:bg-black/[0.08] dark:border-white/15 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/16"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Store / Brand
              </span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Store or brand"
                aria-label="Gift card brand"
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Value
              </span>
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="$25"
                aria-label="Gift card amount"
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Redeem Code
            </span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label="Gift card redeem code"
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 font-mono text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Redeem Link (optional)
            </span>
            <input
              type="url"
              value={redeemUrl}
              onChange={(e) => setRedeemUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-xs dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              {GIFT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentHex(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-6 w-6 rounded-full transition-transform hover:scale-110 hover:opacity-95 ${
                    accentHex === hex
                      ? "scale-110 ring-2 ring-amber-500 ring-offset-2 ring-offset-white dark:ring-offset-neutral-900"
                      : ""
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {giftCard && (
                <button
                  type="button"
                  onClick={() => {
                    onSave(undefined);
                    onClose();
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                className="rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Save Insert
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
