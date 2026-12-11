"use client";

import React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { syncMusicVolume } from "@/lib/music";
import {
  setMasterVolume,
  setSoundCheckEnabled,
  useMasterVolume,
  useSoundCheck,
} from "@/lib/sound";

interface MusicPillProps {
  title: string;
  isPlaying: boolean;
  soundEnabled: boolean;
  autoplayBlocked?: boolean;
  onToggle: () => void;
}

export function MusicPill({
  title,
  isPlaying,
  soundEnabled,
  autoplayBlocked = false,
  onToggle,
}: MusicPillProps) {
  const masterVolume = useMasterVolume();
  const soundCheckEnabled = useSoundCheck();
  const volumePct = Math.round(masterVolume * 100);
  const needsTap = Boolean(autoplayBlocked) && soundEnabled;
  const active = isPlaying && soundEnabled && volumePct > 0 && !needsTap;

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextPct = Number(e.target.value);
    setMasterVolume(nextPct / 100);
    syncMusicVolume();
  };

  const handleToggleSoundCheck = () => {
    setSoundCheckEnabled(!soundCheckEnabled);
    syncMusicVolume();
  };

  return (
    <div className="pointer-events-auto inline-flex max-w-[calc(100vw-24px)] items-center gap-2 rounded-full border border-black/10 bg-white/80 py-1 pr-2.5 pl-1.5 text-[12px] font-medium text-neutral-800 shadow-[0_8px_24px_rgba(0,0,0,0.1)] backdrop-blur-xl dark:border-white/15 dark:bg-[#1c1c1e]/85 dark:text-neutral-100">
      <button
        type="button"
        data-music-pill="true"
        onClick={onToggle}
        aria-label={
          needsTap
            ? `Tap to start music: ${title}`
            : active
              ? `Pause ${title}`
              : `Play ${title}`
        }
        className="inline-flex max-w-[170px] items-center gap-2 rounded-full py-0.5 pr-1.5 pl-1 transition hover:bg-black/5 active:scale-[0.98] sm:max-w-[205px] dark:hover:bg-white/10"
      >
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${
            needsTap
              ? "animate-pulse bg-amber-500 text-white"
              : active
                ? "bg-[#b91c1c] text-white"
                : "bg-black/8 text-neutral-600 dark:bg-white/12 dark:text-neutral-300"
          }`}
        >
          ♪
        </span>

        <span className="truncate">
          {needsTap ? `Tap to play · ${title}` : title}
        </span>

        <span className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
          <span
            className={`w-[2px] rounded-full bg-current transition-all ${
              active ? "h-3 animate-pulse opacity-85" : "h-1.5 opacity-35"
            }`}
          />
          <span
            className={`w-[2px] rounded-full bg-current transition-all ${
              active ? "h-2 animate-pulse opacity-95 [animation-delay:140ms]" : "h-2 opacity-35"
            }`}
          />
          <span
            className={`w-[2px] rounded-full bg-current transition-all ${
              active ? "h-2.5 animate-pulse opacity-80 [animation-delay:280ms]" : "h-1 opacity-35"
            }`}
          />
        </span>
      </button>

      <span className="h-4 w-[1px] shrink-0 bg-black/10 dark:bg-white/15" />

      {/* Live Master Volume Slider (defaults to 50%) */}
      <div className="flex shrink-0 items-center gap-1.5">
        {volumePct === 0 || !soundEnabled ? (
          <VolumeX className="h-3.5 w-3.5 text-neutral-500 dark:text-neutral-400" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-300" />
        )}
        <input
          type="range"
          min={0}
          max={100}
          value={volumePct}
          onChange={handleVolumeChange}
          data-volume-slider="true"
          aria-label="Audio volume"
          className="h-1 w-14 cursor-pointer accent-[#b91c1c] sm:w-16"
        />
        <span className="hidden w-7 text-right text-[10px] tabular-nums text-neutral-500 sm:inline dark:text-neutral-400">
          {volumePct}%
        </span>
      </div>

      {/* Sound Check Toggle */}
      <button
        type="button"
        onClick={handleToggleSoundCheck}
        aria-pressed={soundCheckEnabled}
        title="Sound Check — auto-balances loudness across tracks"
        className={`hidden shrink-0 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold tracking-tight transition sm:inline-flex ${
          soundCheckEnabled
            ? "bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300"
            : "bg-black/5 text-neutral-400 dark:bg-white/10"
        }`}
      >
        SC
      </button>
    </div>
  );
}
