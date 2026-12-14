"use client";

import { useRef, type ElementType } from "react";
import { Pause, Play, Repeat, SlidersHorizontal, Sparkles, Square } from "lucide-react";
import {
  seekMusicTo,
  startMusicTrack,
  type CustomYoutubeInput,
  type MusicLoopMode,
  type MusicPlaybackSettings,
  type MusicTrackDefinition,
  type MusicTrackId,
} from "@/lib/music";
import { formatSec, type DraftTimeEdits } from "./musicPickerHelpers";

interface MusicNowPlayingBarProps {
  activeDefinition: MusicTrackDefinition;
  selectedTrackId: MusicTrackId;
  customYoutube?: CustomYoutubeInput;
  selectedTitle: string;
  selectedArt: string | null;
  selectedPlaying: boolean;
  playheadSec: number;
  knownDur: number;
  startPct: number;
  endPct: number;
  loopPct: number;
  playheadPct: number;
  effectivePlayback: MusicPlaybackSettings;
  currentTrackKey: string;
  startText: string;
  endText: string;
  loopReturnText: string;
  bgmAnalysisStatus: { trackKey: string; loading: boolean; reason?: string } | null;
  isCompactWidth: boolean;
  mobileControlsOpen: boolean;
  onToggleMobileControls: () => void;
  showFullAudioControls: boolean;
  onTogglePlay: () => void;
  onSelectLoopMode: (mode: MusicLoopMode) => void;
  onScrubStart: (next: MusicPlaybackSettings) => void;
  onChangeDraftTimeEdits: (edits: DraftTimeEdits | null) => void;
  onApplyTimeFields: (nextStart?: string, nextEnd?: string, nextLoop?: string) => void;
}

const LOOP_MODE_OPTIONS: Array<{ id: MusicLoopMode; label: string; icon: ElementType }> = [
  { id: "bgm", label: "Smart BGM", icon: Sparkles },
  { id: "loop", label: "Loop", icon: Repeat },
  { id: "once", label: "Play Once", icon: Square },
];

