"use client";

import type { ChangeEvent, RefObject } from "react";
import { Upload } from "lucide-react";
import type { CustomAudioSnippet } from "@/lib/customOverrides";
import { startMusicTrack, stopMusic, type MusicTrackId } from "@/lib/music";
import { formatSec } from "./musicPickerHelpers";

interface MusicUploadTabProps {
  fileInputRef: RefObject<HTMLInputElement | null>;
  customAudio: CustomAudioSnippet | null;
  customMaxStart: number;
  uploadError: string | null;
  selectedTrackId: MusicTrackId;
  isPlaying: boolean;
  isPlayingCustomAudio: boolean;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSaveCustomAudio: (snippet: CustomAudioSnippet | null) => void;
}

export function MusicUploadTab({
  fileInputRef,
  customAudio,
  customMaxStart,
  uploadError,
  selectedTrackId,
  isPlaying,
  isPlayingCustomAudio,
  onFileChange,
  onSaveCustomAudio,
}: MusicUploadTabProps) {
  return (
    <div className="rounded-2xl border border-dashed border-black/15 bg-black/[0.02] p-4 dark:border-white/15 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Upload className="h-4 w-4 text-[#FA2D48]" />
          <div>
            <p className="text-[12.5px] font-semibold text-neutral-800 dark:text-neutral-100">
              Local 15-Second Audio Snippet
            </p>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Upload an MP3 / M4A / WAV stored on this device.
            </p>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={onFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="shrink-0 rounded-full bg-[#FA2D48] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#e11d48]"
        >
          {customAudio ? "Replace File" : "Upload Audio"}
        </button>
      </div>

      {uploadError && (
        <p role="alert" className="mt-2 text-[11px] font-medium text-red-600 dark:text-red-400">
          {uploadError}
        </p>
      )}

      {customAudio && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-black/8 bg-white/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-[12px] font-semibold text-neutral-800 dark:text-neutral-100">
              ♪ {customAudio.name}
            </span>
            <span className="shrink-0 rounded-full bg-[#FA2D48]/12 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[#FA2D48]">
              {formatSec(customAudio.startSec)} –{" "}
              {formatSec(customAudio.startSec + customAudio.durationSec)}
            </span>
          </div>

          <div>
            <label className="mb-1 flex justify-between text-[11px] text-neutral-500">
              <span>Snippet Start Position</span>
              <span className="tabular-nums">{formatSec(customAudio.startSec)}</span>
            </label>
            <input
              type="range"
              min={0}
              max={Math.max(1, customMaxStart)}
              value={customAudio.startSec}
              onChange={(e) => {
                onSaveCustomAudio({
                  ...customAudio,
                  startSec: Number(e.target.value),
                });
              }}
              className="h-1.5 w-full cursor-pointer accent-[#FA2D48]"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                if (isPlaying && isPlayingCustomAudio) {
                  stopMusic();
                } else {
                  startMusicTrack(selectedTrackId, customAudio);
                }
              }}
              className="rounded-full bg-black/8 px-3 py-1 text-[11px] font-semibold text-neutral-800 hover:bg-black/14 dark:bg-white/12 dark:text-neutral-100"
            >
              {isPlaying && isPlayingCustomAudio ? "Stop Clip" : "Preview Clip"}
            </button>
            <button
              type="button"
              onClick={() => {
                stopMusic();
                onSaveCustomAudio(null);
              }}
              className="rounded-full px-3 py-1 text-[11px] font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
