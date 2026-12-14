import LZString from "lz-string";
import { normalizeMusicTrackId, type MusicLoopMode, type MusicPlaybackSettings } from "@/lib/music";
import {
  VALID_ENVELOPE_THEMES,
  VALID_WAX_SEAL_ICONS,
  type EnvelopeThemeId,
  type WaxSealIconId,
} from "@/lib/envelopes";
import type { LightBulbSpec } from "@/themes/types";
import {
  CARD_FIELD_FONT_LIMITS,
  DEFAULT_CARD_FONT_SIZE_PT,
  MAX_CARD_FONT_SIZE_PT,
  MIN_CARD_FONT_SIZE_PT,
  type CardFontId,
  type CardPayload,
  type CardTextFieldKey,
  type CardTextSizeScale,
  type CoverFilterPreset,
  type CoverImageAdjustments,
  type CoverTextOverlay,
  type CustomHandwritingFontEmbed,
  type GiftCardInsert,
  type InkStroke,
  type InkTool,
  type PlacedSticker,
  type StickerSurface,
  type StrokePoint,
} from "./cardState";

const VALID_COVER_FILTERS = new Set<CoverFilterPreset>([
  "none",
  "warm",
  "cool",
  "vintage",
  "bw",
]);

const VALID_CARD_FONTS = new Set<CardFontId>([
  "sf-serif",
  "sf-pro",
  "sf-rounded",
  "sf-mono",
  "playfair",
  "lora",
  "dm-sans",
  "handwritten",
  "custom-handwriting",
]);

const TOOL_TO_COMPACT: Record<InkTool, "f" | "c" | "p" | "k"> = {
  fountain: "f",
  calligraphy: "c",
  pencil: "p",
  marker: "k",
};

const COMPACT_TO_TOOL: Record<string, InkTool> = {
  f: "fountain",
  c: "calligraphy",
  p: "pencil",
  k: "marker",
};

interface CompactStroke {
  c: string;
  s: number;
  m?: "f" | "c" | "p" | "k";
  /** Flattened delta-encoded points: [x0, y0, p0, dx1, dy1, dp1, ...] */
  d: number[];
}

type CompactBulb = [string, number, number, string, string, number];
type CompactGiftCard = [string, string, string, string?, string?, string?];
type CompactYoutube = [string, number, string, number?];
type CompactMusicPlayback = [number | null, number | null, "b" | "l" | "o", number | null];
type CompactSticker = [
  string,
  "f" | "l" | "r" | "b",
  number,
  number,
  number,
  number,
  (number | null)?,
  (string | null)?,
  number?,
];

const SURFACE_TO_CODE: Record<StickerSurface, "f" | "l" | "r" | "b"> = {
  front: "f",
  left: "l",
  right: "r",
  back: "b",
};

const CODE_TO_SURFACE: Record<string, StickerSurface> = {
  f: "front",
  l: "left",
  r: "right",
  b: "back",
};

interface CompactCardPayload {
  v: 1;
  t: string;
  et?: string;
  ec?: string;
  sc?: string;
  si?: string;
  vi?: string;
  gs?: string;
  cb?: CompactBulb[];
  mt?: string;
  yt?: CompactYoutube;
  mp?: CompactMusicPlayback;
  gc?: CompactGiftCard;
  st?: CompactSticker[];
  r: string;
  h: string;
  b: string;
  g: string;
  ln?: string;
  la?: "l" | "c";
  ts?: "sm" | "lg";
  tp?: number;
  tfs?: [number | null, number | null, number | null, number | null, number | null];
  tc?: string;
  ca?: [number, number, number, number, number, number, string?];
  ct?: [string, number?, string?, number?, string?];
  ff?: string;
  cf?: [string, string];
  l: CompactStroke[];
  ri: CompactStroke[];
}

function packStrokes(strokes: InkStroke[]): CompactStroke[] {
  return strokes.map((stroke) => {
    const d: number[] = [];
    let prevX = 0;
    let prevY = 0;
    let prevP = 0;

    stroke.points.forEach((pt, idx) => {
      const rx = Math.round(pt.x * 10);
      const ry = Math.round(pt.y * 10);
      const rp = Math.round(pt.p * 100);
      if (idx === 0) {
        d.push(rx, ry, rp);
      } else {
        d.push(rx - prevX, ry - prevY, rp - prevP);
      }
      prevX = rx;
      prevY = ry;
      prevP = rp;
    });

    return {
      c: stroke.color,
      s: Math.round(stroke.size * 10) / 10,
      ...(stroke.tool && stroke.tool !== "fountain"
        ? { m: TOOL_TO_COMPACT[stroke.tool] }
        : {}),
      d,
    };
  });
}

