"use client";

import React, { useRef, type PointerEvent as ReactPointerEvent } from "react";
import { Copy, FlipHorizontal2, FlipVertical2, Minus, Plus, RotateCcw, RotateCw, Trash2 } from "lucide-react";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  type PlacedSticker,
  type StickerSurface,
} from "@/lib/cardState";
import { StickerGraphic } from "@/components/card/StickerOverlay";

interface StickerLayerProps {
  stickers: PlacedSticker[];
  surface: StickerSurface;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<PlacedSticker>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

type DragSession =
  | {
      kind: "move";
      id: string;
      pointerId: number;
      startClientX: number;
      startClientY: number;
      origX: number;
      origY: number;
    }
  | {
      kind: "transform";
      id: string;
      pointerId: number;
      centerClientX: number;
      centerClientY: number;
      startDist: number;
      startAngleDeg: number;
      origScale: number;
      origRotation: number;
    };

export function StickerLayer({
  stickers,
  surface,
  selectedId,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
}: StickerLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);

  const matching = stickers.filter((s) => s.surface === surface);
  if (matching.length === 0) return null;

  const beginMove = (e: ReactPointerEvent<HTMLDivElement>, sticker: PlacedSticker) => {
    if ((e.target as HTMLElement | null)?.closest("[data-sticker-handle], button")) {
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    onSelect(sticker.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: "move",
      id: sticker.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: sticker.x,
      origY: sticker.y,
    };
  };

  const beginTransform = (e: ReactPointerEvent<HTMLButtonElement>, sticker: PlacedSticker) => {
    e.stopPropagation();
    e.preventDefault();
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return;

    const centerClientX = box.left + (sticker.x / CARD_VIEWBOX_WIDTH) * box.width;
    const centerClientY = box.top + (sticker.y / CARD_VIEWBOX_HEIGHT) * box.height;
    const dx = e.clientX - centerClientX;
    const dy = e.clientY - centerClientY;
    const startDist = Math.max(12, Math.hypot(dx, dy));
    const startAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      kind: "transform",
      id: sticker.id,
      pointerId: e.pointerId,
      centerClientX,
      centerClientY,
      startDist,
      startAngleDeg,
      origScale: sticker.scale,
      origRotation: sticker.rotation,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    const box = containerRef.current?.getBoundingClientRect();
    if (!drag || drag.pointerId !== e.pointerId || !box) return;

    e.stopPropagation();
    if (drag.kind === "move") {
      const dxVb = ((e.clientX - drag.startClientX) / Math.max(1, box.width)) * CARD_VIEWBOX_WIDTH;
      const dyVb = ((e.clientY - drag.startClientY) / Math.max(1, box.height)) * CARD_VIEWBOX_HEIGHT;
      onUpdate(drag.id, {
        x: Math.max(18, Math.min(CARD_VIEWBOX_WIDTH - 18, drag.origX + dxVb)),
        y: Math.max(18, Math.min(CARD_VIEWBOX_HEIGHT - 18, drag.origY + dyVb)),
      });
      return;
    }

    const dx = e.clientX - drag.centerClientX;
    const dy = e.clientY - drag.centerClientY;
    const dist = Math.max(12, Math.hypot(dx, dy));
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
    const nextScale = Math.max(
      0.4,
      Math.min(2.4, Math.round(drag.origScale * (dist / drag.startDist) * 100) / 100),
    );
    const nextRot = Math.round(drag.origRotation + (angleDeg - drag.startAngleDeg));

    onUpdate(drag.id, {
      scale: nextScale,
      rotation: ((nextRot + 180) % 360) - 180,
    });
  };

  const finishDrag = (e: ReactPointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      ref={containerRef}
      data-sticker-editor={surface}
      className="pointer-events-none absolute inset-0 z-25 overflow-hidden rounded-[inherit]"
    >
      {matching.map((s) => {
        const selected = selectedId === s.id;
        return (
          <div
            key={s.id}
            data-placed-sticker={s.id}
            data-sticker-selected={selected ? "true" : "false"}
            onPointerDown={(e) => beginMove(e, s)}
            onPointerMove={handlePointerMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            style={{
              position: "absolute",
              left: `${(s.x / CARD_VIEWBOX_WIDTH) * 100}%`,
              top: `${(s.y / CARD_VIEWBOX_HEIGHT) * 100}%`,
              width: `${22 * s.scale}%`,
              aspectRatio: "1 / 1",
              transform: `translate(-50%, -50%) rotate(${s.rotation}deg)`,
              touchAction: "none",
            }}
            className={`pointer-events-auto cursor-grab select-none active:cursor-grabbing ${
              selected
                ? "rounded-xl ring-2 ring-dashed ring-[#b91c1c] ring-offset-2 ring-offset-transparent"
                : "hover:ring-1 hover:ring-black/25 rounded-xl"
            }`}
          >
            <StickerGraphic sticker={s} />

            {selected && (
              <>
                {/* Uniqlo UTme!-style corner resize & rotate drag handle */}
                <button
                  type="button"
                  data-sticker-handle="transform"
                  aria-label="Drag to resize and rotate sticker"
                  onPointerDown={(e) => beginTransform(e, s)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishDrag}
                  onPointerCancel={finishDrag}
                  className="absolute -right-2.5 -bottom-2.5 flex h-6 w-6 cursor-nwse-resize items-center justify-center rounded-full border border-white bg-[#b91c1c] text-[10px] font-bold text-white shadow-md"
                >
                  ⤢
                </button>

                {/* Upright quick action toolbar */}
                <div
                  style={{ transform: `rotate(${-s.rotation}deg)` }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute -top-9 left-1/2 z-40 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-black/10 bg-white/95 px-1.5 py-0.5 text-neutral-800 shadow-lg backdrop-blur-md"
                >
                  <button
                    type="button"
                    aria-label="Rotate sticker left"
                    onClick={() => onUpdate(s.id, { rotation: s.rotation - 15 })}
                    className="rounded-full p-1 hover:bg-black/8"
                  >
                    <RotateCcw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Rotate sticker right"
                    onClick={() => onUpdate(s.id, { rotation: s.rotation + 15 })}
                    className="rounded-full p-1 hover:bg-black/8"
                  >
                    <RotateCw className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Shrink sticker"
                    onClick={() =>
                      onUpdate(s.id, { scale: Math.max(0.4, Math.round((s.scale - 0.15) * 100) / 100) })
                    }
                    className="rounded-full p-1 hover:bg-black/8"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Enlarge sticker"
                    onClick={() =>
                      onUpdate(s.id, { scale: Math.min(2.4, Math.round((s.scale + 0.15) * 100) / 100) })
                    }
                    className="rounded-full p-1 hover:bg-black/8"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-sticker-flip-x="true"
                    aria-label="Flip sticker horizontally"
                    aria-pressed={Boolean(s.flipX)}
                    title="Mirror left / right"
                    onClick={() => onUpdate(s.id, { flipX: !s.flipX })}
                    className={`rounded-full p-1 transition ${
                      s.flipX ? "bg-neutral-900 text-white" : "hover:bg-black/8"
                    }`}
                  >
                    <FlipHorizontal2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    data-sticker-flip-y="true"
                    aria-label="Flip sticker vertically"
                    aria-pressed={Boolean(s.flipY)}
                    title="Mirror top / bottom"
                    onClick={() => onUpdate(s.id, { flipY: !s.flipY })}
                    className={`rounded-full p-1 transition ${
                      s.flipY ? "bg-neutral-900 text-white" : "hover:bg-black/8"
                    }`}
                  >
                    <FlipVertical2 className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Duplicate sticker"
                    onClick={() => onDuplicate(s.id)}
                    className="rounded-full p-1 hover:bg-black/8"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete sticker"
                    onClick={() => onDelete(s.id)}
                    className="rounded-full p-1 text-rose-600 hover:bg-rose-500/12"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
