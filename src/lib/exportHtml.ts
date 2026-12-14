import type { CardTheme } from "@/themes/types";
import {
  buildWaxSealAppearance,
  resolveEnvelopeSpec,
  resolveWaxSealGlyph,
} from "@/lib/envelopes";
import { parseAspectRatio } from "@/lib/themes";
import {
  DEFAULT_MUSIC_TRACK_ID,
  getDefaultPlaybackForTrack,
  getMusicTrackById,
  type CustomAudioSnippetInput,
} from "./music";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  CUSTOM_HANDWRITING_FONT_FAMILY,
  buildCoverImageFilterCss,
  buildCoverImageTransformCss,
  getCardFontStack,
  getCardTypographySizes,
  getCoverTextGlassCss,
  isLightHexColor,
  resolveCardFontSizePt,
  type CardPayload,
  type InkStroke,
  type PlacedSticker,
  type StickerSurface,
} from "./cardState";
import {
  DIE_CUT_FILTER,
  getPokemonArtworkUrl,
  getStickerById,
  renderStickerSvgMarkup,
} from "./stickers";
import {
  estimateStrokeLength,
  getStrokeOpacity,
  strokeToCenterlinePath,
  strokeToSvgPath,
} from "./ink";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeFileSlug(recipient: string): string {
  const cleaned = recipient
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "keepsake";
}

function renderStaticStickersHtml(
  stickers: PlacedSticker[] | undefined,
  surface: StickerSurface,
): string {
  if (!stickers || stickers.length === 0) return "";
  const list = stickers.filter((s) => s.surface === surface);
  if (list.length === 0) return "";

  const nodes = list
    .map((s) => {
      const left = ((s.x / CARD_VIEWBOX_WIDTH) * 100).toFixed(2);
      const top = ((s.y / CARD_VIEWBOX_HEIGHT) * 100).toFixed(2);
      const width = (22 * s.scale).toFixed(2);
      const rot = Math.round(s.rotation);
      const flipTransform =
        s.flipX || s.flipY
          ? ` scale(${s.flipX ? -1 : 1},${s.flipY ? -1 : 1})`
          : "";
      let inner = "";
      if (s.customDataUrl && s.customDataUrl.startsWith("data:image/")) {
        inner = `<img src="${escapeHtml(s.customDataUrl)}" alt="" style="width:100%;height:100%;object-fit:contain;filter:${DIE_CUT_FILTER};" />`;
      } else {
        const pkmnId = s.pokemonId ?? getStickerById(s.stickerId)?.pokemonId;
        if (typeof pkmnId === "number") {
          inner = `<img src="${escapeHtml(
            getPokemonArtworkUrl(pkmnId)
          )}" alt="" style="width:100%;height:100%;object-fit:contain;filter:${DIE_CUT_FILTER};" />`;
        } else {
          const svg = renderStickerSvgMarkup(s.stickerId);
          if (svg) {
            inner = `<div style="width:100%;height:100%;filter:${DIE_CUT_FILTER};">${svg}</div>`;
          }
        }
      }
      if (!inner) return "";
      return `<div style="position:absolute;left:${left}%;top:${top}%;width:${width}%;aspect-ratio:1/1;transform:translate(-50%,-50%) rotate(${rot}deg)${flipTransform};pointer-events:none;">${inner}</div>`;
    })
    .join("");

  return `<div style="position:absolute;inset:0;z-index:8;pointer-events:none;overflow:hidden;border-radius:18px;">${nodes}</div>`;
}

function buildAnimatedInkSvg(
  strokes: InkStroke[],
  prefix: string,
  initialDelaySec: number
): string {
  if (strokes.length === 0) return "";
  let cursor = initialDelaySec;
  const defs: string[] = [];
  const paths: string[] = [];

  strokes.forEach((stroke, idx) => {
    const fillD = strokeToSvgPath(stroke);
    const centerD = strokeToCenterlinePath(stroke);
    const len = Math.max(12, Math.ceil(estimateStrokeLength(stroke)));
    const duration = Math.min(1.15, Math.max(0.18, len / 220));
    const delay = cursor;
    cursor += duration * 0.82 + 0.05;

    const clipId = `${prefix}-clip-${idx}`;
    const clipWidth = Math.max(18, stroke.size * 2.8).toFixed(1);

    defs.push(
      `<clipPath id="${clipId}"><path class="ink-reveal" d="${centerD}" fill="none" stroke="#000" stroke-width="${clipWidth}" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100" data-delay="${delay.toFixed(
        2
      )}" data-dur="${duration.toFixed(2)}" /></clipPath>`
    );
    paths.push(
      `<path d="${fillD}" fill="${escapeHtml(
        stroke.color
      )}" fill-opacity="${getStrokeOpacity(stroke.tool)}" clip-path="url(#${clipId})" />`
    );
  });

  return `<svg viewBox="0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}" class="ink-svg">${
    `<defs>${defs.join("")}</defs>${paths.join("")}`
  }</svg>`;
}

export interface ExportHtmlAudioOptions {
  embeddedAudioDataUrl?: string | null;
  customAudio?: CustomAudioSnippetInput | null;
}

interface ExportTrackConfig {
  mode: "embedded" | "youtube" | "synth" | "none";
  id: string;
  title: string;
  dataUrl?: string;
  videoId?: string;
  startSec?: number;
  endSec?: number;
  loopMode?: "bgm" | "loop" | "once";
  loopStartSec?: number;
}

function resolveExportTrackConfig(
  payload: CardPayload,
  audioOptions?: ExportHtmlAudioOptions,
): ExportTrackConfig {
  const customAudio = audioOptions?.customAudio;
  if (customAudio?.dataUrl && customAudio.dataUrl.startsWith("data:audio/")) {
    const startSec = Math.max(0, Math.floor(customAudio.startSec ?? 0));
    const dur = Math.max(3, Math.floor(customAudio.durationSec ?? 15));
    return {
      mode: "embedded",
      id: "custom-upload",
      title: customAudio.name.replace(/\.[^.]+$/, "") || "Custom Audio",
      dataUrl: customAudio.dataUrl,
      startSec,
      endSec: startSec + dur,
      loopMode: "loop",
      loopStartSec: startSec,
    };
  }

  const selectedTrack = getMusicTrackById(
    payload.musicTrackId ?? DEFAULT_MUSIC_TRACK_ID,
  );
  if (selectedTrack.id === "none" || selectedTrack.source === "none") {
    return { mode: "none", id: "none", title: "No Background Music" };
  }

  const playback =
    payload.musicPlayback ??
    getDefaultPlaybackForTrack(selectedTrack, payload.customYoutube);
  const startSec = Math.max(0, Math.floor(playback.startSec ?? 0));
  const endSec =
    typeof playback.endSec === "number" && playback.endSec > startSec + 1
      ? Math.floor(playback.endSec)
      : undefined;
  const loopMode = playback.loopMode ?? (selectedTrack.isGameOst ? "bgm" : "loop");
  const loopStartSec =
    typeof playback.loopStartSec === "number"
      ? Math.max(0, Math.floor(playback.loopStartSec))
      : startSec;

  if (selectedTrack.source === "mp3") {
    const embedded = audioOptions?.embeddedAudioDataUrl;
    if (embedded && embedded.startsWith("data:audio/")) {
      return {
        mode: "embedded",
        id: selectedTrack.id,
        title: selectedTrack.title,
        dataUrl: embedded,
        startSec,
        ...(endSec !== undefined ? { endSec } : {}),
        loopMode,
        loopStartSec,
      };
    }
    return {
      mode: "synth",
      id: selectedTrack.id,
      title: selectedTrack.title,
    };
  }

  const videoId =
    selectedTrack.id === "yt-custom"
      ? payload.customYoutube?.videoId
      : selectedTrack.youtubeId;
  const title =
    selectedTrack.id === "yt-custom" && payload.customYoutube?.title?.trim()
      ? payload.customYoutube.title.trim()
      : selectedTrack.title;

  if (videoId) {
    return {
      mode: "youtube",
      id: selectedTrack.id,
      title,
      videoId,
      startSec,
      ...(endSec !== undefined ? { endSec } : {}),
      loopMode,
      loopStartSec,
    };
  }

  return { mode: "none", id: "none", title: "No Background Music" };
}

