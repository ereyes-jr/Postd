"use client";

import { useEffect, useRef, useState } from "react";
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
  Sparkles,
  X,
} from "lucide-react";
import { CARD_TEXT_PRESETS, type CardTextPreset } from "@/lib/cardState";
import type { SaveConsentState } from "@/lib/workspaceStorage";
import { OFF_SYNC_STATUS, type DraftSyncStatus } from "@/lib/draftSync";
import { useEscapeKey } from "@/lib/useEscapeKey";
import { useViewportProfile } from "@/lib/useViewportProfile";
import type { CardTheme } from "@/themes/types";
import type { GuideStyle } from "./PencilCanvas";
import { SyncStatusPill } from "./SyncStatusPill";

export { StudioBottomTextDock, StudioBottomCoverTextDock } from "./StudioTextDocks";
export { CardDetailsModal } from "./CardDetailsModal";
export { QrPairingModal } from "./QrPairingModal";
export { CoverArtworkModal } from "./CoverArtworkModal";
export { GiftCardModal } from "./GiftCardModal";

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
  onApplyTextPreset?: (preset: CardTextPreset) => void;
  currentHeadline?: string;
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
  onApplyTextPreset,
  currentHeadline,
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

                {onApplyTextPreset && (
                  <div
                    data-top-text-presets="true"
                    className="mt-1 border-t border-black/8 px-2 pt-2 pb-1 dark:border-white/10"
                  >
                    <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Sample Greetings
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {CARD_TEXT_PRESETS.map((preset) => {
                        const isMatch = currentHeadline === preset.headline;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-top-text-preset={preset.id}
                            onClick={() => {
                              onApplyTextPreset(preset);
                              setToolsOpen(false);
                            }}
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition ${
                              isMatch
                                ? "border-[#b91c1c] bg-[#b91c1c]/12 text-[#b91c1c] dark:border-[#f87171] dark:text-[#fca5a5]"
                                : "border-black/10 bg-black/[0.04] text-neutral-700 hover:bg-black/8 dark:border-white/12 dark:bg-white/8 dark:text-neutral-200"
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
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
