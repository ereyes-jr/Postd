"use client";

import { Disc3, Play } from "lucide-react";

export interface YouTubeSearchResultItem {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
}

export interface DraftTimeEdits {
  trackKey: string;
  start?: string;
  end?: string;
  loopReturn?: string;
}

export const YT_SEARCH_PROMPTS = [
  "Studio Ghibli piano",
  "Animal Crossing OST",
  "Cozy coffee shop lofi",
  "Undertale BGM",
  "Chopin nocturne",
  "Happy birthday acoustic",
];

export const JAZZ_HOLIDAY_CATEGORIES = new Set(["peanuts"]);
export const GAME_OST_CATEGORIES = new Set([
  "undertale",
  "minecraft",
  "stardew",
  "celeste",
  "nintendo",
]);

export function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

export function parseTimeInput(raw: string): number | undefined {
  const cleaned = raw.trim();
  if (!cleaned) return undefined;
  if (cleaned.includes(":")) {
    const parts = cleaned.split(":").map((p) => Number.parseInt(p, 10));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return undefined;
  }
  const n = Number.parseInt(cleaned, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function TrackArtwork({
  artworkUrl,
  gradient,
  title,
  playing,
  sizeClass = "h-12 w-12 rounded-xl",
}: {
  artworkUrl: string | null;
  gradient?: string;
  title: string;
  playing: boolean;
  sizeClass?: string;
}) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-black/10 bg-neutral-900 shadow-sm dark:border-white/15 ${sizeClass}`}
      style={!artworkUrl ? { background: gradient ?? "linear-gradient(135deg, #334155, #0F172A)" } : undefined}
    >
      {artworkUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={artworkUrl}
          alt={title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/85">
          <Disc3 className={`h-5 w-5 ${playing ? "animate-spin" : ""}`} />
        </div>
      )}

      {/* Play/Pause Frosted Pill Overlay */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition ${
          playing
            ? "bg-black/45 opacity-100"
            : "bg-black/35 opacity-0 group-hover:opacity-100"
        }`}
      >
        {playing ? (
          <div className="flex items-end gap-[2.5px]">
            <span className="h-2.5 w-[2.5px] animate-pulse rounded-full bg-white" />
            <span className="h-4 w-[2.5px] animate-pulse rounded-full bg-white [animation-delay:150ms]" />
            <span className="h-3 w-[2.5px] animate-pulse rounded-full bg-white [animation-delay:300ms]" />
          </div>
        ) : (
          <Play className="h-4 w-4 fill-white text-white drop-shadow" />
        )}
      </div>
    </div>
  );
}