export function buildOfflineHtmlString(
  payload: CardPayload,
  theme: CardTheme,
  litBulbIds?: string[],
  audioOptions?: ExportHtmlAudioOptions,
): string {
  const customCoverFilter = payload.customCoverDataUrl
    ? buildCoverImageFilterCss(payload.coverAdjustments)
    : undefined;
  const customCoverTransform = payload.customCoverDataUrl
    ? buildCoverImageTransformCss(payload.coverAdjustments)
    : undefined;
  const customCoverImgStyle = [
    "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;",
    customCoverFilter ? `filter:${escapeHtml(customCoverFilter)};` : "",
    customCoverTransform ? `transform:${escapeHtml(customCoverTransform)};` : "",
  ].join("");
  const coverBaseMarkup =
    payload.customCoverDataUrl && payload.customCoverDataUrl.startsWith("data:image/")
      ? `<img src="${escapeHtml(
          payload.customCoverDataUrl
        )}" alt="" style="${customCoverImgStyle}" />`
      : theme.renderCoverBaseSvg();
  const backCoverSvg = theme.renderBackCoverSvg();
  const motifSvg = theme.renderInsideRightMotifSvg();
  const aspect = parseAspectRatio(theme.aspectRatio);
  const cardFontStack = getCardFontStack(payload.fontFamily);
  const hasManualBulbs = Boolean(payload.customBulbs && payload.customBulbs.length > 0);
  const activeBulbs = hasManualBulbs
    ? payload.customBulbs!
    : payload.customCoverDataUrl
      ? []
      : theme.bulbs;
  const litSet = new Set(litBulbIds ?? activeBulbs.map((b) => b.id));

  const interactiveBulbsSvg = activeBulbs
    .map((b, idx) => {
      const isLit = litSet.has(b.id);
      return `<g class="bulb-hit" data-idx="${idx}" data-lit="${
        isLit ? "1" : "0"
      }" transform="rotate(${b.angle} ${b.cx} ${b.cy})" style="cursor:pointer">
        <circle cx="${b.cx}" cy="${b.cy + 7}" r="16" fill="transparent" />
        <circle class="bulb-halo" cx="${b.cx}" cy="${b.cy + 8}" r="14" fill="${
          b.glowColor
        }" opacity="${isLit ? "0.35" : "0"}" />
        <rect x="${b.cx - 3.1}" y="${b.cy - 2}" width="6.2" height="5.2" rx="1.2" fill="#334155" />
        <ellipse class="bulb-glass" cx="${b.cx}" cy="${b.cy + 7.6}" rx="5.2" ry="7.6" fill="${
          b.color
        }" opacity="${isLit ? "1" : "0.35"}" style="filter:${
          isLit ? `drop-shadow(0 0 8px ${b.glowColor})` : "none"
        }" />
        <ellipse cx="${b.cx - 1.5}" cy="${b.cy + 5.6}" rx="1.5" ry="3" fill="#FFFFFF" opacity="${
          isLit ? "0.72" : "0.25"
        }" />
      </g>`;
    })
    .join("");

  const leftInkSvg = buildAnimatedInkSvg(payload.leftStrokes, "left", 0.12);
  const rightInkSvg = buildAnimatedInkSvg(
    payload.rightStrokes,
    "right",
    payload.leftStrokes.length > 0 ? 0.55 : 0.15
  );

  const recipientHtml = payload.recipient.trim()
    ? `<p class="recipient-tag">Dear ${escapeHtml(payload.recipient.trim())},</p>`
    : "";
  const coverRecipientHtml = payload.recipient.trim()
    ? `<div class="cover-recipient"><span class="${
        payload.customCoverDataUrl ? "cover-recipient-pill" : ""
      }">For ${escapeHtml(payload.recipient.trim())}</span></div>`
    : "";
  const coverTextObj = payload.coverText?.text?.trim() ? payload.coverText : null;
  const coverTextHtml = coverTextObj
    ? `<div style="position:absolute;left:6%;right:6%;top:${Math.max(
        12,
        Math.min(90, coverTextObj.yPct ?? 78)
      )}%;transform:translateY(-50%);z-index:20;display:flex;justify-content:center;text-align:center;pointer-events:none;"><span style="font-family:${cardFontStack};color:${escapeHtml(
        coverTextObj.color ?? "#FFFFFF"
      )};font-size:${((coverTextObj.fontSizePt ?? 20) * 0.34).toFixed(
        2
      )}cqw;line-height:1.2;white-space:pre-line;word-break:break-word;${(() => {
        if (coverTextObj.backdrop === "glass") {
          const glass = getCoverTextGlassCss(coverTextObj.color);
          return `border-radius:16px;padding:6px 14px;background:${glass.background};border:${glass.border};backdrop-filter:${glass.backdropFilter};-webkit-backdrop-filter:${glass.backdropFilter};box-shadow:${glass.boxShadow};text-shadow:${glass.textShadow};`;
        }
        return coverTextObj.backdrop !== "none"
          ? "text-shadow:0 2px 10px rgba(0,0,0,0.55);"
          : "";
      })()}">${escapeHtml(coverTextObj.text)}</span></div>`
    : "";
  const headlineHtml = payload.greetingHeadline.trim()
    ? `<h2 class="headline">${escapeHtml(payload.greetingHeadline)}</h2>`
    : "";
  const bodyHtml = escapeHtml(payload.greetingBody).replace(/\n/g, "<br/>");
  const signatureHtml = payload.signature.trim()
    ? `<p class="signature">${escapeHtml(payload.signature).replace(/\n/g, "<br/>")}</p>`
    : "";
  const hasLeftNote = Boolean(payload.leftNote?.trim());
  const leftNoteHtml = hasLeftNote
    ? `<div class="left-note-wrap"><p class="left-note">${escapeHtml(
        payload.leftNote ?? ""
      ).replace(/\n/g, "<br/>")}</p></div>`
    : "";
  const resolvedFontPt = resolveCardFontSizePt(payload);
  const typo = getCardTypographySizes(
    resolvedFontPt,
    payload.textFieldSizesPt,
  );
  const safeCustomTtf =
    payload.customFont?.ttfBase64 && /^[A-Za-z0-9+/=]+$/.test(payload.customFont.ttfBase64)
      ? payload.customFont.ttfBase64
      : "";
  const customFontFaceCss = safeCustomTtf
    ? `@font-face { font-family: "${CUSTOM_HANDWRITING_FONT_FAMILY}"; src: url("data:font/ttf;base64,${safeCustomTtf}") format("truetype"); font-display: swap; }\n  `
    : "";

  const docTitle = payload.recipient.trim()
    ? `Greeting Card for ${escapeHtml(payload.recipient.trim())}`
    : "Postd — Digital Keepsake";
  const exportTrack = resolveExportTrackConfig(payload, audioOptions);
  const trackJson = JSON.stringify(exportTrack).replace(/</g, "\\u003c");
  const env = resolveEnvelopeSpec(
    theme,
    payload.envelopeThemeId,
    payload.envelopeColorHex,
    payload.waxSealColorHex,
  );
  const waxAppearance = buildWaxSealAppearance(env.sealHex);
  const waxGlyphHtml = escapeHtml(
    resolveWaxSealGlyph(payload.waxSealIcon, payload.recipient),
  );
  const safeTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : null;
  const envRecipientHtml = payload.recipient.trim()
    ? `For ${escapeHtml(payload.recipient.trim())}`
    : "For Someone Special";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${docTitle}</title>
<style>
  ${customFontFaceCss}* { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", Roboto, sans-serif;
    background: ${theme.palette.backdropGradient};
    color: #1f2328;
    user-select: none;
    -webkit-user-select: none;
  }
  #snow {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 1;
  }
  .topdown-key {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 0;
    background:
      radial-gradient(ellipse 80% 55% at 50% -10%, rgba(255, 244, 214, 0.11) 0%, rgba(147, 197, 253, 0.04) 42%, transparent 74%);
  }
  .snow-horizon {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: 18vh;
    min-height: 110px;
    pointer-events: none;
    z-index: 0;
  }
  .stage-wrap {
    position: relative;
    z-index: 2;
    width: 100%;
    height: calc(100dvh - 120px);
    display: flex;
    align-items: center;
    justify-content: center;
    perspective: 1800px;
    touch-action: pan-y;
    cursor: grab;
  }
  .stage-wrap:active { cursor: grabbing; }
  .stage-wrap.is-zoomed,
  .stage-wrap.is-zoomed:active { cursor: move; touch-action: none; }
  .orbit-wrap {
    position: relative;
    width: 0;
    transform-style: preserve-3d;
    will-change: transform;
  }
  .spine-assembly {
    position: relative;
    width: 0;
    transform-style: preserve-3d;
    will-change: transform;
  }
  .half-leaf {
    position: absolute;
    top: 0;
    transform-style: preserve-3d;
    will-change: transform;
  }
  .half-left { right: 0; transform-origin: right center; }
  .half-right { left: 0; transform-origin: left center; }
  .panel {
    position: absolute;
    inset: 0;
    border-radius: 18px;
    overflow: hidden;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
    background: ${theme.palette.paperInnerBg};
  }
  .panel-inside-left {
    border-radius: 18px 0 0 18px;
    container-type: inline-size;
  }
  .panel-inside-right {
    border-radius: 0 18px 18px 0;
    container-type: inline-size;
  }
  .left-note-wrap {
    position: absolute;
    inset: 0;
    z-index: 2;
    padding: 12cqw 8.5cqw 7cqw;
    pointer-events: none;
    overflow: hidden;
  }
  .left-note {
    margin: 0;
    font-family: ${cardFontStack};
    font-size: ${typo.leftNote};
    line-height: 1.6;
    text-align: ${payload.leftNoteAlign === "center" ? "center" : "left"};
    color: ${safeTextColor ?? "rgba(62, 48, 38, 0.92)"};
    word-break: break-word;
  }
  .panel-front, .panel-back {
    background: ${theme.palette.paperBg};
  }
  .unified-card-shadow {
    position: absolute;
    left: 0;
    top: 0;
    border-radius: 24px;
    pointer-events: none;
    background: rgba(5, 9, 18, 0.44);
    box-shadow: 0 18px 46px rgba(5, 9, 18, 0.42);
    filter: blur(20px);
  }
  .spine-crease-left {
    position: absolute;
    top: 0; bottom: 0; right: 0; width: 38px;
    pointer-events: none;
    background: linear-gradient(to left, rgba(48, 34, 22, 0.75) 0%, rgba(48, 34, 22, 0.2) 38%, transparent 100%);
  }
  .spine-crease-right {
    position: absolute;
    top: 0; bottom: 0; left: 0; width: 38px;
    pointer-events: none;
    background: linear-gradient(to right, rgba(48, 34, 22, 0.75) 0%, rgba(48, 34, 22, 0.2) 38%, transparent 100%);
  }
  .panel-front svg, .panel-back svg, .ink-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  .face-front {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transform: translateZ(0.6px);
  }
  .face-back {
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
    transform: rotateY(180deg) translateZ(0.6px);
  }
  .wax-seal {
    position: absolute;
    top: 50%;
    right: 12px;
    transform: translateY(-50%);
    z-index: 40;
    display: flex;
    flex-direction: row-reverse;
    align-items: center;
    gap: 6px;
    border: 0;
    background: transparent;
    padding: 0;
    cursor: pointer;
    transition: opacity 700ms ease, transform 220ms ease;
  }
  .wax-seal.faded {
    opacity: 0;
  }
  .stage-wrap:hover .wax-seal.faded,
  .wax-seal.faded:focus-visible {
    opacity: 1;
  }
  .wax-seal.hidden {
    opacity: 0;
    transform: translateY(-50%) scale(0.6);
    pointer-events: none;
  }
  .wax-circle {
    width: 36px;
    height: 36px;
    border-radius: 999px;
    border: 2px solid ${escapeHtml(waxAppearance.borderColor)};
    background: ${escapeHtml(waxAppearance.background)};
    color: ${escapeHtml(waxAppearance.textColor)};
    font-size: 13px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.42);
  }
  .wax-pill {
    border-radius: 999px;
    padding: 4px 10px;
    background: rgba(255, 255, 255, 0.9);
    color: #262626;
    font-size: 11px;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.25);
  }
  .postcard-mark {
    position: absolute;
    top: 20px;
    left: 20px;
    border: 1px dashed rgba(182, 139, 66, 0.45);
    border-radius: 6px;
    padding: 4px 8px;
    font-family: "New York", Georgia, serif;
    font-size: 8px;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #7C6552;
    opacity: 0.36;
    pointer-events: none;
  }
  .cover-recipient {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 6.8%;
    z-index: 20;
    text-align: center;
    font-family: "New York", Georgia, serif;
    font-size: 3.3cqw;
    font-weight: 500;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: ${
      isLightHexColor(theme.palette.paperBg)
        ? theme.palette.inkPrimary
        : "rgba(255, 255, 255, 0.92)"
    };
    ${
      isLightHexColor(theme.palette.paperBg)
        ? "opacity: 0.88;"
        : "text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);"
    }
    pointer-events: none;
  }
  .cover-recipient-pill {
    display: inline-block;
    border-radius: 999px;
    background: rgba(0, 0, 0, 0.35);
    padding: 2px 10px;
    color: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }
  .sheen {
    position: absolute;
    inset: 0;
    pointer-events: none;
    mix-blend-mode: soft-light;
    opacity: 0.25;
    transition: opacity 0.25s ease;
  }
  .inner-frame {
    position: absolute;
    inset: 14px;
    border-radius: 12px;
    border: 1px solid rgba(182, 139, 66, 0.25);
    pointer-events: none;
  }
  .right-content {
    position: relative;
    z-index: 2;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 6.5cqw 7.5cqw;
    text-align: center;
  }
  .motif { width: 76%; max-width: 240px; }
  .motif svg { width: 100%; height: auto; }
  .greeting-block {
    width: 100%;
    max-width: 82%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2.2cqw;
    font-family: ${cardFontStack};
  }
  .recipient-tag {
    margin: 0;
    font-family: inherit;
    font-size: ${typo.recipient};
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: ${safeTextColor ?? "#7C6552"};
    ${safeTextColor ? "opacity: 0.82;" : ""}
  }
  .headline {
    margin: 0;
    font-family: inherit;
    font-size: ${typo.headline};
    font-weight: 400;
    color: ${safeTextColor ?? theme.palette.inkPrimary};
  }
  .body-copy {
    margin: 0;
    font-family: inherit;
    font-size: ${typo.body};
    line-height: 1.58;
    color: ${safeTextColor ?? "rgba(74, 59, 49, 0.92)"};
  }
  .signature {
    margin: 2px 0 0;
    font-family: inherit;
    font-size: ${typo.signature};
    font-style: italic;
    color: ${safeTextColor ?? "#6B5443"};
    ${safeTextColor ? "opacity: 0.9;" : ""}
  }
  .ornament {
    display: flex;
    align-items: center;
    gap: 8px;
    opacity: 0.6;
    font-size: 10px;
    color: #B68B42;
  }
  .ornament span.line { width: 32px; height: 1px; background: #C29B52; }
  .dock-wrap {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 16px;
    z-index: 10;
    display: flex;
    justify-content: center;
    padding: 0 12px;
  }
  .dock {
    width: 100%;
    max-width: 520px;
    border-radius: 28px;
    border: 1px solid rgba(255, 255, 255, 0.28);
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(22px);
    -webkit-backdrop-filter: blur(22px);
    box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35);
    padding: 10px 16px;
  }
  input[type=range].fold-range {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 22px;
    background: transparent;
    cursor: pointer;
    margin: 0 0 4px;
  }
  input[type=range].fold-range::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 999px;
    background: rgba(120, 120, 128, 0.26);
  }
  input[type=range].fold-range::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 20px;
    height: 20px;
    margin-top: -7px;
    border-radius: 999px;
    background: #ffffff;
    border: 0.5px solid rgba(0, 0, 0, 0.16);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.28);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding-top: 8px;
    border-top: 1px solid rgba(0, 0, 0, 0.08);
  }
  .pill-btn {
    border: 0;
    border-radius: 999px;
    padding: 8px 12px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    background: transparent;
    color: #262626;
  }
  .pill-btn:hover { background: rgba(0, 0, 0, 0.06); }
  .pill-btn.primary { background: #171717; color: #ffffff; }
  .pill-btn.active { background: rgba(245, 158, 11, 0.22); color: #92400e; }
  :focus-visible { outline: 2px solid #f59e0b; outline-offset: 2px; }
  input[type=range].fold-range:focus-visible { outline: 2px solid #f59e0b; outline-offset: 4px; border-radius: 9999px; }
  .zoom-hint {
    position: fixed;
    left: 50%;
    bottom: 104px;
    transform: translateX(-50%);
    z-index: 9;
    pointer-events: none;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(23, 23, 23, 0.85);
    color: #ffffff;
    font-size: 11px;
    font-weight: 500;
    padding: 5px 12px;
    white-space: nowrap;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    box-shadow: 0 8px 20px rgba(0, 0, 0, 0.28);
  }
  .env-stage {
    position: relative;
    z-index: 3;
    width: 100%;
    height: calc(100dvh - 120px);
    display: flex;
    align-items: center;
    justify-content: center;
    perspective: 1800px;
  }
  .env-wrap {
    position: relative;
    transform-style: preserve-3d;
    cursor: pointer;
    transition: opacity 280ms ease, transform 280ms ease;
  }
  .env-back {
    position: absolute;
    inset: 0;
    border-radius: 18px;
    background: ${escapeHtml(env.colorHex)};
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.14), 0 16px 32px -8px rgba(0, 0, 0, 0.34), 0 36px 64px -16px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.45);
    overflow: hidden;
  }
  .env-liner {
    position: absolute;
    inset: 10px;
    border-radius: 12px;
    background: #FAF4E6;
    background-image: radial-gradient(#D4AF37 1.2px, transparent 1.2px);
    background-size: 20px 20px;
  }
  .env-peek {
    position: absolute;
    z-index: 2;
    border-radius: 14px;
    overflow: hidden;
    transform: translateY(4px) rotate(-90deg) scale(0.96);
    transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    pointer-events: none;
  }
  .env-wrap.opening .env-peek {
    transform: translateY(-64%) rotate(-90deg) scale(0.99);
    z-index: 6;
  }
  .env-wrap.turning .env-peek {
    transform: translateY(0) rotate(0deg) scale(1);
    z-index: 6;
  }
  .env-wrap.turning .env-back,
  .env-wrap.turning .env-pocket,
  .env-wrap.turning .env-flap {
    opacity: 0;
    transform: translateY(84px) scale(0.94);
    transition: opacity 380ms ease, transform 380ms ease;
  }
  .env-pocket {
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: 18px;
    overflow: hidden;
    transform: translateZ(4px);
    pointer-events: none;
  }
  .env-pocket-label {
    position: absolute;
    left: 24px;
    right: 24px;
    bottom: 28px;
    text-align: center;
    color: ${escapeHtml(env.textColorHex)};
  }
  .env-flap {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 52%;
    z-index: 4;
    transform-origin: top center;
    transform-style: preserve-3d;
    transition: transform 480ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  .env-wrap.opening .env-flap {
    transform: rotateX(172deg);
    z-index: 1;
  }
  .env-flap-front, .env-flap-back {
    position: absolute;
    inset: 0;
    backface-visibility: hidden;
    -webkit-backface-visibility: hidden;
  }
  .env-flap-front { transform: translateZ(5px); }
  .env-flap-back {
    transform: rotateX(180deg) translateZ(5px);
    background: #FAF4E6;
    background-image: radial-gradient(#D4AF37 1.2px, transparent 1.2px);
    background-size: 20px 20px;
    clip-path: polygon(0 0, 100% 0, 50% 100%);
    border-top-left-radius: 18px;
    border-top-right-radius: 18px;
  }
  .env-seal-btn {
    position: absolute;
    bottom: 0;
    left: 50%;
    transform: translate(-50%, 34%);
    border: 0;
    background: transparent;
    padding: 0;
    cursor: pointer;
  }
  .music-pill-wrap {
    position: fixed;
    top: 16px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 25;
  }
  .music-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    border-radius: 999px;
    border: 1px solid rgba(0, 0, 0, 0.1);
    background: rgba(255, 255, 255, 0.8);
    backdrop-filter: blur(18px);
    -webkit-backdrop-filter: blur(18px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
    padding: 6px 14px;
    font-size: 12px;
    font-weight: 600;
    color: #171717;
    cursor: pointer;
  }
  .music-pill .badge {
    width: 20px;
    height: 20px;
    border-radius: 999px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: rgba(0, 0, 0, 0.08);
    font-size: 11px;
  }
  .music-pill.playing .badge {
    background: #b91c1c;
    color: #ffffff;
  }
  .is-hidden { display: none !important; }
  @keyframes ink-draw { to { stroke-dashoffset: 0; } }
  @media (prefers-reduced-motion: reduce) {
    #snow { display: none; }
    .ink-reveal { stroke-dashoffset: 0 !important; animation: none !important; }
  }
</style>
</head>
<body>
<div class="topdown-key" aria-hidden="true"></div>
<svg class="snow-horizon" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
  <path d="M0 124 Q320 48 720 112 T1440 94 L1440 220 L0 220 Z" fill="rgba(226, 236, 248, 0.07)" />
  <path d="M0 156 Q420 96 860 154 T1440 132 L1440 220 L0 220 Z" fill="rgba(250, 246, 238, 0.11)" />
</svg>
<canvas id="snow" aria-hidden="true"></canvas>
${
  exportTrack.mode !== "none"
    ? `<div class="music-pill-wrap"><button type="button" class="music-pill" id="musicPill"><span class="badge">♪</span><span>${escapeHtml(
        exportTrack.title
      )}</span></button></div>`
    : ""
}

<div class="env-stage" id="envStage">
  <div class="env-wrap" id="envWrap">
    <div class="env-back"><div class="env-liner"></div></div>
    <div class="env-peek">${coverBaseMarkup}</div>
    <div class="env-pocket">
      <svg id="envPocketSvg" viewBox="0 0 420 580" style="width:100%;height:100%" preserveAspectRatio="none">
        <polygon points="0,0 226,302 0,580" fill="${escapeHtml(env.colorHex)}" />
        <polygon points="420,0 194,302 420,580" fill="${escapeHtml(env.colorHex)}" />
        <polygon points="0,580 210,244 420,580" fill="${escapeHtml(env.flapColorHex)}" />
        <polyline points="0,580 210,244 420,580" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.4" />
      </svg>
      <div class="env-pocket-label">
        <div style="font-size:10px;letter-spacing:0.24em;text-transform:uppercase;opacity:0.75;">✦ Special Delivery ✦</div>
        <div style="font-family:'New York',Georgia,serif;font-size:18px;margin:4px 0;">${envRecipientHtml}</div>
        <div style="font-size:10px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.7;">Tap wax seal to open</div>
      </div>
    </div>
    <div class="env-flap">
      <div class="env-flap-front">
        <svg viewBox="0 0 420 302" style="width:100%;height:100%" preserveAspectRatio="none">
          <path d="M 0 18 Q 0 0 18 0 L 402 0 Q 420 0 420 18 L 226 292 Q 210 304 194 292 Z" fill="${escapeHtml(env.flapColorHex)}" />
          <path d="M 14 10 L 210 284 L 406 10" fill="none" stroke="#E2C378" stroke-width="1.2" stroke-dasharray="3 4" opacity="0.55" />
        </svg>
        <button type="button" class="env-seal-btn" id="envSealBtn" aria-label="Break wax seal and open envelope">
          <span class="wax-circle" style="width:44px;height:44px;font-size:15px;">${waxGlyphHtml}</span>
        </button>
      </div>
      <div class="env-flap-back"></div>
    </div>
  </div>
</div>

<div class="stage-wrap is-hidden" id="stageWrap">
  <div class="orbit-wrap" id="orbitWrap">
    <div class="unified-card-shadow" id="unifiedShadow"></div>
    <div class="spine-assembly" id="spineAssembly">
      <div class="half-leaf half-left" id="leftHalf">
        <div class="panel panel-inside-left face-front">
          <div class="inner-frame"></div>
          ${hasLeftNote ? "" : '<div class="postcard-mark">✦ Sent With Warmth</div>'}
          ${leftNoteHtml}
          ${leftInkSvg}
          ${renderStaticStickersHtml(payload.stickers, "left")}
          <div class="spine-crease-left" id="creaseLeft"></div>
        </div>
        <div class="panel panel-front face-back" style="overflow:visible">
          <div style="position:relative;width:100%;height:100%;border-radius:18px;overflow:hidden;container-type:inline-size;">
            ${coverBaseMarkup}
            <svg viewBox="0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}">${interactiveBulbsSvg}</svg>
            ${renderStaticStickersHtml(payload.stickers, "front")}
            ${coverTextHtml}
            ${coverRecipientHtml}
            <div class="sheen" id="sheen"></div>
          </div>
          <button type="button" class="wax-seal" id="waxSeal" aria-label="Unseal and open greeting card">
            <span class="wax-circle">${waxGlyphHtml}</span>
            <span class="wax-pill">Open</span>
          </button>
        </div>
      </div>

      <div class="half-leaf half-right" id="rightHalf">
        <div class="panel panel-inside-right face-front">
          <div class="inner-frame"></div>
          <div class="right-content">
            <div class="motif">${motifSvg}</div>
            <div class="greeting-block">
              ${recipientHtml}
              ${headlineHtml}
              <p class="body-copy">${bodyHtml}</p>
              ${signatureHtml}
            </div>
            <div class="ornament"><span class="line"></span><span>✦</span><span class="line"></span></div>
          </div>
          ${rightInkSvg}
          ${renderStaticStickersHtml(payload.stickers, "right")}
          <div class="spine-crease-right" id="creaseRight"></div>
        </div>
        <div class="panel panel-back face-back">
          ${backCoverSvg}
          ${renderStaticStickersHtml(payload.stickers, "back")}
        </div>
      </div>
    </div>
  </div>
</div>

<div class="zoom-hint is-hidden" id="zoomHint" role="status" aria-live="polite">Drag to pan · Double-click or press 0 to reset</div>
<div class="dock-wrap">
  <div class="dock">
    <input type="range" min="0" max="180" step="1" value="0" id="foldSlider" class="fold-range is-hidden" aria-label="Open or close card" />
    <div class="actions">
      <button type="button" class="pill-btn primary" id="toggleBtn">Open Envelope</button>
      <button type="button" class="pill-btn is-hidden" id="envBtn">Envelope</button>
      <button type="button" class="pill-btn is-hidden" id="replayBtn">Replay</button>
      <button type="button" class="pill-btn is-hidden" id="zoomBtn" aria-pressed="false" aria-label="Zoom in on card inside pages">Zoom</button>
      <button type="button" class="pill-btn" id="soundBtn">Sound: On</button>
    </div>
  </div>
</div>

<script>
(function(){
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var ASPECT = ${aspect.toFixed(4)};
  var envStage = document.getElementById("envStage");
  var envWrap = document.getElementById("envWrap");
  var envSealBtn = document.getElementById("envSealBtn");
  var envBtn = document.getElementById("envBtn");
  var stageWrap = document.getElementById("stageWrap");
  var orbitWrap = document.getElementById("orbitWrap");
  var spineAssembly = document.getElementById("spineAssembly");
  var leftHalf = document.getElementById("leftHalf");
  var rightHalf = document.getElementById("rightHalf");
  var waxSeal = document.getElementById("waxSeal");
  var sheen = document.getElementById("sheen");
  var foldSlider = document.getElementById("foldSlider");
  var toggleBtn = document.getElementById("toggleBtn");
  var replayBtn = document.getElementById("replayBtn");
  var zoomBtn = document.getElementById("zoomBtn");
  var zoomHint = document.getElementById("zoomHint");
  var soundBtn = document.getElementById("soundBtn");

  var inEnvelope = true, envOpening = false;
  var targetAngle = 0, currentAngle = 0, velocity = 0;
  var targetOrbitYaw = 0, targetOrbitPitch = 0, curOrbitYaw = 0, curOrbitPitch = 0;
  var zoomScale = 1, panX = 0, panY = 0, zoomHintDismissed = false;
  var sealFadeTimer = null;
  function scheduleSealFade() {
    if (sealFadeTimer) clearTimeout(sealFadeTimer);
    waxSeal.classList.remove("faded");
    if (targetAngle < 14) {
      sealFadeTimer = setTimeout(function() { waxSeal.classList.add("faded"); }, 3500);
    }
  }
  var soundOn = true, inkPlayed = false, isHovered = false;
  var panelW = 360, panelH = 497;
  var audioCtx = null;
  var masterOut = null;
  var TRACK = ${trackJson};
  var musicTimer = null;
  var embeddedAudio = null;
  var ytFrame = null;
  var ytPollTimer = null;
  var ytLastSeekAt = 0;
  var musicPlaying = false;
  var userPausedMusic = false;
  var musicPill = document.getElementById("musicPill");

  function getAudioOut() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
      var comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 3.5;
      var master = audioCtx.createGain();
      master.gain.value = 0.5;
      comp.connect(master);
      master.connect(audioCtx.destination);
      masterOut = comp;
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return masterOut;
  }

  function playNotes(notes) {
    if (!soundOn) return;
    try {
      var dest = getAudioOut();
      if (!dest) return;
      var base = audioCtx.currentTime;
      notes.forEach(function(freq, i) {
        var t = base + i * 0.072;
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.24, t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0005, t + 0.52);
        osc.connect(g); g.connect(dest);
        osc.start(t); osc.stop(t + 0.55);
      });
    } catch (e) {}
  }

  function midiHz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function scheduleLoopBar() {
    if (!TRACK || TRACK.id === "none") return 8;
    var dest = getAudioOut();
    if (!dest) return 8;
    // Gentle copyright-free offline acoustic warmth for offline keepsakes
    var chords = [
      [57, 64, 69, 72],
      [55, 62, 67, 71],
      [53, 60, 64, 69],
      [52, 59, 64, 67]
    ];
    var now = audioCtx.currentTime + 0.05;
    chords.forEach(function(chord, barIdx) {
      chord.forEach(function(midi, noteIdx) {
        var st = now + barIdx * 2.0 + noteIdx * 0.11;
        var dur = 1.9;
        var osc = audioCtx.createOscillator();
        var flt = audioCtx.createBiquadFilter();
        var g = audioCtx.createGain();
        flt.type = "lowpass";
        flt.frequency.setValueAtTime(1400, st);
        osc.type = "sine";
        osc.frequency.setValueAtTime(midiHz(midi), st);
        g.gain.setValueAtTime(0.0005, st);
        g.gain.linearRampToValueAtTime(0.065, st + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0005, st + dur);
        osc.connect(flt); flt.connect(g); g.connect(dest);
        osc.start(st); osc.stop(st + dur + 0.04);
      });
    });
    return 8.0;
  }

  function postYt(func, args) {
    if (!ytFrame || !ytFrame.contentWindow) return;
    ytFrame.contentWindow.postMessage(
      JSON.stringify({ event: "command", func: func, args: args || [] }),
      "*"
    );
  }

  window.addEventListener("message", function(ev) {
    if (TRACK.mode !== "youtube" || !musicPlaying) return;
    if (typeof ev.origin !== "string" || ev.origin.indexOf("youtube") === -1) return;
    try {
      var msg = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
      if (!msg || typeof msg !== "object") return;
      var info = msg.info;
      if (!info || typeof info.currentTime !== "number") return;
      var dur = typeof info.duration === "number" ? info.duration : 0;
      var startAt = typeof TRACK.startSec === "number" ? TRACK.startSec : 0;
      var naturalEnd = dur > 0 ? dur - 0.3 : Infinity;
      var endAt = typeof TRACK.endSec === "number" && TRACK.endSec > startAt + 1 ? Math.min(TRACK.endSec, naturalEnd) : naturalEnd;
      if (info.currentTime >= endAt || info.playerState === 0) {
        if (TRACK.loopMode === "once") {
          stopMusicLoop();
        } else {
          var nowMs = Date.now();
          if (nowMs - ytLastSeekAt > 900) {
            ytLastSeekAt = nowMs;
            var target = TRACK.loopMode === "bgm" && typeof TRACK.loopStartSec === "number" ? TRACK.loopStartSec : startAt;
            postYt("seekTo", [target, true]);
            postYt("playVideo");
          }
        }
      }
    } catch (e) {}
  });

  function stopMusicLoop() {
    if (musicTimer !== null) {
      clearInterval(musicTimer);
      musicTimer = null;
    }
    if (ytPollTimer !== null) {
      clearInterval(ytPollTimer);
      ytPollTimer = null;
    }
    if (embeddedAudio) {
      try { embeddedAudio.pause(); } catch (e) {}
    }
    if (ytFrame) {
      postYt("pauseVideo");
    }
    musicPlaying = false;
    if (musicPill) musicPill.classList.remove("playing");
  }

  function startMusicLoop() {
    if (!soundOn || !TRACK || TRACK.mode === "none") return;
    stopMusicLoop();
    musicPlaying = true;
    if (musicPill) musicPill.classList.add("playing");

    if (TRACK.mode === "embedded" && TRACK.dataUrl) {
      var startAt = typeof TRACK.startSec === "number" ? TRACK.startSec : 0;
      var loopAt = TRACK.loopMode === "bgm" && typeof TRACK.loopStartSec === "number" ? TRACK.loopStartSec : startAt;
      if (!embeddedAudio) {
        embeddedAudio = new Audio(TRACK.dataUrl);
        embeddedAudio.setAttribute("playsinline", "true");
        embeddedAudio.playsInline = true;
        embeddedAudio.addEventListener("loadedmetadata", function() {
          var d = isFinite(embeddedAudio.duration) ? embeddedAudio.duration : 0;
          if (d > 0 && startAt > 0) embeddedAudio.currentTime = Math.min(startAt, Math.max(0, d - 0.5));
        });
        embeddedAudio.addEventListener("timeupdate", function() {
          if (!musicPlaying || !embeddedAudio) return;
          var d = isFinite(embeddedAudio.duration) ? embeddedAudio.duration : 0;
          var natEnd = d > 0 ? d - 0.15 : Infinity;
          var endLimit = typeof TRACK.endSec === "number" && TRACK.endSec > startAt + 1 ? Math.min(TRACK.endSec, natEnd) : natEnd;
          if (TRACK.loopMode === "once") {
            var rem = endLimit - embeddedAudio.currentTime;
            embeddedAudio.volume = rem > 0 && rem <= 1.2 ? Math.max(0, 0.85 * (rem / 1.2)) : 0.85;
            if (embeddedAudio.currentTime >= endLimit || embeddedAudio.ended) {
              stopMusicLoop();
            }
          } else if (embeddedAudio.currentTime >= endLimit || embeddedAudio.ended) {
            embeddedAudio.currentTime = d > 0 ? Math.min(loopAt, Math.max(0, d - 0.5)) : loopAt;
            embeddedAudio.volume = 0.85;
            var p2 = embeddedAudio.play();
            if (p2 && p2.catch) p2.catch(function(){});
          }
        });
      }
      embeddedAudio.volume = 0.85;
      if (isFinite(embeddedAudio.duration) && embeddedAudio.duration > 0) {
        embeddedAudio.currentTime = Math.min(startAt, Math.max(0, embeddedAudio.duration - 0.5));
      }
      var p = embeddedAudio.play();
      if (p && p.catch) p.catch(function(){});
      return;
    }

    if (TRACK.mode === "youtube" && TRACK.videoId) {
      var ytStart = typeof TRACK.startSec === "number" ? TRACK.startSec : 0;
      if (!ytFrame) {
        ytFrame = document.createElement("iframe");
        ytFrame.setAttribute("allow", "autoplay; encrypted-media");
        ytFrame.style.cssText = "position:fixed;width:200px;height:112px;left:-9999px;bottom:0;opacity:0.01;pointer-events:none;border:0;";
        ytFrame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(TRACK.videoId) + "?autoplay=1&enablejsapi=1&playsinline=1&controls=1&rel=0&start=" + ytStart;
        ytFrame.addEventListener("load", function() {
          if (ytFrame && ytFrame.contentWindow) {
            ytFrame.contentWindow.postMessage(JSON.stringify({ event: "listening" }), "*");
            postYt("setVolume", [85]);
            postYt("playVideo");
          }
        });
        document.body.appendChild(ytFrame);
      } else {
        postYt("seekTo", [ytStart, true]);
        postYt("setVolume", [85]);
        postYt("playVideo");
      }
      ytPollTimer = setInterval(function() {
        if (ytFrame && ytFrame.contentWindow) {
          ytFrame.contentWindow.postMessage(JSON.stringify({ event: "listening" }), "*");
        }
      }, 600);
      return;
    }

    var sec = scheduleLoopBar();
    musicTimer = setInterval(scheduleLoopBar, Math.max(2000, Math.round(sec * 1000)));
  }

  if (musicPill) {
    musicPill.addEventListener("click", function() {
      if (!soundOn) {
        soundOn = true;
        soundBtn.textContent = "Sound: On";
        userPausedMusic = false;
        startMusicLoop();
        return;
      }
      if (musicPlaying) {
        userPausedMusic = true;
        stopMusicLoop();
      } else {
        userPausedMusic = false;
        startMusicLoop();
      }
    });
  }

  var envPeek = envWrap.querySelector(".env-peek");

  function resize() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var maxH = Math.max(260, Math.min(540, vh - 170));
    panelW = Math.min(maxH * ASPECT, Math.max(220, vw - 36));
    panelH = panelW / ASPECT;
    var envCardH = Math.min(480, Math.max(230, vw - 64), Math.round((vh - 200) / Math.max(0.55, ASPECT)));
    var envCardW = Math.round(envCardH * ASPECT);
    var envW = envCardH + 24;
    var envH = envCardW + 20;
    envWrap.style.width = envW + "px";
    envWrap.style.height = envH + "px";
    if (envPeek) {
      envPeek.style.width = envCardW + "px";
      envPeek.style.height = envCardH + "px";
      envPeek.style.left = Math.round((envW - envCardW) / 2) + "px";
      envPeek.style.top = Math.round((envH - envCardH) / 2) + "px";
    }
    orbitWrap.style.height = panelH + "px";
    spineAssembly.style.height = panelH + "px";
    leftHalf.style.width = panelW + "px";
    leftHalf.style.height = panelH + "px";
    rightHalf.style.width = panelW + "px";
    rightHalf.style.height = panelH + "px";
  }
  resize();
  window.addEventListener("resize", resize);

  function syncZoomUi() {
    var isZoomed = zoomScale > 1.05;
    var showZoomBtn = !inEnvelope && targetAngle >= 90;
    zoomBtn.classList.toggle("is-hidden", !showZoomBtn);
    zoomBtn.classList.toggle("active", isZoomed);
    zoomBtn.setAttribute("aria-pressed", isZoomed ? "true" : "false");
    zoomBtn.setAttribute("aria-label", isZoomed ? "Reset preview zoom" : "Zoom in on card inside pages");
    zoomBtn.textContent = isZoomed ? Math.round(zoomScale * 100) + "%" : "Zoom";
    stageWrap.classList.toggle("is-zoomed", isZoomed && !inEnvelope);
    if (zoomHint) {
      zoomHint.classList.toggle("is-hidden", inEnvelope || !isZoomed || zoomHintDismissed);
    }
  }

  function resetZoom() {
    zoomScale = 1;
    panX = 0;
    panY = 0;
    zoomHintDismissed = false;
    syncZoomUi();
  }

  function showCardStage() {
    inEnvelope = false;
    envOpening = false;
    envWrap.classList.remove("opening", "turning");
    envStage.classList.add("is-hidden");
    stageWrap.classList.remove("is-hidden");
    foldSlider.classList.remove("is-hidden");
    envBtn.classList.remove("is-hidden");
    replayBtn.classList.remove("is-hidden");
    toggleBtn.textContent = targetAngle >= 90 ? "Close Card" : "Open Card";
    syncZoomUi();
    scheduleSealFade();
  }

  function openEnvelope() {
    if (!inEnvelope || envOpening) return;
    if (!userPausedMusic) startMusicLoop();
    if (reduced) {
      playNotes([392.0, 493.88, 587.33]);
      showCardStage();
      return;
    }
    envOpening = true;
    envWrap.classList.add("opening");
    playNotes([392.0, 493.88, 587.33]);
    setTimeout(function() { envWrap.classList.add("turning"); }, 520);
    setTimeout(showCardStage, 1080);
  }

  function returnToEnvelope() {
    resetZoom();
    setTarget(0);
    inEnvelope = true;
    envOpening = false;
    envWrap.classList.remove("opening", "turning");
    stageWrap.classList.add("is-hidden");
    foldSlider.classList.add("is-hidden");
    envBtn.classList.add("is-hidden");
    replayBtn.classList.add("is-hidden");
    envStage.classList.remove("is-hidden");
    toggleBtn.textContent = "Open Envelope";
    syncZoomUi();
  }

  function replayInk() {
    document.querySelectorAll(".ink-reveal").forEach(function(p) {
      p.style.animation = "none";
      p.style.strokeDashoffset = reduced ? "0" : "100";
      if (!reduced) {
        void p.getBoundingClientRect();
        var dur = p.getAttribute("data-dur") || "0.4";
        var delay = p.getAttribute("data-delay") || "0.1";
        p.style.animation = "ink-draw " + dur + "s ease-in-out " + delay + "s forwards";
      }
    });
  }

  function setTarget(next) {
    targetAngle = Math.max(0, Math.min(180, Math.round(next)));
    foldSlider.value = String(targetAngle);
    toggleBtn.textContent = targetAngle >= 90 ? "Close Card" : "Open Card";
    waxSeal.classList.toggle("hidden", targetAngle >= 14);
    if (targetAngle < 14) {
      scheduleSealFade();
    } else if (sealFadeTimer) {
      clearTimeout(sealFadeTimer);
      sealFadeTimer = null;
    }
    if (targetAngle < 90 && zoomScale > 1.02) {
      resetZoom();
    } else {
      syncZoomUi();
    }
    if (targetAngle >= 95 && !inkPlayed) {
      inkPlayed = true;
      replayInk();
      playNotes([523.25, 659.25, 783.99]);
    }
  }

  var unifiedShadow = document.getElementById("unifiedShadow");
  var creaseLeft = document.getElementById("creaseLeft");
  var creaseRight = document.getElementById("creaseRight");

  function smoothstep(e0, e1, x) {
    var t = Math.max(0, Math.min(1, (x - e0) / Math.max(0.0001, e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  function stepSpring() {
    var goal = (targetAngle < 6 && isHovered && !reduced) ? 8 : targetAngle;
    if (reduced) {
      currentAngle = goal;
      velocity = 0;
      curOrbitYaw = targetOrbitYaw;
      curOrbitPitch = targetOrbitPitch;
    } else {
      velocity = (velocity + (goal - currentAngle) * 0.085) * 0.78;
      currentAngle += velocity;
      if (Math.abs(goal - currentAngle) < 0.05 && Math.abs(velocity) < 0.05) {
        currentAngle = goal;
        velocity = 0;
      }
      curOrbitYaw += (targetOrbitYaw - curOrbitYaw) * 0.16;
      curOrbitPitch += (targetOrbitPitch - curOrbitPitch) * 0.16;
    }

    var hf = (180 - currentAngle) / 2;
    var yawP = smoothstep(0, 96, currentAngle);
    var yaw = Math.pow(1 - yawP, 1.35) * 90;
    var radL = ((yaw + hf) * Math.PI) / 180;
    var radR = ((yaw - hf) * Math.PI) / 180;
    var xL = -panelW * Math.cos(radL);
    var xR = panelW * Math.cos(radR);
    var minX = Math.min(0, xL, xR);
    var maxX = Math.max(0, xL, xR);
    var midX = (minX + maxX) / 2;
    var spanW = Math.max(panelW * 0.96, maxX - minX);
    var visW = Math.max(panelW, maxX - minX);
    var fitScale = Math.min(1, Math.max(0.45, (window.innerWidth - 32) / visW));
    var radA = (currentAngle * Math.PI) / 180;
    var flatOut = 1 - smoothstep(145, 180, currentAngle);
    var tentPitch = reduced ? 0 : Math.sin(radA) * 5.5 * flatOut;
    var zDolly = reduced ? 0 : -Math.sin(radA) * 34;
    var thick = (1 - smoothstep(20, 150, currentAngle)) * 1.1;
    var creaseOp = 0.025 + Math.sin(radA) * 0.22 * flatOut;

    var totalScale = fitScale * zoomScale;
    orbitWrap.style.transform =
      "translate3d(" + panX.toFixed(1) + "px, " + panY.toFixed(1) + "px, 0) scale(" + totalScale.toFixed(3) + ") translateZ(" + zDolly.toFixed(1) + "px) rotateX(" + (tentPitch + curOrbitPitch).toFixed(2) + "deg) rotateY(" + curOrbitYaw.toFixed(2) + "deg)";
    if (unifiedShadow) {
      unifiedShadow.style.width = spanW.toFixed(1) + "px";
      unifiedShadow.style.height = panelH.toFixed(1) + "px";
      unifiedShadow.style.transform =
        "translate3d(" + (-spanW / 2).toFixed(1) + "px, " + (14 + Math.sin(radA) * 8).toFixed(1) + "px, -24px)";
      unifiedShadow.style.opacity = (0.78 - Math.sin(radA) * 0.14).toFixed(3);
    }
    if (creaseLeft) creaseLeft.style.opacity = creaseOp.toFixed(3);
    if (creaseRight) creaseRight.style.opacity = creaseOp.toFixed(3);
    spineAssembly.style.transform =
      "translateX(" + (-midX).toFixed(2) + "px) rotateY(" + yaw.toFixed(2) + "deg)";
    leftHalf.style.transform =
      "translateX(" + (-thick).toFixed(2) + "px) rotateY(" + hf.toFixed(2) + "deg)";
    rightHalf.style.transform =
      "translateX(" + thick.toFixed(2) + "px) rotateY(" + (-hf).toFixed(2) + "deg)";

    requestAnimationFrame(stepSpring);
  }
  requestAnimationFrame(stepSpring);

  foldSlider.addEventListener("input", function(e) { setTarget(Number(e.target.value)); });
  toggleBtn.addEventListener("click", function() {
    if (inEnvelope) { openEnvelope(); return; }
    setTarget(targetAngle >= 90 ? 0 : 180);
  });
  envWrap.addEventListener("click", openEnvelope);
  envSealBtn.addEventListener("click", function(e) { e.stopPropagation(); openEnvelope(); });
  envBtn.addEventListener("click", returnToEnvelope);
  waxSeal.addEventListener("click", function(e) { e.stopPropagation(); setTarget(180); });
  replayBtn.addEventListener("click", function() {
    if (targetAngle < 95) setTarget(180);
    inkPlayed = true;
    replayInk();
  });
  zoomBtn.addEventListener("click", function() {
    if (zoomScale > 1.05) {
      resetZoom();
    } else {
      zoomScale = 1.75;
      panX = 0;
      panY = 0;
      zoomHintDismissed = false;
      syncZoomUi();
    }
  });
  stageWrap.addEventListener("dblclick", function() {
    if (zoomScale > 1.05) resetZoom();
  });
  window.addEventListener("keydown", function(e) {
    if (inEnvelope || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) {
      if (t !== foldSlider) return;
    }
    if (e.key === "+" || e.key === "=") {
      if (targetAngle < 90) return;
      e.preventDefault();
      zoomScale = Math.min(3.2, Number((zoomScale + 0.35).toFixed(2)));
      syncZoomUi();
    } else if (e.key === "-") {
      if (zoomScale <= 1.02) return;
      e.preventDefault();
      var nextScale = Number((zoomScale - 0.35).toFixed(2));
      if (nextScale <= 1.05) resetZoom();
      else { zoomScale = nextScale; syncZoomUi(); }
    } else if (e.key === "0") {
      if (zoomScale <= 1.02) return;
      e.preventDefault();
      resetZoom();
    } else if (e.key === "ArrowRight" && t !== foldSlider) {
      e.preventDefault();
      setTarget(180);
    } else if (e.key === "ArrowLeft" && t !== foldSlider) {
      e.preventDefault();
      setTarget(0);
    }
  });
  soundBtn.addEventListener("click", function() {
    soundOn = !soundOn;
    soundBtn.textContent = soundOn ? "Sound: On" : "Sound: Off";
    if (!soundOn) {
      stopMusicLoop();
    } else if (!userPausedMusic && !inEnvelope) {
      startMusicLoop();
    }
  });

  stageWrap.addEventListener("pointerenter", function() { isHovered = true; });
  stageWrap.addEventListener("pointerleave", function() { isHovered = false; });

  var drag = null;
  stageWrap.addEventListener("pointerdown", function(e) {
    if (e.target && e.target.closest && e.target.closest(".bulb-hit, .wax-seal, button, a")) return;
    drag = {
      mode: zoomScale > 1.05 ? "pan" : (e.shiftKey ? "orbit" : "fold"),
      x: e.clientX,
      y: e.clientY,
      startAngle: targetAngle,
      startYaw: targetOrbitYaw,
      startPitch: targetOrbitPitch,
      startPanX: panX,
      startPanY: panY
    };
  });
  window.addEventListener("pointermove", function(e) {
    if (drag) {
      var dx = e.clientX - drag.x;
      var dy = e.clientY - drag.y;
      if (drag.mode === "pan") {
        var maxX = Math.round(window.innerWidth * 0.45 * zoomScale);
        var maxY = Math.round(window.innerHeight * 0.45 * zoomScale);
        panX = Math.max(-maxX, Math.min(maxX, drag.startPanX + dx));
        panY = Math.max(-maxY, Math.min(maxY, drag.startPanY + dy));
        if (!zoomHintDismissed && Math.hypot(dx, dy) > 4) {
          zoomHintDismissed = true;
          syncZoomUi();
        }
      } else if (drag.mode === "orbit") {
        targetOrbitYaw = drag.startYaw + dx * 0.45;
        targetOrbitPitch = Math.max(-45, Math.min(45, drag.startPitch - dy * 0.35));
      } else {
        setTarget(drag.startAngle + (-dx / Math.max(180, panelW * 0.9)) * 180);
      }
      return;
    }
    if (!reduced) {
      var r = stageWrap.getBoundingClientRect();
      var sx = ((e.clientX - r.left) / Math.max(1, r.width)) * 100;
      var sy = ((e.clientY - r.top) / Math.max(1, r.height)) * 100;
      sheen.style.background = "radial-gradient(circle at " + sx + "% " + sy + "%, rgba(255,255,255,0.65), transparent 60%)";
    }
  });
  window.addEventListener("pointerup", function(e) {
    if (!drag) return;
    var moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
    var mode = drag.mode;
    drag = null;
    if (mode === "fold" && moved < 6) setTarget(targetAngle < 90 ? 180 : 0);
  });

  var notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
  document.querySelectorAll(".bulb-hit").forEach(function(g) {
    g.addEventListener("click", function(e) {
      e.stopPropagation();
      var lit = g.getAttribute("data-lit") === "1";
      g.setAttribute("data-lit", lit ? "0" : "1");
      var halo = g.querySelector(".bulb-halo");
      var glass = g.querySelector(".bulb-glass");
      if (halo) halo.setAttribute("opacity", lit ? "0" : "0.35");
      if (glass) glass.setAttribute("opacity", lit ? "0.35" : "1");
      playNotes([notes[Number(g.getAttribute("data-idx") || 0) % notes.length]]);
    });
  });

  if (!reduced) {
    var canvas = document.getElementById("snow");
    var ctx = canvas.getContext("2d");
    var flakes = [];
    var bokehColors = ["255, 248, 231", "253, 230, 138", "186, 230, 253"];
    function initSnow() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      flakes = [];
      for (var b = 0; b < 10; b++) {
        flakes.push({ kind: "bokeh", x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 16 + Math.random() * 22, v: 0.14 + Math.random() * 0.2, p: Math.random() * 6.28, rot: 0, vr: 0, a: 0.05 + Math.random() * 0.06, c: bokehColors[b % bokehColors.length] });
      }
      for (var c = 0; c < 14; c++) {
        flakes.push({ kind: "crystal", x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 4.5 + Math.random() * 4, v: 0.34 + Math.random() * 0.4, p: Math.random() * 6.28, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.012, a: 0.35 + Math.random() * 0.35, c: "255, 252, 244" });
      }
      for (var s = 0; s < 14; s++) {
        var kind = s < 6 ? "paw" : "star";
        flakes.push({ kind: kind, x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 5 + Math.random() * 3, v: 0.28 + Math.random() * 0.35, p: Math.random() * 6.28, rot: Math.random() * 0.8, vr: (Math.random() - 0.5) * 0.01, a: 0.26 + Math.random() * 0.3, c: kind === "star" ? "254, 240, 138" : "255, 250, 240" });
      }
      for (var i = 0; i < 36; i++) {
        flakes.push({ kind: "powder", x: Math.random() * canvas.width, y: Math.random() * canvas.height, r: 1.1 + Math.random() * 2.2, v: 0.34 + Math.random() * 0.65, p: Math.random() * 6.28, rot: 0, vr: 0, a: 0.28 + Math.random() * 0.48, c: "255, 250, 240" });
      }
    }
    initSnow();
    window.addEventListener("resize", initSnow);
    (function loop() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      flakes.forEach(function(f) {
        f.p += 0.009; f.y += f.v; f.x += Math.sin(f.p) * 0.35; f.rot += f.vr;
        if (f.y > canvas.height + 24) { f.y = -24; f.x = Math.random() * canvas.width; }
        if (f.kind === "bokeh") {
          var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          g.addColorStop(0, "rgba(" + f.c + "," + f.a + ")");
          g.addColorStop(1, "rgba(" + f.c + ",0)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        } else if (f.kind === "crystal") {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
          ctx.strokeStyle = "rgba(255,252,244," + f.a + ")"; ctx.lineWidth = 1;
          for (var k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -f.r); ctx.stroke(); }
          ctx.restore();
        } else if (f.kind === "paw") {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
          ctx.fillStyle = "rgba(255,250,240," + f.a + ")";
          ctx.beginPath(); ctx.ellipse(0, f.r * 0.28, f.r * 0.5, f.r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
          [[-0.45,-0.28],[0,-0.45],[0.45,-0.28]].forEach(function(t){ ctx.beginPath(); ctx.arc(f.r*t[0], f.r*t[1], f.r*0.2, 0, Math.PI*2); ctx.fill(); });
          ctx.restore();
        } else if (f.kind === "star") {
          ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot);
          ctx.fillStyle = "rgba(254,240,138," + f.a + ")";
          ctx.beginPath();
          for (var q = 0; q < 4; q++) {
            var a0 = q * Math.PI / 2, a1 = a0 + Math.PI / 4;
            if (q === 0) ctx.moveTo(Math.cos(a0)*f.r, Math.sin(a0)*f.r); else ctx.lineTo(Math.cos(a0)*f.r, Math.sin(a0)*f.r);
            ctx.lineTo(Math.cos(a1)*f.r*0.28, Math.sin(a1)*f.r*0.28);
          }
          ctx.closePath(); ctx.fill(); ctx.restore();
        } else {
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,250,240," + f.a + ")"; ctx.fill();
        }
      });
      requestAnimationFrame(loop);
    })();
  }
})();
</script>
</body>
</html>`;
}

async function fetchAudioAsDataUrl(audioPath: string): Promise<string | null> {
  try {
    const res = await fetch(audioPath);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportOfflineHtml(
  payload: CardPayload,
  theme: CardTheme,
  litBulbIds?: string[],
  customAudio?: CustomAudioSnippetInput | null,
): Promise<void> {
  let embeddedAudioDataUrl: string | null = null;
  if (!customAudio) {
    const selectedTrack = getMusicTrackById(
      payload.musicTrackId ?? DEFAULT_MUSIC_TRACK_ID,
    );
    if (selectedTrack.source === "mp3" && selectedTrack.audioPath) {
      embeddedAudioDataUrl = await fetchAudioAsDataUrl(selectedTrack.audioPath);
    }
  }

  const html = buildOfflineHtmlString(payload, theme, litBulbIds, {
    embeddedAudioDataUrl,
    customAudio,
  });
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `postd-card-${safeFileSlug(payload.recipient)}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
