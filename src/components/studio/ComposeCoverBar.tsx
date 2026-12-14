"use client";

import { ImagePlus, Sticker, Trash2, Type } from "lucide-react";
import type { CardTheme } from "@/themes/types";

interface ComposeCoverBarProps {
  themeId: string;
  availableThemes: CardTheme[];
  onSelectTheme: (themeId: string) => void;
  hasCustomCover: boolean;
  onOpenCover: () => void;
  onClearCover: () => void;
  stickerMode: boolean;
  onToggleStickerMode: () => void;
  coverTextOpen: boolean;
  onToggleCoverText: () => void;
}

export function ComposeCoverBar({
  themeId,
  availableThemes,
  onSelectTheme,
  hasCustomCover,
  onOpenCover,
  onClearCover,
  stickerMode,
  onToggleStickerMode,
  coverTextOpen,
  onToggleCoverText,
}: ComposeCoverBarProps) {
  return (
    <div
      data-cover-subbar="true"
      className="z-20 mt-1.5 flex max-w-[calc(100vw-20px)] shrink-0 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/80 px-2.5 py-1 shadow-sm backdrop-blur-xl sm:rounded-full dark:border-white/15 dark:bg-neutral-900/80"
    >
      <select
        aria-label="Card theme for cover"
        value={themeId}
        onChange={(e) => onSelectTheme(e.target.value)}
        className="max-w-[190px] truncate rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-neutral-800 focus:outline-none dark:border-white/15 dark:bg-neutral-800 dark:text-neutral-100"
      >
        <optgroup label="Starter Themes">
          {availableThemes
            .filter((t) => !t.isPrivate && !t.artist)
            .map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
        </optgroup>
        {availableThemes.some((t) => !t.isPrivate && Boolean(t.artist)) && (
          <optgroup label="Featured Artists">
            {availableThemes
              .filter((t) => !t.isPrivate && Boolean(t.artist))
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.artist?.name}
                </option>
              ))}
          </optgroup>
        )}
        {availableThemes.some((t) => t.isPrivate) && (
          <optgroup label="Collection">
            {availableThemes
              .filter((t) => t.isPrivate)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </optgroup>
        )}
      </select>

      <button
        type="button"
        onClick={onOpenCover}
        className="inline-flex items-center gap-1 rounded-full bg-black/6 px-2.5 py-1 text-[11.5px] font-semibold text-neutral-800 transition hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
      >
        <ImagePlus className="h-3.5 w-3.5" />
        <span>{hasCustomCover ? "Edit Photo" : "Upload Cover"}</span>
      </button>

      {hasCustomCover && (
        <button
          type="button"
          onClick={onClearCover}
          className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[11.5px] font-semibold text-rose-600 transition hover:bg-rose-500/20 dark:text-rose-300"
        >
          <Trash2 className="h-3 w-3" />
          <span>Use Theme</span>
        </button>
      )}

      <button
        type="button"
        aria-pressed={stickerMode}
        onClick={onToggleStickerMode}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
          stickerMode
            ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
            : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
        }`}
      >
        <Sticker className="h-3.5 w-3.5" />
        <span>Stickers</span>
      </button>

      <button
        type="button"
        data-open-cover-text="true"
        aria-pressed={coverTextOpen}
        onClick={onToggleCoverText}
        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition ${
          coverTextOpen
            ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
            : "bg-black/6 text-neutral-800 hover:bg-black/12 dark:bg-white/12 dark:text-neutral-100"
        }`}
      >
        <Type className="h-3.5 w-3.5" />
        <span>Cover Text</span>
      </button>
    </div>
  );
}
