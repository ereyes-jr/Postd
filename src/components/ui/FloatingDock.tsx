"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  BookOpen,
  BookMarked,
  Download,
  FileText,
  Globe,
  Link2,
  Mail,
  MailOpen,
  PenTool,
  RotateCcw,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEscapeKey } from "@/lib/useEscapeKey";

interface FloatingDockProps {
  angle: number;
  onAngleChange: (angle: number) => void;
  onReplay: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onDownloadHtml: () => void;
  onDownloadPdf: () => void;
  onCopyShareLink?: () => void;
  isExportingPdf?: boolean;
  composeHref?: string;
  hideComposeLink?: boolean;
  inEnvelope?: boolean;
  envelopePhase?: "sealed" | "unsealed" | "turning";
  onOpenEnvelope?: () => void;
  onReturnToEnvelope?: () => void;
  zoomScale?: number;
  onToggleZoom?: () => void;
}

export function FloatingDock({
  angle,
  onAngleChange,
  onReplay,
  soundEnabled,
  onToggleSound,
  onDownloadHtml,
  onDownloadPdf,
  onCopyShareLink,
  isExportingPdf = false,
  composeHref = "/compose",
  hideComposeLink = false,
  inEnvelope = false,
  envelopePhase = "sealed",
  onOpenEnvelope,
  onReturnToEnvelope,
  zoomScale = 1,
  onToggleZoom,
}: FloatingDockProps) {
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  useEscapeKey(exportMenuOpen, () => setExportMenuOpen(false));
  const isMostlyOpen = angle >= 90;
  const progressPct = `${Math.round((angle / 180) * 100)}%`;
  const activePosture = angle < 35 ? "closed" : angle < 155 ? "book" : "flat";

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 sm:bottom-6 no-print">
      <div className="pointer-events-auto relative w-full max-w-[460px] rounded-[28px] border border-white/25 bg-white/78 px-4 py-2.5 shadow-[0_18px_48px_rgba(0,0,0,0.34)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/78">
        {/* Inline Duo Simulator Posture Presets + Continuous Fold Slider */}
        {!inEnvelope && (
          <div className="mb-1.5 flex items-center gap-2">
            <div
              role="group"
              aria-label="Card fold posture"
              className="inline-flex shrink-0 items-center rounded-full bg-black/6 p-0.5 text-[10.5px] font-medium dark:bg-white/10"
            >
              {(
                [
                  { id: "closed", label: "Closed", target: 0 },
                  { id: "book", label: "Book", target: 115 },
                  { id: "flat", label: "Flat", target: 180 },
                ] as const
              ).map((p) => {
                const selected = activePosture === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-posture-preset={p.id}
                    aria-pressed={selected}
                    onClick={() => onAngleChange(p.target)}
                    className={`rounded-full px-2 py-0.5 transition ${
                      selected
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                        : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={1}
              value={Math.round(angle)}
              onChange={(e) => onAngleChange(Number(e.target.value))}
              aria-label="Open or close card"
              className="hig-fold-slider flex-1"
              style={{ "--slider-progress": progressPct } as CSSProperties}
            />
          </div>
        )}

        {/* Frosted Pill Action Bar */}
        <div
          className={`flex items-center justify-between gap-1 ${
            !inEnvelope ? "border-t border-black/8 pt-2 dark:border-white/10" : ""
          }`}
        >
          {inEnvelope ? (
            <button
              type="button"
              onClick={onOpenEnvelope}
              disabled={envelopePhase === "turning"}
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-neutral-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
            >
              <MailOpen className="h-3.5 w-3.5" />
              <span>
                {envelopePhase === "unsealed"
                  ? "Pull Out Card"
                  : envelopePhase === "turning"
                    ? "Opening…"
                    : "Break Wax Seal"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onAngleChange(isMostlyOpen ? 0 : 180)}
              className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
            >
              {isMostlyOpen ? (
                <BookMarked className="h-3.5 w-3.5" />
              ) : (
                <BookOpen className="h-3.5 w-3.5" />
              )}
              <span>{isMostlyOpen ? "Close Card" : "Open Card"}</span>
            </button>
          )}

          {!inEnvelope && onReturnToEnvelope && (
            <button
              type="button"
              onClick={onReturnToEnvelope}
              title="Put card back in envelope"
              aria-label="Put card back in envelope"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-700 transition hover:bg-black/5 active:scale-[0.96] dark:text-neutral-200 dark:hover:bg-white/10"
            >
              <Mail className="h-4 w-4" />
            </button>
          )}

          {!inEnvelope && (
            <button
              type="button"
              onClick={() => {
                if (angle < 95) onAngleChange(180);
                onReplay();
              }}
              title="Replay handwriting animation"
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-black/5 active:scale-[0.98] dark:text-neutral-200 dark:hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Replay</span>
            </button>
          )}

          {!inEnvelope && isMostlyOpen && onToggleZoom && (
            <button
              type="button"
              data-preview-zoom-toggle="true"
              onClick={onToggleZoom}
              aria-pressed={zoomScale > 1.05}
              title={
                zoomScale > 1.05
                  ? "Reset preview zoom to 100% (0)"
                  : "Zoom in on card text & handwriting (+)"
              }
              aria-label={
                zoomScale > 1.05
                  ? "Reset preview zoom"
                  : "Zoom in on card inside pages"
              }
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-2 text-xs font-medium transition active:scale-[0.98] ${
                zoomScale > 1.05
                  ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                  : "text-neutral-700 hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
              }`}
            >
              {zoomScale > 1.05 ? (
                <ZoomOut className="h-3.5 w-3.5" />
              ) : (
                <ZoomIn className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline tabular-nums">
                {zoomScale > 1.05 ? `${Math.round(zoomScale * 100)}%` : "Zoom"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? "Mute card sounds" : "Enable card sounds"}
            aria-label={soundEnabled ? "Mute card sounds" : "Enable card sounds"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-neutral-700 transition hover:bg-black/5 active:scale-[0.96] dark:text-neutral-200 dark:hover:bg-white/10"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <div className="relative">
            <button
              type="button"
              aria-expanded={exportMenuOpen}
              aria-haspopup="menu"
              onClick={() => setExportMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-black/5 active:scale-[0.98] dark:text-neutral-200 dark:hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>

            {exportMenuOpen && (
              <div className="absolute right-0 bottom-12 w-60 rounded-2xl border border-white/30 bg-white/92 p-1.5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95">
                {onCopyShareLink && (
                  <button
                    type="button"
                    data-copy-share-link="true"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onCopyShareLink();
                    }}
                    className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                    <div>
                      <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        Share Card
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                        Short link with Discord preview
                      </div>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onDownloadHtml();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <Globe className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      Offline Card (.html)
                    </div>
                    <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                      Self-contained interactive keepsake
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={isExportingPdf}
                  onClick={() => {
                    setExportMenuOpen(false);
                    onDownloadPdf();
                  }}
                  className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition hover:bg-black/5 disabled:opacity-50 dark:hover:bg-white/10"
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                      {isExportingPdf ? "Generating PDF…" : "Print Bi-Fold (.pdf)"}
                    </div>
                    <div className="text-[11px] text-neutral-600 dark:text-neutral-300">
                      Duplex US Letter fold-ready layout
                    </div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {!hideComposeLink && (
            <Link
              href={composeHref}
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/18 px-3 py-2 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/28 active:scale-[0.98] dark:text-amber-300"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>Compose</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