export function MusicNowPlayingBar({
  selectedTrackId,
  customYoutube,
  selectedTitle,
  selectedArt,
  selectedPlaying,
  playheadSec,
  knownDur,
  startPct,
  endPct,
  loopPct,
  playheadPct,
  effectivePlayback,
  currentTrackKey,
  startText,
  endText,
  loopReturnText,
  bgmAnalysisStatus,
  isCompactWidth,
  mobileControlsOpen,
  onToggleMobileControls,
  showFullAudioControls,
  onTogglePlay,
  onSelectLoopMode,
  onScrubStart,
  onChangeDraftTimeEdits,
  onApplyTimeFields,
}: MusicNowPlayingBarProps) {
  const scrubberRef = useRef<HTMLDivElement>(null);

  const renderLoopModePills = (compact: boolean) => (
    <div
      role="group"
      aria-label="Loop mode"
      className={
        compact
          ? "mt-2 inline-flex rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
          : "hidden rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold sm:inline-flex dark:bg-white/10"
      }
    >
      {LOOP_MODE_OPTIONS.map((mode) => {
        const Icon = mode.icon;
        const active = effectivePlayback.loopMode === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            data-loop-mode={mode.id}
            aria-pressed={active}
            onClick={() => onSelectLoopMode(mode.id)}
            className={`inline-flex items-center gap-1 rounded-full ${
              compact ? "px-2 py-1" : "px-2.5 py-1"
            } transition ${
              active
                ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-800 dark:text-white"
                : "text-neutral-600 dark:text-neutral-300"
            }`}
          >
            <Icon className="h-3 w-3" />
            <span>{mode.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div
      data-playback-studio="true"
      className="shrink-0 border-t border-black/10 bg-white/95 px-3.5 py-2 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] sm:px-5 sm:py-3 dark:border-white/12 dark:bg-[#1f1f23]/95"
    >
      {/* Track + Live Playhead + Mobile Audio/Loop Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={selectedPlaying ? "Pause soundtrack" : "Play soundtrack"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FA2D48] text-white shadow-sm transition hover:bg-[#e11d48]"
          >
            {selectedPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-white" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-white" />
            )}
          </button>
          {selectedArt && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={selectedArt}
              alt=""
              className="hidden h-8 w-8 shrink-0 rounded-lg object-cover sm:block"
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
              {selectedTitle}
            </p>
            <p className="font-mono text-[10px] tabular-nums text-neutral-500 dark:text-neutral-400">
              {formatSec(playheadSec)} / {formatSec(knownDur)}
            </p>
          </div>
        </div>

        {isCompactWidth && (
          <button
            type="button"
            data-mobile-audio-controls-toggle="true"
            aria-expanded={mobileControlsOpen}
            onClick={onToggleMobileControls}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              mobileControlsOpen
                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                : "bg-black/6 text-neutral-700 hover:bg-black/12 dark:bg-white/10 dark:text-neutral-200"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>{mobileControlsOpen ? "Hide" : "Audio & Loop"}</span>
          </button>
        )}

        {/* Loop Mode Segmented Pill (inline on sm+) */}
        {renderLoopModePills(false)}
      </div>

      {showFullAudioControls && (
        <>
          {/* Loop Mode Segmented Pill (shown when expanded on compact mobile) */}
          {isCompactWidth && renderLoopModePills(true)}

          {/* Interactive Timeline Scrubber showing Start -> End & Smart Loop Marker */}
          <div
            ref={scrubberRef}
            onPointerDown={(e) => {
              const rect = scrubberRef.current?.getBoundingClientRect();
              if (!rect) return;
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const target = Math.floor(ratio * knownDur);
              if (selectedPlaying) {
                seekMusicTo(target);
              } else {
                const next = { ...effectivePlayback, startSec: target };
                onChangeDraftTimeEdits(null);
                onScrubStart(next);
                startMusicTrack(selectedTrackId, null, customYoutube, next);
              }
            }}
            title="Click timeline to scrub & preview"
            className="relative my-2.5 h-2.5 w-full cursor-pointer rounded-full bg-black/10 dark:bg-white/12"
          >
            {/* Active Start -> End Clip Region */}
            <div
              className="pointer-events-none absolute inset-y-0 rounded-full bg-[#FA2D48]/30"
              style={{
                left: `${startPct}%`,
                width: `${Math.max(2, endPct - startPct)}%`,
              }}
            />
            {/* Smart BGM Loop Return Marker */}
            {effectivePlayback.loopMode === "bgm" && (
              <div
                className="pointer-events-none absolute top-1/2 h-3.5 w-1 -translate-y-1/2 rounded-full bg-amber-500 shadow"
                style={{ left: `${loopPct}%` }}
                title={`Smart loop returns to ${loopReturnText}`}
              />
            )}
            {/* Current Playhead */}
            <div
              className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#FA2D48] shadow"
              style={{ left: `${playheadPct}%` }}
            />
          </div>

          {/* Start / End / Smart Loop Return Timestamp Inputs + 1-Tap "Here" Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl border border-black/10 bg-black/[0.03] px-2 py-1 dark:border-white/12 dark:bg-white/6">
                <span className="font-medium text-neutral-500">Start</span>
                <input
                  type="text"
                  aria-label="Start time"
                  value={startText}
                  onChange={(e) =>
                    onChangeDraftTimeEdits({
                      trackKey: currentTrackKey,
                      start: e.target.value,
                      end: endText,
                      loopReturn: loopReturnText,
                    })
                  }
                  onBlur={() => onApplyTimeFields()}
                  onKeyDown={(e) => e.key === "Enter" && onApplyTimeFields()}
                  className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-neutral-900 focus:outline-none sm:w-11 sm:text-[11px] dark:text-white"
                />
                {selectedPlaying && (
                  <button
                    type="button"
                    onClick={() => onApplyTimeFields(formatSec(playheadSec), endText, loopReturnText)}
                    className="rounded-md bg-black/8 px-1.5 py-0.5 text-[9.5px] font-semibold text-neutral-700 hover:bg-black/15 dark:bg-white/12 dark:text-neutral-200"
                  >
                    Here
                  </button>
                )}
              </div>

              <div className="inline-flex items-center gap-1 rounded-xl border border-black/10 bg-black/[0.03] px-2 py-1 dark:border-white/12 dark:bg-white/6">
                <span className="font-medium text-neutral-500">End</span>
                <input
                  type="text"
                  aria-label="End time"
                  placeholder="Full"
                  value={endText}
                  onChange={(e) =>
                    onChangeDraftTimeEdits({
                      trackKey: currentTrackKey,
                      start: startText,
                      end: e.target.value,
                      loopReturn: loopReturnText,
                    })
                  }
                  onBlur={() => onApplyTimeFields()}
                  onKeyDown={(e) => e.key === "Enter" && onApplyTimeFields()}
                  className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-neutral-900 placeholder:text-neutral-400 focus:outline-none sm:w-11 sm:text-[11px] dark:text-white"
                />
                {selectedPlaying && (
                  <button
                    type="button"
                    onClick={() => onApplyTimeFields(startText, formatSec(playheadSec), loopReturnText)}
                    className="rounded-md bg-black/8 px-1.5 py-0.5 text-[9.5px] font-semibold text-neutral-700 hover:bg-black/15 dark:bg-white/12 dark:text-neutral-200"
                  >
                    Here
                  </button>
                )}
                {endText && (
                  <button
                    type="button"
                    onClick={() => onApplyTimeFields(startText, "", loopReturnText)}
                    className="rounded-md px-1 text-[9.5px] text-neutral-400 hover:text-neutral-700"
                    title="Use full track"
                  >
                    Full
                  </button>
                )}
              </div>

              {effectivePlayback.loopMode === "bgm" && (
                <div className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/8 px-2 py-1 dark:border-amber-400/30 dark:bg-amber-400/12">
                  <span className="font-medium text-amber-800 dark:text-amber-300">
                    Loop Back
                  </span>
                  <input
                    type="text"
                    aria-label="Smart BGM loop return time"
                    value={loopReturnText}
                    onChange={(e) =>
                      onChangeDraftTimeEdits({
                        trackKey: currentTrackKey,
                        start: startText,
                        end: endText,
                        loopReturn: e.target.value,
                      })
                    }
                    onBlur={() => onApplyTimeFields()}
                    onKeyDown={(e) => e.key === "Enter" && onApplyTimeFields()}
                    className="w-14 bg-transparent text-center font-mono text-[16px] font-semibold text-amber-900 focus:outline-none sm:w-11 sm:text-[11px] dark:text-amber-200"
                  />
                  {selectedPlaying && (
                    <button
                      type="button"
                      onClick={() => onApplyTimeFields(startText, endText, formatSec(playheadSec))}
                      className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-900 hover:bg-amber-500/30 dark:text-amber-200"
                    >
                      Here
                    </button>
                  )}
                </div>
              )}
            </div>

            <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400">
              {effectivePlayback.loopMode === "bgm"
                ? bgmAnalysisStatus?.trackKey === currentTrackKey && bgmAnalysisStatus.loading
                  ? "Analyzing track structure for Smart BGM…"
                  : bgmAnalysisStatus?.trackKey === currentTrackKey && bgmAnalysisStatus.reason
                    ? `Smart BGM · ${bgmAnalysisStatus.reason}`
                    : "Plays intro once, trims silence & loops smoothly like game BGM."
                : effectivePlayback.loopMode === "loop"
                  ? "Repeats cleanly between Start and End."
                  : "Plays through once and gently fades out."}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
