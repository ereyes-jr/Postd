"use client";

import { Loader2, Search } from "lucide-react";
import {
  looksLikeGameOstTitle,
  stopMusic,
  type CustomYoutubeInput,
  type MusicTrackId,
} from "@/lib/music";
import { YT_SEARCH_PROMPTS, type YouTubeSearchResultItem } from "./musicPickerHelpers";

interface MusicYouTubeTabProps {
  ytQuery: string;
  onChangeYtQuery: (q: string) => void;
  ytLoading: boolean;
  ytSearchError: string | null;
  ytResults: YouTubeSearchResultItem[];
  ytUrlInput: string;
  onChangeYtUrlInput: (url: string) => void;
  ytTitleInput: string;
  onChangeYtTitleInput: (title: string) => void;
  ytUrlError: string | null;
  hasCustomAudio: boolean;
  selectedTrackId: MusicTrackId;
  customYoutube?: CustomYoutubeInput;
  isPlaying: boolean;
  isPlayingCustomAudio: boolean;
  onSearch: (queryOverride?: string) => void;
  onPickResult: (item: YouTubeSearchResultItem) => void;
  onApplyCustomUrl: () => void;
}

export function MusicYouTubeTab({
  ytQuery,
  onChangeYtQuery,
  ytLoading,
  ytSearchError,
  ytResults,
  ytUrlInput,
  onChangeYtUrlInput,
  ytTitleInput,
  onChangeYtTitleInput,
  ytUrlError,
  hasCustomAudio,
  selectedTrackId,
  customYoutube,
  isPlaying,
  isPlayingCustomAudio,
  onSearch,
  onPickResult,
  onApplyCustomUrl,
}: MusicYouTubeTabProps) {
  return (
    <div className="space-y-3.5">
      {/* Direct YouTube Search */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={ytQuery}
            onChange={(e) => onChangeYtQuery(e.target.value)}
            placeholder="Search any song, OST, anime piano, lo-fi…"
            aria-label="Search YouTube music"
            className="w-full rounded-xl border border-black/10 bg-white py-2 pl-8 pr-3 text-[16px] text-neutral-900 placeholder:text-neutral-400 focus:border-[#FA2D48] focus:outline-none sm:text-[12.5px] dark:border-white/15 dark:bg-white/8 dark:text-white"
          />
        </div>
        <button
          type="submit"
          disabled={ytLoading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#FA2D48] px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-[#e11d48] disabled:opacity-60"
        >
          {ytLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{ytLoading ? "Searching" : "Search"}</span>
        </button>
      </form>

      {/* Quick Inspiration Chips */}
      <div className="flex flex-wrap gap-1.5">
        {YT_SEARCH_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onSearch(prompt)}
            className="rounded-full border border-black/10 bg-black/[0.04] px-2.5 py-1 text-[10.5px] font-medium text-neutral-700 transition hover:bg-black/8 dark:border-white/15 dark:bg-white/8 dark:text-neutral-200 dark:hover:bg-white/14"
          >
            {prompt}
          </button>
        ))}
      </div>

      {ytSearchError && (
        <p role="alert" className="text-[11.5px] font-medium text-rose-600 dark:text-rose-400">
          {ytSearchError}
        </p>
      )}

      {ytResults.length > 0 && (
        <div className="space-y-1.5">
          {ytResults.map((item) => {
            const isPicked =
              !hasCustomAudio &&
              selectedTrackId === "yt-custom" &&
              customYoutube?.videoId === item.videoId;
            const playing = isPicked && isPlaying && !isPlayingCustomAudio;
            const looksOst = looksLikeGameOstTitle(item.title);
            return (
              <div
                key={item.videoId}
                data-yt-result={item.videoId}
                className={`group flex items-center justify-between gap-2.5 rounded-2xl border p-2 transition ${
                  isPicked
                    ? "border-[#FA2D48]/50 bg-[#FA2D48]/[0.06] dark:bg-[#FA2D48]/[0.12]"
                    : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (playing) {
                      stopMusic();
                    } else {
                      onPickResult(item);
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-xl border border-black/10 bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.thumbnail}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                    {item.duration && (
                      <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1 py-0.5 text-[9px] font-semibold tabular-nums text-white">
                        {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                      {item.title}
                    </p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-neutral-500 dark:text-neutral-400">
                      <span className="truncate">{item.channel}</span>
                      {looksOst && (
                        <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300">
                          Auto Smart BGM
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onPickResult(item)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    isPicked
                      ? "bg-[#FA2D48] text-white"
                      : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
                  }`}
                >
                  {isPicked ? "Selected" : "Use"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Or Paste Direct Link */}
      <div className="rounded-2xl border border-black/10 bg-black/[0.025] p-3.5 dark:border-white/12 dark:bg-white/[0.04]">
        <p className="mb-2 text-[11.5px] font-semibold text-neutral-800 dark:text-neutral-100">
          Or paste any YouTube link
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={ytUrlInput}
            onChange={(e) => onChangeYtUrlInput(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-[16px] text-neutral-900 focus:border-[#FA2D48] focus:outline-none sm:text-[12px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={ytTitleInput}
              onChange={(e) => onChangeYtTitleInput(e.target.value)}
              placeholder="Display label (optional)"
              className="flex-1 rounded-xl border border-black/10 bg-white px-3 py-1.5 text-[16px] text-neutral-900 focus:border-[#FA2D48] focus:outline-none sm:text-[12px] dark:border-white/15 dark:bg-neutral-900 dark:text-white"
            />
            <button
              type="button"
              onClick={onApplyCustomUrl}
              className="shrink-0 rounded-xl bg-neutral-900 px-3 py-1.5 text-[11.5px] font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
            >
              Load
            </button>
          </div>
        </div>
        {ytUrlError && (
          <p role="alert" className="mt-1.5 text-[11px] font-medium text-rose-600">
            {ytUrlError}
          </p>
        )}
      </div>
    </div>
  );
}