function unpackStrokes(packed: unknown, prefix: string): InkStroke[] {
  if (!Array.isArray(packed)) return [];

  const result: InkStroke[] = [];
  packed.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const raw = item as Partial<CompactStroke>;
    if (typeof raw.c !== "string" || typeof raw.s !== "number" || !Array.isArray(raw.d)) {
      return;
    }

    const points: StrokePoint[] = [];
    let curX = 0;
    let curY = 0;
    let curP = 0;

    for (let i = 0; i + 2 < raw.d.length; i += 3) {
      const dx = Number(raw.d[i]);
      const dy = Number(raw.d[i + 1]);
      const dp = Number(raw.d[i + 2]);
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(dp)) continue;
      if (i === 0) {
        curX = dx;
        curY = dy;
        curP = dp;
      } else {
        curX += dx;
        curY += dy;
        curP += dp;
      }
      points.push({
        x: curX / 10,
        y: curY / 10,
        p: Math.max(0.05, Math.min(2, curP / 100)),
      });
    }

    if (points.length > 0) {
      const tool = typeof raw.m === "string" ? COMPACT_TO_TOOL[raw.m] : undefined;
      result.push({
        id: `${prefix}-${idx}`,
        color: raw.c,
        size: Math.max(1, Math.min(24, raw.s)),
        ...(tool ? { tool } : {}),
        points,
      });
    }
  });

  return result;
}

function packBulbs(bulbs?: LightBulbSpec[]): CompactBulb[] | undefined {
  if (!bulbs || bulbs.length === 0) return undefined;
  return bulbs.map((b) => [
    b.id,
    Math.round(b.cx * 10) / 10,
    Math.round(b.cy * 10) / 10,
    b.color,
    b.glowColor,
    Math.round(b.angle),
  ]);
}

