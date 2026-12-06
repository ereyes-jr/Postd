"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Loader2, Search, Upload, X } from "lucide-react";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  type StickerSurface,
} from "@/lib/cardState";
import { fileToOptimizedDataUrl } from "@/lib/imageUpload";
import {
  DIE_CUT_FILTER,
  getPokemonArtworkUrl,
  getPrivateStickerImageUrl,
  getTwemojiUrl,
  renderStickerSvgMarkup,
  searchLocalStickers,
  STICKER_CATALOG,
  STICKER_PACKS,
  type StickerCatalogItem,
  type StickerPackId,
} from "@/lib/stickers";

export interface StickerPickResult {
  stickerId: string;
  pokemonId?: number;
  imageUrl?: string;
  customDataUrl?: string;
}

export interface StickerDropLocation {
  surface: StickerSurface;
  x: number;
  y: number;
}

interface StudioBottomStickerDockProps {
  targetSurface: StickerSurface;
  showSideToggle?: boolean;
  onSelectSide?: (side: "left" | "right") => void;
  onAddSticker: (pick: StickerPickResult, drop?: StickerDropLocation) => void;
  onDragHoverSurface?: (surface: StickerSurface | null) => void;
  onDone: () => void;
}

interface RemoteStickerItem {
  id: string;
  label: string;
  imageUrl: string;
  source: "nookipedia" | "sanrio" | "peanuts";
}

interface DisplayStickerTile {
  key: string;
  label: string;
  pick: StickerPickResult;
  imgSrc?: string;
  noReferrer?: boolean;
  svgMarkup?: string | null;
}

interface DragPressState {
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  currX: number;
  currY: number;
  isDragging: boolean;
  tile: DisplayStickerTile;
}

const SURFACE_LABELS: Record<StickerSurface, string> = {
  front: "Front Cover",
  left: "Inside Left",
  right: "Inside Right",
  back: "Back Cover",
};

function catalogItemToTile(item: StickerCatalogItem): DisplayStickerTile {
  const privateUrl = getPrivateStickerImageUrl(item);
  const imgSrc =
    typeof item.pokemonId === "number"
      ? getPokemonArtworkUrl(item.pokemonId)
      : item.twemojiHex
        ? getTwemojiUrl(item.twemojiHex)
        : privateUrl ?? undefined;

  return {
    key: item.id,
    label: item.label,
    pick: {
      stickerId: item.id,
      ...(typeof item.pokemonId === "number" ? { pokemonId: item.pokemonId } : {}),
    },
    imgSrc,
    svgMarkup: imgSrc ? null : renderStickerSvgMarkup(item.id),
  };
}

function remoteItemToTile(item: RemoteStickerItem): DisplayStickerTile {
  return {
    key: item.id,
    label: item.label,
    pick: {
      stickerId: item.id,
      imageUrl: item.imageUrl,
    },
    imgSrc: item.imageUrl,
    noReferrer: true,
  };
}

function hitTestDropSurface(
  clientX: number,
  clientY: number,
): StickerDropLocation | null {
  const els = document.querySelectorAll<HTMLElement>("[data-sticker-drop-surface]");
  for (const el of els) {
    const rect = el.getBoundingClientRect();
    if (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    ) {
      const surface = el.dataset.stickerDropSurface as StickerSurface | undefined;
      if (!surface) continue;
      const rawX = ((clientX - rect.left) / Math.max(1, rect.width)) * CARD_VIEWBOX_WIDTH;
      const rawY = ((clientY - rect.top) / Math.max(1, rect.height)) * CARD_VIEWBOX_HEIGHT;
      return {
        surface,
        x: Math.round(Math.max(28, Math.min(CARD_VIEWBOX_WIDTH - 28, rawX))),
        y: Math.round(Math.max(28, Math.min(CARD_VIEWBOX_HEIGHT - 28, rawY))),
      };
    }
  }
  return null;
}

