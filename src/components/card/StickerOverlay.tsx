"use client";

import React, { useState } from "react";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  type PlacedSticker,
  type StickerSurface,
} from "@/lib/cardState";
import {
  DIE_CUT_FILTER,
  getPokemonArtworkUrl,
  getPrivateStickerImageUrl,
  getStickerById,
  getTwemojiUrl,
  renderStickerSvgMarkup,
} from "@/lib/stickers";

interface StickerOverlayProps {
  stickers?: PlacedSticker[];
  surface: StickerSurface;
}

export function StickerGraphic({ sticker }: { sticker: PlacedSticker }) {
  const [failedPrivateUrl, setFailedPrivateUrl] = useState<string | null>(null);
  const flipTransform =
    sticker.flipX || sticker.flipY
      ? `scale(${sticker.flipX ? -1 : 1}, ${sticker.flipY ? -1 : 1})`
      : undefined;

  let content: React.ReactNode = null;

  if (sticker.customDataUrl) {
    content = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={sticker.customDataUrl}
        alt="Custom sticker"
        draggable={false}
        className="pointer-events-none h-full w-full object-contain"
        style={{ filter: DIE_CUT_FILTER }}
      />
    );
  } else if (sticker.imageUrl && sticker.imageUrl.startsWith("https://")) {
    content = (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={sticker.imageUrl}
        alt={sticker.stickerId}
        referrerPolicy="no-referrer"
        draggable={false}
        className="pointer-events-none h-full w-full object-contain"
        style={{ filter: DIE_CUT_FILTER }}
      />
    );
  } else {
    const catalogItem = getStickerById(sticker.stickerId);
    const pkmnId = sticker.pokemonId ?? catalogItem?.pokemonId;
    if (typeof pkmnId === "number") {
      content = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={getPokemonArtworkUrl(pkmnId)}
          alt={catalogItem?.label ?? `Pokémon #${pkmnId}`}
          draggable={false}
          className="pointer-events-none h-full w-full object-contain"
          style={{ filter: DIE_CUT_FILTER }}
        />
      );
    } else if (catalogItem?.twemojiHex) {
      content = (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={getTwemojiUrl(catalogItem.twemojiHex)}
          alt={catalogItem.label}
          draggable={false}
          className="pointer-events-none h-full w-full object-contain"
          style={{ filter: DIE_CUT_FILTER }}
        />
      );
    } else {
      const privateImgUrl = getPrivateStickerImageUrl(catalogItem);
      if (privateImgUrl && failedPrivateUrl !== privateImgUrl) {
        content = (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={privateImgUrl}
            alt={catalogItem?.label ?? sticker.stickerId}
            draggable={false}
            onError={() => setFailedPrivateUrl(privateImgUrl)}
            className="pointer-events-none h-full w-full object-contain"
            style={{ filter: DIE_CUT_FILTER }}
          />
        );
      } else {
        const svgMarkup = renderStickerSvgMarkup(sticker.stickerId);
        if (svgMarkup) {
          content = (
            <div
              className="pointer-events-none h-full w-full [&>svg]:h-full [&>svg]:w-full"
              style={{ filter: DIE_CUT_FILTER }}
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          );
        }
      }
    }
  }

  if (!content) return null;

  return (
    <div
      className="pointer-events-none h-full w-full"
      style={flipTransform ? { transform: flipTransform } : undefined}
    >
      {content}
    </div>
  );
}

export function StickerOverlay({ stickers, surface }: StickerOverlayProps) {
  if (!stickers || stickers.length === 0) return null;
  const matching = stickers.filter((s) => s.surface === surface);
  if (matching.length === 0) return null;

  return (
    <div
      data-sticker-overlay={surface}
      className="pointer-events-none absolute inset-0 z-25 overflow-hidden rounded-[18px]"
    >
      {matching.map((s) => (
        <div
          key={s.id}
          data-viewer-sticker={s.stickerId}
          style={{
            position: "absolute",
            left: `${(s.x / CARD_VIEWBOX_WIDTH) * 100}%`,
            top: `${(s.y / CARD_VIEWBOX_HEIGHT) * 100}%`,
            width: `${22 * s.scale}%`,
            aspectRatio: "1 / 1",
            transform: `translate(-50%, -50%) rotate(${s.rotation}deg)`,
          }}
        >
          <StickerGraphic sticker={s} />
        </div>
      ))}
    </div>
  );
}