function unpackBulbs(packed: unknown): LightBulbSpec[] | undefined {
  if (!Array.isArray(packed) || packed.length === 0) return undefined;
  const out: LightBulbSpec[] = [];
  for (const item of packed) {
    if (!Array.isArray(item) || item.length < 6) continue;
    const [id, cx, cy, color, glowColor, angle] = item;
    if (
      typeof id === "string" &&
      typeof cx === "number" &&
      typeof cy === "number" &&
      typeof color === "string" &&
      typeof glowColor === "string" &&
      typeof angle === "number"
    ) {
      out.push({ id, cx, cy, color, glowColor, angle });
    }
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Encodes a CardPayload into a compact URL hash string `#c=...`.
 * Intentionally omits large `customCoverDataUrl` images to keep URLs compact.
 */
export function encodeCardToHash(payload: CardPayload): string {
  const packedBulbs = packBulbs(payload.customBulbs);
  const gc = payload.giftCard;
  const packedGift: CompactGiftCard | undefined =
    gc && (gc.brand.trim() || gc.code.trim())
      ? [
          gc.brand.trim(),
          gc.amount.trim(),
          gc.code.trim(),
          gc.note?.trim() || undefined,
          gc.redeemUrl?.trim() || undefined,
          gc.accentHex?.trim() || undefined,
        ]
      : undefined;
  const yt = payload.customYoutube;
  const packedYt: CompactYoutube | undefined =
    yt && yt.videoId
      ? typeof yt.durationSec === "number" && yt.durationSec > 0
        ? [
            yt.videoId,
            Math.max(0, Math.floor(yt.startSec || 0)),
            yt.title,
            Math.floor(yt.durationSec),
          ]
        : [yt.videoId, Math.max(0, Math.floor(yt.startSec || 0)), yt.title]
      : undefined;
  const mp = payload.musicPlayback;
  const loopCode: Record<MusicLoopMode, "b" | "l" | "o"> = {
    bgm: "b",
    loop: "l",
    once: "o",
  };
  const packedMp: CompactMusicPlayback | undefined = mp
    ? [
        typeof mp.startSec === "number" && mp.startSec > 0 ? Math.floor(mp.startSec) : null,
        typeof mp.endSec === "number" && mp.endSec > 0 ? Math.floor(mp.endSec) : null,
        loopCode[mp.loopMode] ?? "l",
        typeof mp.loopStartSec === "number" && mp.loopStartSec > 0
          ? Math.floor(mp.loopStartSec)
          : null,
      ]
    : undefined;
  const packedStickers: CompactSticker[] | undefined =
    payload.stickers && payload.stickers.length > 0
      ? payload.stickers
          .filter((s) => !s.customDataUrl)
          .map((s) => {
            const entry: CompactSticker = [
              s.stickerId,
              SURFACE_TO_CODE[s.surface] ?? "f",
              Math.round(s.x),
              Math.round(s.y),
              Math.round(s.scale * 100),
              Math.round(s.rotation),
            ];
            const remoteUrl = s.imageUrl?.startsWith("https://") ? s.imageUrl : undefined;
            const flipMask = (s.flipX ? 1 : 0) | (s.flipY ? 2 : 0);
            if (typeof s.pokemonId === "number") {
              entry.push(s.pokemonId);
              if (remoteUrl) {
                entry.push(remoteUrl);
              } else if (flipMask) {
                entry.push(null);
              }
            } else if (remoteUrl) {
              entry.push(null, remoteUrl);
            } else if (flipMask) {
              entry.push(null, null);
            }
            if (flipMask) {
              entry.push(flipMask);
            }
            return entry;
          })
      : undefined;

  const compact: CompactCardPayload = {
    v: 1,
    t: payload.themeId,
    ...(payload.envelopeThemeId && payload.envelopeThemeId !== "match"
      ? { et: payload.envelopeThemeId }
      : {}),
    ...(payload.envelopeColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.envelopeColorHex)
      ? { ec: payload.envelopeColorHex.toUpperCase() }
      : {}),
    ...(payload.waxSealColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.waxSealColorHex)
      ? { sc: payload.waxSealColorHex.toUpperCase() }
      : {}),
    ...(payload.waxSealIcon && payload.waxSealIcon !== "star"
      ? { si: payload.waxSealIcon }
      : {}),
    ...(payload.variantId ? { vi: payload.variantId } : {}),
    ...(payload.giftSlotText ? { gs: payload.giftSlotText } : {}),
    ...(packedBulbs ? { cb: packedBulbs } : {}),
    ...(payload.musicTrackId ? { mt: payload.musicTrackId } : {}),
    ...(packedYt ? { yt: packedYt } : {}),
    ...(packedMp ? { mp: packedMp } : {}),
    ...(packedGift ? { gc: packedGift } : {}),
    ...(packedStickers && packedStickers.length > 0 ? { st: packedStickers } : {}),
    r: payload.recipient,
    h: payload.greetingHeadline,
    b: payload.greetingBody,
    g: payload.signature,
    ...(payload.leftNote ? { ln: payload.leftNote } : {}),
    ...(payload.leftNoteAlign === "center" ? { la: "c" as const } : {}),
    ...(payload.textSizeScale && payload.textSizeScale !== "md"
      ? { ts: payload.textSizeScale }
      : {}),
    ...(typeof payload.textFontSizePt === "number" &&
    payload.textFontSizePt !== DEFAULT_CARD_FONT_SIZE_PT
      ? {
          tp: Math.round(
            Math.max(MIN_CARD_FONT_SIZE_PT, Math.min(MAX_CARD_FONT_SIZE_PT, payload.textFontSizePt)),
          ),
        }
      : {}),
    ...(() => {
      const f = payload.textFieldSizesPt;
      if (!f) return {};
      const keys: CardTextFieldKey[] = [
        "left-note",
        "recipient",
        "headline",
        "body",
        "signature",
      ];
      const packed = keys.map((k) => {
        const v = f[k];
        if (typeof v !== "number" || !Number.isFinite(v)) return null;
        const lim = CARD_FIELD_FONT_LIMITS[k];
        return Math.round(Math.max(lim.minPt, Math.min(lim.maxPt, v)));
      }) as [number | null, number | null, number | null, number | null, number | null];
      return packed.some((v) => v !== null) ? { tfs: packed } : {};
    })(),
    ...(payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? { tc: payload.textColorHex.toUpperCase() }
      : {}),
    ...(payload.coverAdjustments
      ? {
          ca: [
            Math.round((payload.coverAdjustments.zoom ?? 1) * 100) / 100,
            Math.round(payload.coverAdjustments.offsetX ?? 0),
            Math.round(payload.coverAdjustments.offsetY ?? 0),
            Math.round(payload.coverAdjustments.brightness ?? 100),
            Math.round(payload.coverAdjustments.contrast ?? 100),
            Math.round(payload.coverAdjustments.saturate ?? 100),
            ...(payload.coverAdjustments.filter && payload.coverAdjustments.filter !== "none"
              ? [payload.coverAdjustments.filter]
              : []),
          ] as [number, number, number, number, number, number, string?],
        }
      : {}),
    ...(payload.coverText?.text?.trim()
      ? {
          ct: [
            payload.coverText.text,
            payload.coverText.yPct ?? 78,
            payload.coverText.color ?? "#FFFFFF",
            payload.coverText.fontSizePt ?? 20,
            payload.coverText.backdrop ?? "shadow",
          ] as [string, number?, string?, number?, string?],
        }
      : {}),
    ...(payload.fontFamily && payload.fontFamily !== "sf-serif"
      ? { ff: payload.fontFamily }
      : {}),
    ...(payload.customFont?.ttfBase64 && payload.customFont.ttfBase64.length <= 45000
      ? { cf: [payload.customFont.name || "My Handwriting", payload.customFont.ttfBase64] as [string, string] }
      : {}),
    l: packStrokes(payload.leftStrokes),
    ri: packStrokes(payload.rightStrokes),
  };

  const json = JSON.stringify(compact);
  const compressed = LZString.compressToEncodedURIComponent(json);
  return `#c=${compressed}`;
}