export function StudioBottomStickerDock({
  targetSurface,
  showSideToggle = false,
  onSelectSide,
  onAddSticker,
  onDragHoverSurface,
  onDone,
}: StudioBottomStickerDockProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pack, setPack] = useState<StickerPackId>("celebration");
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [pkmnRemoteMatch, setPkmnRemoteMatch] = useState<DisplayStickerTile | null>(null);
  const [pkmnSearching, setPkmnSearching] = useState(false);

  const [acnhItems, setAcnhItems] = useState<RemoteStickerItem[]>([]);
  const [sanrioItems, setSanrioItems] = useState<RemoteStickerItem[]>([]);
  const [peanutsItems, setPeanutsItems] = useState<RemoteStickerItem[]>([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const [remoteError, setRemoteError] = useState<string | null>(null);

  const [dragState, setDragState] = useState<DragPressState | null>(null);
  const dragRef = useRef<DragPressState | null>(null);
  const onAddStickerRef = useRef(onAddSticker);
  const onDragHoverRef = useRef(onDragHoverSurface);

  useEffect(() => {
    onAddStickerRef.current = onAddSticker;
  }, [onAddSticker]);

  useEffect(() => {
    onDragHoverRef.current = onDragHoverSurface;
  }, [onDragHoverSurface]);

  // Fetch default remote packs when visiting ACNH / Sanrio / Peanuts
  useEffect(() => {
    if (pack !== "acnh" && pack !== "sanrio" && pack !== "peanuts") return undefined;
    const provider = pack === "acnh" ? "nookipedia" : pack;
    const trimmed = searchQuery.trim();
    let active = true;

    const timer = window.setTimeout(
      () => {
        setRemoteLoading(true);
        setRemoteError(null);
        const url = `/api/stickers?provider=${provider}${
          trimmed ? `&q=${encodeURIComponent(trimmed)}` : ""
        }`;
        fetch(url)
          .then(
            (res) =>
              res.json() as Promise<{ results?: RemoteStickerItem[]; error?: string }>,
          )
          .then((data) => {
            if (!active) return;
            const list = data.results ?? [];
            if (pack === "acnh") setAcnhItems(list);
            else if (pack === "sanrio") setSanrioItems(list);
            else setPeanutsItems(list);
            if (data.error) setRemoteError(data.error);
          })
          .catch(() => {
            if (!active) return;
            setRemoteError("Could not reach sticker catalog right now.");
          })
          .finally(() => {
            if (active) setRemoteLoading(false);
          });
      },
      trimmed ? 340 : 0,
    );

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pack, searchQuery]);

  // Live PokéAPI lookup when searching inside Pokémon pack
  useEffect(() => {
    if (pack !== "pokemon") return undefined;
    const cleaned = searchQuery.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!cleaned) return undefined;

    let active = true;
    const timer = window.setTimeout(async () => {
      setPkmnSearching(true);
      try {
        const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(cleaned)}`);
        if (!res.ok) {
          if (active) setPkmnRemoteMatch(null);
          return;
        }
        const data = (await res.json()) as { id: number; name: string };
        if (!active) return;
        const label = data.name.charAt(0).toUpperCase() + data.name.slice(1);
        setPkmnRemoteMatch({
          key: `pkmn-live-${data.id}`,
          label,
          pick: { stickerId: `pkmn-${data.id}`, pokemonId: data.id },
          imgSrc: getPokemonArtworkUrl(data.id),
        });
      } catch {
        if (active) setPkmnRemoteMatch(null);
      } finally {
        if (active) setPkmnSearching(false);
      }
    }, 340);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pack, searchQuery]);

  const handleUploadCustomFile = useCallback(async (file: File) => {
    setUploadError(null);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file);
      onAddStickerRef.current({
        stickerId: `custom-${Date.now().toString(36)}`,
        customDataUrl: dataUrl,
      });
    } catch {
      setUploadError("Unsupported image. Use PNG, JPG, GIF, or WebP.");
    }
  }, []);

  const displayedTiles = useMemo<DisplayStickerTile[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    if (pack === "celebration" || pack === "love" || pack === "cozy" || pack === "holiday") {
      const source = q
        ? searchLocalStickers(q)
        : STICKER_CATALOG.filter((item) => item.pack === pack);
      return source.map(catalogItemToTile);
    }

    if (pack === "pokemon") {
      const localMatches = STICKER_CATALOG.filter((item) => {
        if (item.pack !== "pokemon") return false;
        return !q || item.label.toLowerCase().includes(q) || String(item.pokemonId ?? "").includes(q);
      }).map(catalogItemToTile);

      if (
        q &&
        pkmnRemoteMatch &&
        !localMatches.some((t) => t.pick.pokemonId === pkmnRemoteMatch.pick.pokemonId)
      ) {
        return [pkmnRemoteMatch, ...localMatches];
      }
      return localMatches;
    }

    if (pack === "acnh") {
      const remoteTiles = acnhItems.map(remoteItemToTile);
      const localVectors = STICKER_CATALOG.filter(
        (item) => item.pack === "acnh" && (!q || item.label.toLowerCase().includes(q)),
      ).map(catalogItemToTile);
      return q ? [...remoteTiles, ...localVectors] : [...remoteTiles, ...localVectors];
    }

    if (pack === "sanrio") {
      const remoteTiles = sanrioItems.map(remoteItemToTile);
      const localVectors = STICKER_CATALOG.filter(
        (item) => item.pack === "sanrio" && (!q || item.label.toLowerCase().includes(q)),
      ).map(catalogItemToTile);
      return [...remoteTiles, ...localVectors];
    }

    if (pack === "peanuts") {
      return peanutsItems.map(remoteItemToTile);
    }

    return [];
  }, [pack, searchQuery, pkmnRemoteMatch, acnhItems, sanrioItems, peanutsItems]);

  // Global pointer tracking for smooth upward drag-and-drop onto any card page
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const curr = dragRef.current;
      if (!curr || curr.pointerId !== e.pointerId) return;

      const dx = e.clientX - curr.startX;
      const dy = e.clientY - curr.startY;
      const movedUp = -dy > 12;

      if (!curr.isDragging) {
        if (curr.pointerType === "touch") {
          // Let horizontal scroll win when user swipes sideways inside the tray
          if (Math.abs(dx) > 14 && !movedUp) {
            dragRef.current = null;
            setDragState(null);
            return;
          }
          if (!movedUp || Math.abs(dy) < Math.abs(dx) * 0.75) {
            return;
          }
        } else if (Math.hypot(dx, dy) < 8) {
          return;
        }
      }

      e.preventDefault();
      const updated: DragPressState = {
        ...curr,
        isDragging: true,
        currX: e.clientX,
        currY: e.clientY,
      };
      dragRef.current = updated;
      setDragState(updated);

      const hit = hitTestDropSurface(e.clientX, e.clientY);
      onDragHoverRef.current?.(hit?.surface ?? null);
    };

    const handleEnd = (e: PointerEvent) => {
      const curr = dragRef.current;
      if (!curr || curr.pointerId !== e.pointerId) return;
      dragRef.current = null;
      setDragState(null);
      onDragHoverRef.current?.(null);

      if (curr.isDragging) {
        const drop = hitTestDropSurface(e.clientX, e.clientY);
        if (drop) {
          onAddStickerRef.current(curr.tile.pick, drop);
        }
        return;
      }

      if (e.type === "pointerup") {
        const dist = Math.hypot(e.clientX - curr.startX, e.clientY - curr.startY);
        if (dist < 10) {
          onAddStickerRef.current(curr.tile.pick);
        }
      }
    };

    window.addEventListener("pointermove", handleMove, { passive: false });
    window.addEventListener("pointerup", handleEnd);
    window.addEventListener("pointercancel", handleEnd);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleEnd);
      window.removeEventListener("pointercancel", handleEnd);
    };
  }, []);

  const beginTilePress = (
    e: React.PointerEvent<HTMLButtonElement>,
    tile: DisplayStickerTile,
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (e.pointerType !== "touch") {
      e.preventDefault();
    }
    const next: DragPressState = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      currX: e.clientX,
      currY: e.clientY,
      isDragging: false,
      tile,
    };
    dragRef.current = next;
    setDragState(next);
  };

  const activePackInfo = STICKER_PACKS.find((p) => p.id === pack);

  return (
    <>
      <div
        data-sticker-bottom-dock="true"
        className="pointer-events-none fixed inset-x-0 bottom-2 z-30 flex select-none justify-center px-2 sm:bottom-3 sm:px-4"
        style={{ WebkitTouchCallout: "none" }}
      >
        <div className="pointer-events-auto flex w-full max-w-[980px] flex-col gap-2 rounded-[26px] border border-white/30 bg-white/88 px-3 py-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.36)] backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/90">
          {/* Row 1: Category Pills + Inline Search + Target Side + Done */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Wrapping Category Strip (ensures Custom is never clipped) */}
            <div
              className="flex flex-wrap items-center gap-1 rounded-2xl bg-black/5 p-1 dark:bg-white/10"
              role="tablist"
              aria-label="Sticker categories"
            >
              {STICKER_PACKS.map((p) => {
                const active = pack === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-sticker-pack={p.id}
                    onClick={() => {
                      setPack(p.id);
                      setRemoteError(null);
                    }}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "bg-neutral-900 text-white shadow-sm dark:bg-white dark:text-neutral-900"
                        : "text-neutral-700 hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Search + Target Side + Done */}
            <div className="flex items-center gap-1.5">
              {pack !== "custom" && (
                <label className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSearchQuery(val);
                      if (!val.trim()) {
                        setPkmnRemoteMatch(null);
                        setPkmnSearching(false);
                      }
                    }}
                    placeholder={`Search ${activePackInfo?.label ?? "stickers"}…`}
                    aria-label="Search stickers"
                    data-sticker-search="true"
                    className="h-7 w-36 rounded-full border border-black/10 bg-white/90 pl-7 pr-6 text-[11.5px] text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none sm:w-44 dark:border-white/15 dark:bg-neutral-800 dark:text-white dark:focus:border-white"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setPkmnRemoteMatch(null);
                        setPkmnSearching(false);
                      }}
                      aria-label="Clear search"
                      className="absolute right-1.5 rounded-full p-0.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </label>
              )}

              {showSideToggle && onSelectSide && (
                <div
                  role="group"
                  aria-label="Tap target page"
                  className="inline-flex items-center rounded-full bg-black/6 p-0.5 text-[10.5px] font-semibold dark:bg-white/10"
                >
                  <button
                    type="button"
                    data-sticker-target="left"
                    onClick={() => onSelectSide("left")}
                    className={`rounded-full px-2 py-0.5 transition ${
                      targetSurface === "left"
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-white"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    Left
                  </button>
                  <button
                    type="button"
                    data-sticker-target="right"
                    onClick={() => onSelectSide("right")}
                    className={`rounded-full px-2 py-0.5 transition ${
                      targetSurface === "right"
                        ? "bg-white text-neutral-900 shadow-xs dark:bg-neutral-700 dark:text-white"
                        : "text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    Right
                  </button>
                </div>
              )}

              <button
                type="button"
                data-sticker-dock-done="true"
                onClick={onDone}
                className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-sm transition hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
              >
                Done
              </button>
            </div>
          </div>

          {/* Row 2: Sticker Strip or Custom Upload */}
          {pack === "custom" ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-black/15 bg-black/[0.03] px-3 py-2.5 dark:border-white/15 dark:bg-white/[0.04]">
              <div className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-200">
                <Upload className="h-4 w-4 text-amber-600" />
                <span>
                  Upload a PNG/JPG/WebP or paste an image — stamps onto{" "}
                  <strong>{SURFACE_LABELS[targetSurface]}</strong>.
                </span>
                {uploadError && <span className="text-rose-600">{uploadError}</span>}
              </div>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Choose Photo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleUploadCustomFile(f);
                  e.target.value = "";
                }}
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div
                className="no-scrollbar flex items-center gap-2 overflow-x-auto py-0.5"
                style={{ touchAction: "pan-x" }}
                data-sticker-strip={pack}
              >
                {(remoteLoading || pkmnSearching) && displayedTiles.length === 0 ? (
                  <div className="flex h-[76px] w-full items-center justify-center gap-2 text-xs text-neutral-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Loading stickers…</span>
                  </div>
                ) : displayedTiles.length === 0 ? (
                  <div className="flex h-[76px] w-full items-center justify-center text-xs text-neutral-500">
                    {remoteError ?? "No stickers matched your search — try another word."}
                  </div>
                ) : (
                  displayedTiles.map((tile) => (
                    <button
                      key={tile.key}
                      type="button"
                      data-sticker-item={tile.pick.stickerId}
                      onPointerDown={(e) => beginTilePress(e, tile)}
                      title={`Drag onto any page or tap to place (${tile.label})`}
                      className="group flex h-[76px] w-[72px] shrink-0 cursor-grab flex-col items-center justify-between rounded-2xl border border-black/8 bg-white/90 p-1.5 transition hover:scale-[1.04] hover:border-neutral-900/35 hover:bg-white active:cursor-grabbing dark:border-white/10 dark:bg-white/8 dark:hover:bg-white/14"
                      style={{ touchAction: "pan-x" }}
                    >
                      <div className="flex h-11 w-11 items-center justify-center">
                        {tile.imgSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={tile.imgSrc}
                            alt={tile.label}
                            referrerPolicy={tile.noReferrer ? "no-referrer" : undefined}
                            draggable={false}
                            loading="lazy"
                            className="pointer-events-none h-full w-full object-contain"
                            style={{ filter: DIE_CUT_FILTER }}
                          />
                        ) : tile.svgMarkup ? (
                          <div
                            className="pointer-events-none h-full w-full [&>svg]:h-full [&>svg]:w-full"
                            style={{ filter: DIE_CUT_FILTER }}
                            dangerouslySetInnerHTML={{ __html: tile.svgMarkup }}
                          />
                        ) : null}
                      </div>
                      <span className="line-clamp-1 w-full text-center text-[9.5px] font-medium leading-tight text-neutral-700 dark:text-neutral-200">
                        {tile.label}
                      </span>
                    </button>
                  ))
                )}
              </div>

              <div className="flex items-center justify-between px-1 text-[10px] text-neutral-500 dark:text-neutral-400">
                <span>
                  {displayedTiles.length} sticker{displayedTiles.length === 1 ? "" : "s"}
                  {remoteLoading || pkmnSearching ? " · Searching…" : ""}
                </span>
                <span>
                  Drag onto any page · or tap to place on{" "}
                  <strong className="font-semibold text-neutral-700 dark:text-neutral-200">
                    {SURFACE_LABELS[targetSurface]}
                  </strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Floating Drag Ghost Sticker following Finger / Pencil / Cursor */}
      {dragState?.isDragging && (
        <div
          aria-hidden="true"
          data-sticker-drag-ghost="true"
          className="pointer-events-none fixed z-50 h-20 w-20 -translate-x-1/2 -translate-y-1/2 scale-110"
          style={{ left: dragState.currX, top: dragState.currY }}
        >
          {dragState.tile.imgSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dragState.tile.imgSrc}
              alt=""
              referrerPolicy={dragState.tile.noReferrer ? "no-referrer" : undefined}
              className="h-full w-full object-contain"
              style={{ filter: DIE_CUT_FILTER }}
            />
          ) : dragState.tile.svgMarkup ? (
            <div
              className="h-full w-full [&>svg]:h-full [&>svg]:w-full"
              style={{ filter: DIE_CUT_FILTER }}
              dangerouslySetInnerHTML={{ __html: dragState.tile.svgMarkup }}
            />
          ) : null}
        </div>
      )}
    </>
  );
}
