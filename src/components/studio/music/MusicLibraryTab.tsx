"use client";

import { Check, Search } from "lucide-react";
import {
  getTrackArtworkUrl,
  LIBRARY_SHELVES,
  type LibraryShelfId,
  type MusicTrackDefinition,
  type MusicTrackId,
} from "@/lib/music";
import { TrackArtwork } from "./musicPickerHelpers";

interface MusicLibraryTabProps {
  isMusicOff: boolean;
  hasCustomAudio: boolean;
  selectedTrackId: MusicTrackId;
  playingTrackId: MusicTrackId | null;
  isPlaying: boolean;
  isPlayingCustomAudio: boolean;
  librarySearch: string;
  onChangeLibrarySearch: (q: string) => void;
  shelf: LibraryShelfId;
  onChangeShelf: (shelf: LibraryShelfId) => void;
  suggestionReason: string;
  filteredTracks: MusicTrackDefinition[];
  onTogglePlayTrack: (track: MusicTrackDefinition, selectToo?: boolean) => void;
}

export function MusicLibraryTab({
  isMusicOff,
  hasCustomAudio,
  selectedTrackId,
  playingTrackId,
  isPlaying,
  isPlayingCustomAudio,
  librarySearch,
  onChangeLibrarySearch,
  shelf,
  onChangeShelf,
  suggestionReason,
  filteredTracks,
  onTogglePlayTrack,
}: MusicLibraryTabProps) {
  return (
    <>
      {isMusicOff && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-black/10 bg-black/[0.035] px-3 py-2 text-[11.5px] text-neutral-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-neutral-300">
          <span>Background music is turned off for this card. Pick any track below to enable it.</span>
        </div>
      )}

      {/* Shelf Pills + Search */}
      <div className="space-y-2">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-neutral-400" />
          <input
            type="search"
            value={librarySearch}
            onChange={(e) => onChangeLibrarySearch(e.target.value)}
            placeholder="Search Ghibli, Debussy, Peanuts, Undertale, chill lofi…"
            className="w-full rounded-xl border border-black/10 bg-white py-1.5 pl-8 pr-3 text-[16px] text-neutral-900 placeholder:text-neutral-400 focus:border-[#FA2D48] focus:outline-none sm:py-2 sm:text-[12.5px] dark:border-white/15 dark:bg-white/8 dark:text-white"
          />
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {LIBRARY_SHELVES.map((s) => (
            <button
              key={s.id}
              type="button"
              data-library-shelf={s.id}
              onClick={() => onChangeShelf(s.id)}
              className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition sm:px-3 ${
                shelf === s.id && !librarySearch.trim()
                  ? "bg-[#FA2D48] text-white shadow-xs"
                  : "bg-black/6 text-neutral-700 hover:bg-black/10 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/15"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {shelf === "suggested" && !librarySearch.trim() ? (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[12px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                Picked For Your Card
              </h3>
              <p className="text-[11.5px] text-neutral-600 dark:text-neutral-300">
                {suggestionReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeShelf("all")}
              className="text-[11.5px] font-semibold text-[#FA2D48] transition hover:underline"
            >
              Browse all →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {filteredTracks.map((track) => {
              const isSelected = !hasCustomAudio && selectedTrackId === track.id;
              const playing = isPlaying && !isPlayingCustomAudio && playingTrackId === track.id;
              const art = getTrackArtworkUrl(track);
              return (
                <div
                  key={`sug-${track.id}`}
                  data-music-track={track.id}
                  className={`group flex items-center justify-between gap-2.5 rounded-2xl border p-2.5 transition ${
                    isSelected
                      ? "border-[#FA2D48]/45 bg-[#FA2D48]/[0.06] dark:border-[#FA2D48]/50 dark:bg-[#FA2D48]/[0.12]"
                      : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onTogglePlayTrack(track, true)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    aria-label={`Select and play ${track.title}`}
                  >
                    <TrackArtwork
                      artworkUrl={art}
                      gradient={track.coverGradient}
                      title={track.title}
                      playing={playing}
                      sizeClass="h-12 w-12 rounded-xl"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-neutral-900 dark:text-neutral-100">
                        {track.title.split(" — ")[0]}
                      </p>
                      <p className="truncate text-[10.5px] text-neutral-500 dark:text-neutral-400">
                        {track.vibeTag}
                        {track.isGameOst ? " · Smart BGM" : ""}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onTogglePlayTrack(track, true)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? "bg-[#FA2D48] text-white shadow-xs"
                        : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100 dark:hover:bg-white/20"
                    }`}
                  >
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3 w-3" />
                        Picked
                      </span>
                    ) : (
                      "Use"
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredTracks.map((track) => {
            const isSelected = !hasCustomAudio && selectedTrackId === track.id;
            const playing = isPlaying && !isPlayingCustomAudio && playingTrackId === track.id;
            const art = getTrackArtworkUrl(track);
            return (
              <div
                key={track.id}
                data-music-track={track.id}
                className={`group flex items-center justify-between gap-3 rounded-2xl border px-3 py-2 transition ${
                  isSelected
                    ? "border-[#FA2D48]/45 bg-[#FA2D48]/[0.06] dark:border-[#FA2D48]/50 dark:bg-[#FA2D48]/[0.12]"
                    : "border-black/8 bg-white/80 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onTogglePlayTrack(track, true)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  aria-label={`Select and play ${track.title}`}
                >
                  <TrackArtwork
                    artworkUrl={art}
                    gradient={track.coverGradient}
                    title={track.title}
                    playing={playing}
                    sizeClass="h-11 w-11 rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-neutral-900 dark:text-neutral-100">
                        {track.title}
                      </span>
                      {playing && (
                        <span className="shrink-0 rounded-full bg-[#FA2D48] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Playing
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span className="truncate">{track.subtitle}</span>
                      {track.isGameOst && (
                        <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
                          Smart BGM
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onTogglePlayTrack(track, true)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    isSelected
                      ? "bg-[#FA2D48] text-white shadow-xs"
                      : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100 dark:hover:bg-white/20"
                  }`}
                >
                  {isSelected ? "Selected" : "Use"}
                </button>
              </div>
            );
          })}
          {filteredTracks.length === 0 && (
            <p className="py-6 text-center text-[12px] text-neutral-500 dark:text-neutral-400">
              No matching tracks in your library. Try the YouTube Search tab!
            </p>
          )}
        </div>
      )}
    </>
  );
}