/**
 * Decodes a `#c=...` URL hash into a validated CardPayload, or returns null on invalid input.
 */
export function decodeCardFromHash(hash: string): CardPayload | null {
  if (!hash) return null;
  const cleaned = hash.startsWith("#") ? hash.slice(1) : hash;
  const params = new URLSearchParams(cleaned);
  const encoded = params.get("c") ?? (cleaned.startsWith("c=") ? cleaned.slice(2) : null);
  if (!encoded) return null;

  try {
    const json = LZString.decompressFromEncodedURIComponent(encoded);
    if (!json) return null;
    const parsed = JSON.parse(json) as Partial<CompactCardPayload>;
    if (!parsed || parsed.v !== 1) return null;

    const customBulbs = unpackBulbs(parsed.cb);
    const normalizedTrack = normalizeMusicTrackId(parsed.mt);
    const rawGift = parsed.gc;
    const giftCard: GiftCardInsert | undefined =
      Array.isArray(rawGift) && rawGift.length >= 3 && typeof rawGift[0] === "string"
        ? {
            brand: rawGift[0],
            amount: typeof rawGift[1] === "string" ? rawGift[1] : "",
            code: typeof rawGift[2] === "string" ? rawGift[2] : "",
            ...(typeof rawGift[3] === "string" && rawGift[3] ? { note: rawGift[3] } : {}),
            ...(typeof rawGift[4] === "string" && rawGift[4] ? { redeemUrl: rawGift[4] } : {}),
            ...(typeof rawGift[5] === "string" && rawGift[5] ? { accentHex: rawGift[5] } : {}),
          }
        : undefined;
    const rawYt = parsed.yt;
    const customYoutube =
      Array.isArray(rawYt) && typeof rawYt[0] === "string" && rawYt[0]
        ? {
            videoId: rawYt[0],
            startSec: typeof rawYt[1] === "number" ? rawYt[1] : 0,
            title: typeof rawYt[2] === "string" ? rawYt[2] : "Custom Track",
            ...(typeof rawYt[3] === "number" && rawYt[3] > 0
              ? { durationSec: rawYt[3] }
              : {}),
          }
        : undefined;
    const rawMp = parsed.mp;
    const codeToLoop: Record<string, MusicLoopMode> = {
      b: "bgm",
      l: "loop",
      o: "once",
    };
    const musicPlayback: MusicPlaybackSettings | undefined =
      Array.isArray(rawMp) && rawMp.length >= 3
        ? {
            ...(typeof rawMp[0] === "number" && rawMp[0] > 0 ? { startSec: rawMp[0] } : {}),
            ...(typeof rawMp[1] === "number" && rawMp[1] > 0 ? { endSec: rawMp[1] } : {}),
            loopMode: codeToLoop[String(rawMp[2])] ?? "loop",
            ...(typeof rawMp[3] === "number" && rawMp[3] > 0
              ? { loopStartSec: rawMp[3] }
              : {}),
          }
        : undefined;
    const stickers: PlacedSticker[] | undefined = Array.isArray(parsed.st)
      ? parsed.st
          .map((item, idx): PlacedSticker | null => {
            if (!Array.isArray(item) || item.length < 6 || typeof item[0] !== "string") {
              return null;
            }
            const surface = CODE_TO_SURFACE[String(item[1])] ?? "front";
            const flipMask = typeof item[8] === "number" ? item[8] : 0;
            return {
              id: `st-${idx}`,
              stickerId: item[0],
              surface,
              x: Number(item[2]) || 210,
              y: Number(item[3]) || 290,
              scale: Math.max(0.4, Math.min(2.4, (Number(item[4]) || 100) / 100)),
              rotation: Number(item[5]) || 0,
              ...(flipMask & 1 ? { flipX: true } : {}),
              ...(flipMask & 2 ? { flipY: true } : {}),
              ...(typeof item[6] === "number" ? { pokemonId: item[6] } : {}),
              ...(typeof item[7] === "string" && item[7].startsWith("https://")
                ? { imageUrl: item[7] }
                : {}),
            };
          })
          .filter((s): s is PlacedSticker => s !== null)
      : undefined;

    const fontFamily: CardFontId | undefined =
      typeof parsed.ff === "string" && VALID_CARD_FONTS.has(parsed.ff as CardFontId)
        ? (parsed.ff as CardFontId)
        : undefined;

    const envelopeThemeId: EnvelopeThemeId | undefined =
      typeof parsed.et === "string" && VALID_ENVELOPE_THEMES.has(parsed.et as EnvelopeThemeId)
        ? (parsed.et as EnvelopeThemeId)
        : undefined;

    const envelopeColorHex: string | undefined =
      typeof parsed.ec === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.ec)
        ? parsed.ec.toUpperCase()
        : undefined;

    const waxSealColorHex: string | undefined =
      typeof parsed.sc === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.sc)
        ? parsed.sc.toUpperCase()
        : undefined;

    const waxSealIcon: WaxSealIconId | undefined =
      typeof parsed.si === "string" && VALID_WAX_SEAL_ICONS.has(parsed.si as WaxSealIconId)
        ? (parsed.si as WaxSealIconId)
        : undefined;

    const textColorHex: string | undefined =
      typeof parsed.tc === "string" && /^#[0-9a-fA-F]{6}$/.test(parsed.tc)
        ? parsed.tc.toUpperCase()
        : undefined;

    const textSizeScale: CardTextSizeScale | undefined =
      parsed.ts === "sm" || parsed.ts === "lg" ? parsed.ts : undefined;

    const textFontSizePt: number | undefined =
      typeof parsed.tp === "number" && Number.isFinite(parsed.tp)
        ? Math.round(Math.max(MIN_CARD_FONT_SIZE_PT, Math.min(MAX_CARD_FONT_SIZE_PT, parsed.tp)))
        : undefined;

    const textFieldSizesPt: Partial<Record<CardTextFieldKey, number>> | undefined = (() => {
      if (!Array.isArray(parsed.tfs)) return undefined;
      const keys: CardTextFieldKey[] = [
        "left-note",
        "recipient",
        "headline",
        "body",
        "signature",
      ];
      const out: Partial<Record<CardTextFieldKey, number>> = {};
      keys.forEach((k, idx) => {
        const raw = parsed.tfs?.[idx];
        if (typeof raw === "number" && Number.isFinite(raw)) {
          const lim = CARD_FIELD_FONT_LIMITS[k];
          out[k] = Math.round(Math.max(lim.minPt, Math.min(lim.maxPt, raw)));
        }
      });
      return Object.keys(out).length > 0 ? out : undefined;
    })();

    const coverAdjustments: CoverImageAdjustments | undefined =
      Array.isArray(parsed.ca) && parsed.ca.length >= 6
        ? {
            zoom: Math.max(1, Math.min(2.2, Number(parsed.ca[0]) || 1)),
            offsetX: Math.max(-40, Math.min(40, Number(parsed.ca[1]) || 0)),
            offsetY: Math.max(-40, Math.min(40, Number(parsed.ca[2]) || 0)),
            brightness: Math.max(50, Math.min(160, Number(parsed.ca[3]) || 100)),
            contrast: Math.max(50, Math.min(160, Number(parsed.ca[4]) || 100)),
            saturate: Math.max(0, Math.min(180, Number(parsed.ca[5]) ?? 100)),
            ...(typeof parsed.ca[6] === "string" &&
            VALID_COVER_FILTERS.has(parsed.ca[6] as CoverFilterPreset)
              ? { filter: parsed.ca[6] as CoverFilterPreset }
              : {}),
          }
        : undefined;

    const coverText: CoverTextOverlay | undefined =
      Array.isArray(parsed.ct) && typeof parsed.ct[0] === "string" && parsed.ct[0].trim()
        ? {
            text: parsed.ct[0],
            yPct:
              typeof parsed.ct[1] === "number" && Number.isFinite(parsed.ct[1])
                ? Math.max(12, Math.min(90, parsed.ct[1]))
                : 78,
            color:
              typeof parsed.ct[2] === "string" && /^#[0-9A-Fa-f]{3,8}$/.test(parsed.ct[2])
                ? parsed.ct[2]
                : "#FFFFFF",
            fontSizePt:
              typeof parsed.ct[3] === "number" && Number.isFinite(parsed.ct[3])
                ? Math.max(12, Math.min(36, Math.round(parsed.ct[3])))
                : 20,
            backdrop:
              parsed.ct[4] === "none" || parsed.ct[4] === "glass" || parsed.ct[4] === "shadow"
                ? parsed.ct[4]
                : "shadow",
          }
        : undefined;

    const customFont: CustomHandwritingFontEmbed | undefined =
      Array.isArray(parsed.cf) &&
      parsed.cf.length >= 2 &&
      typeof parsed.cf[0] === "string" &&
      typeof parsed.cf[1] === "string" &&
      /^[A-Za-z0-9+/=]+$/.test(parsed.cf[1])
        ? { name: parsed.cf[0], ttfBase64: parsed.cf[1] }
        : undefined;

    return {
      v: 1,
      themeId: typeof parsed.t === "string" && parsed.t ? parsed.t : "default",
      ...(envelopeThemeId ? { envelopeThemeId } : {}),
      ...(envelopeColorHex ? { envelopeColorHex } : {}),
      ...(waxSealColorHex ? { waxSealColorHex } : {}),
      ...(waxSealIcon ? { waxSealIcon } : {}),
      ...(typeof parsed.vi === "string" && parsed.vi ? { variantId: parsed.vi } : {}),
      ...(typeof parsed.gs === "string" && parsed.gs ? { giftSlotText: parsed.gs } : {}),
      ...(coverAdjustments ? { coverAdjustments } : {}),
      ...(coverText ? { coverText } : {}),
      ...(customBulbs ? { customBulbs } : {}),
      ...(normalizedTrack ? { musicTrackId: normalizedTrack } : {}),
      ...(customYoutube ? { customYoutube } : {}),
      ...(musicPlayback ? { musicPlayback } : {}),
      ...(giftCard ? { giftCard } : {}),
      ...(stickers && stickers.length > 0 ? { stickers } : {}),
      ...(typeof parsed.ln === "string" && parsed.ln ? { leftNote: parsed.ln } : {}),
      ...(parsed.la === "c" ? { leftNoteAlign: "center" as const } : {}),
      ...(textSizeScale ? { textSizeScale } : {}),
      ...(textFontSizePt ? { textFontSizePt } : {}),
      ...(textFieldSizesPt ? { textFieldSizesPt } : {}),
      ...(textColorHex ? { textColorHex } : {}),
      ...(fontFamily ? { fontFamily } : {}),
      ...(customFont ? { customFont } : {}),
      recipient: typeof parsed.r === "string" ? parsed.r : "",
      greetingHeadline:
        typeof parsed.h === "string" ? parsed.h : "Season’s Greetings",
      greetingBody: typeof parsed.b === "string" ? parsed.b : "",
      signature: typeof parsed.g === "string" ? parsed.g : "",
      leftStrokes: unpackStrokes(parsed.l, "l"),
      rightStrokes: unpackStrokes(parsed.ri, "r"),
    };
  } catch {
    return null;
  }
}

/**
 * Builds a complete shareable URL pointing to the root card viewer with the compressed hash.
 */
export function buildShareUrl(payload: CardPayload, origin?: string): string {
  const resolvedOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const hash = encodeCardToHash(payload);
  return `${resolvedOrigin}/${hash}`;
}
