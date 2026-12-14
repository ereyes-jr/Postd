import type { LightBulbSpec } from "@/themes/types";
import {
  DEFAULT_MUSIC_TRACK_ID,
  type CustomYoutubeInput,
  type MusicPlaybackSettings,
  type MusicTrackId,
} from "@/lib/music";
import type { EnvelopeThemeId, WaxSealIconId } from "@/lib/envelopes";

export interface GiftCardInsert {
  brand: string;
  amount: string;
  code: string;
  note?: string;
  redeemUrl?: string;
  accentHex?: string;
}

export interface EncryptedGiftCardBlob {
  v: 1;
  alg: "AES-GCM";
  kdf: "PBKDF2-SHA256";
  iter: number;
  salt: string;
  iv: string;
  ct: string;
}

export function hasGiftCardContent(giftCard?: GiftCardInsert | null): boolean {
  return Boolean(giftCard && (giftCard.brand.trim() || giftCard.code.trim()));
}

export const CARD_VIEWBOX_WIDTH = 420;
export const CARD_VIEWBOX_HEIGHT = 580;

export type CardPanelSide = "left" | "right";

export const CUSTOM_HANDWRITING_FONT_FAMILY = "PostdCustomHandwriting";

export type CardTextSizeScale = "sm" | "md" | "lg";

export const DEFAULT_CARD_FONT_SIZE_PT = 12;
export const MIN_CARD_FONT_SIZE_PT = 9;
export const MAX_CARD_FONT_SIZE_PT = 20;

export type CoverFilterPreset = "none" | "warm" | "cool" | "vintage" | "bw";

export interface CoverImageAdjustments {
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  brightness?: number;
  contrast?: number;
  saturate?: number;
  filter?: CoverFilterPreset;
}

export interface CoverTextOverlay {
  text: string;
  yPct?: number;
  color?: string;
  fontSizePt?: number;
  backdrop?: "none" | "glass" | "shadow";
}

export function buildCoverImageFilterCss(
  adj?: CoverImageAdjustments,
): string | undefined {
  if (!adj) return undefined;
  const parts: string[] = [];
  if (typeof adj.brightness === "number" && adj.brightness !== 100) {
    parts.push(`brightness(${Math.max(50, Math.min(160, adj.brightness))}%)`);
  }
  if (typeof adj.contrast === "number" && adj.contrast !== 100) {
    parts.push(`contrast(${Math.max(50, Math.min(160, adj.contrast))}%)`);
  }
  if (typeof adj.saturate === "number" && adj.saturate !== 100) {
    parts.push(`saturate(${Math.max(0, Math.min(180, adj.saturate))}%)`);
  }
  switch (adj.filter) {
    case "warm":
      parts.push("sepia(24%) saturate(112%)");
      break;
    case "cool":
      parts.push("hue-rotate(-8deg) saturate(95%) brightness(102%)");
      break;
    case "vintage":
      parts.push("sepia(45%) contrast(92%) brightness(98%)");
      break;
    case "bw":
      parts.push("grayscale(100%) contrast(108%)");
      break;
    default:
      break;
  }
  return parts.length > 0 ? parts.join(" ") : undefined;
}

export function buildCoverImageTransformCss(
  adj?: CoverImageAdjustments,
): string | undefined {
  if (!adj) return undefined;
  const zoom = typeof adj.zoom === "number" ? Math.max(1, Math.min(2.2, adj.zoom)) : 1;
  const maxPan = Math.max(0, (zoom - 1) * 50);
  const offsetX =
    typeof adj.offsetX === "number" ? Math.max(-maxPan, Math.min(maxPan, adj.offsetX)) : 0;
  const offsetY =
    typeof adj.offsetY === "number" ? Math.max(-maxPan, Math.min(maxPan, adj.offsetY)) : 0;
  if (zoom === 1 && offsetX === 0 && offsetY === 0) return undefined;
  return `translate(${offsetX}%, ${offsetY}%) scale(${zoom})`;
}

export interface CustomHandwritingFontEmbed {
  name: string;
  ttfBase64: string;
}

export type CardFontId =
  | "sf-serif"
  | "sf-pro"
  | "sf-rounded"
  | "sf-mono"
  | "playfair"
  | "lora"
  | "dm-sans"
  | "handwritten"
  | "custom-handwriting";

export const CARD_FONT_OPTIONS: Array<{
  id: CardFontId;
  label: string;
  sample: string;
  family: string;
}> = [
  {
    id: "sf-serif",
    label: "New York",
    sample: "Aa",
    family: '"New York", "Iowan Old Style", Georgia, "Times New Roman", serif',
  },
  {
    id: "sf-pro",
    label: "SF Pro",
    sample: "Aa",
    family:
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI", system-ui, sans-serif',
  },
  {
    id: "sf-rounded",
    label: "SF Rounded",
    sample: "Aa",
    family:
      '"SF Pro Rounded", ui-rounded, "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", system-ui, sans-serif',
  },
  {
    id: "sf-mono",
    label: "SF Mono",
    sample: "Aa",
    family: '"SF Mono", ui-monospace, Menlo, Monaco, Consolas, monospace',
  },
  {
    id: "playfair",
    label: "Playfair",
    sample: "Aa",
    family: 'var(--font-playfair), "Playfair Display", Georgia, serif',
  },
  {
    id: "lora",
    label: "Lora",
    sample: "Aa",
    family: 'var(--font-lora), Lora, Georgia, serif',
  },
  {
    id: "dm-sans",
    label: "DM Sans",
    sample: "Aa",
    family: 'var(--font-dm-sans), "DM Sans", system-ui, sans-serif',
  },
  {
    id: "handwritten",
    label: "Caveat",
    sample: "Aa",
    family: 'var(--font-caveat), "Snell Roundhand", "Segoe Script", cursive',
  },
];

export function getCardFontStack(fontId?: CardFontId): string {
  if (fontId === "custom-handwriting") {
    return `"${CUSTOM_HANDWRITING_FONT_FAMILY}", var(--font-caveat), "Snell Roundhand", cursive`;
  }
  return (
    CARD_FONT_OPTIONS.find((f) => f.id === fontId)?.family ??
    CARD_FONT_OPTIONS[0].family
  );
}

export type CardTextFieldKey =
  | "left-note"
  | "recipient"
  | "headline"
  | "body"
  | "signature";

export const CARD_FIELD_FONT_LIMITS: Record<
  CardTextFieldKey,
  { defaultPt: number; minPt: number; maxPt: number; label: string }
> = {
  "left-note": { defaultPt: 12, minPt: 8, maxPt: 22, label: "Letter" },
  recipient: { defaultPt: 9, minPt: 7, maxPt: 16, label: "Recipient" },
  headline: { defaultPt: 18, minPt: 10, maxPt: 28, label: "Headline" },
  body: { defaultPt: 12, minPt: 8, maxPt: 22, label: "Message" },
  signature: { defaultPt: 12, minPt: 8, maxPt: 22, label: "Signature" },
};

export function resolveCardFontSizePt(
  payload: Pick<CardPayload, "textFontSizePt" | "textSizeScale">,
): number {
  if (
    typeof payload.textFontSizePt === "number" &&
    Number.isFinite(payload.textFontSizePt)
  ) {
    return Math.round(
      Math.max(MIN_CARD_FONT_SIZE_PT, Math.min(MAX_CARD_FONT_SIZE_PT, payload.textFontSizePt)),
    );
  }
  if (payload.textSizeScale === "sm") return 10;
  if (payload.textSizeScale === "lg") return 14;
  return DEFAULT_CARD_FONT_SIZE_PT;
}

export function resolveFieldFontSizePt(
  payload: Pick<CardPayload, "textFontSizePt" | "textSizeScale" | "textFieldSizesPt">,
  field: CardTextFieldKey,
): number {
  const limits = CARD_FIELD_FONT_LIMITS[field];
  const override = payload.textFieldSizesPt?.[field];
  if (typeof override === "number" && Number.isFinite(override)) {
    return Math.round(Math.max(limits.minPt, Math.min(limits.maxPt, override)));
  }
  const baseFactor = resolveCardFontSizePt(payload) / DEFAULT_CARD_FONT_SIZE_PT;
  return Math.round(
    Math.max(limits.minPt, Math.min(limits.maxPt, limits.defaultPt * baseFactor)),
  );
}

export function getCardTypographyCqw(
  scaleOrPt: CardTextSizeScale | number = "md",
  fieldSizes?: Partial<Record<CardTextFieldKey, number>>,
): {
  recipient: number;
  headline: number;
  body: number;
  signature: number;
  leftNote: number;
} {
  const factor =
    typeof scaleOrPt === "number"
      ? Math.max(MIN_CARD_FONT_SIZE_PT, Math.min(MAX_CARD_FONT_SIZE_PT, scaleOrPt)) /
        DEFAULT_CARD_FONT_SIZE_PT
      : scaleOrPt === "sm"
        ? 0.86
        : scaleOrPt === "lg"
          ? 1.18
          : 1;

  const customPtToCqw = (field: CardTextFieldKey, fallbackCqw: number) => {
    const val = fieldSizes?.[field];
    if (typeof val !== "number" || !Number.isFinite(val)) return fallbackCqw;
    const limits = CARD_FIELD_FONT_LIMITS[field];
    const clamped = Math.max(limits.minPt, Math.min(limits.maxPt, val));
    return clamped * 0.34;
  };

  return {
    recipient: customPtToCqw("recipient", 3.0 * factor),
    headline: customPtToCqw("headline", 6.0 * factor),
    body: customPtToCqw("body", 3.85 * factor),
    signature: customPtToCqw("signature", 3.85 * factor),
    leftNote: customPtToCqw("left-note", 4.15 * factor),
  };
}

/**
 * Container-query proportional typography sizes (`cqw`) so text matches 1:1
 * between Compose Studio (whether Full Spread, Single Page, or zoomed) and 3D Preview.
 */
export function getCardTypographySizes(
  scaleOrPt: CardTextSizeScale | number = "md",
  fieldSizes?: Partial<Record<CardTextFieldKey, number>>,
): {
  recipient: string;
  headline: string;
  body: string;
  signature: string;
  leftNote: string;
} {
  const cqw = getCardTypographyCqw(scaleOrPt, fieldSizes);
  return {
    recipient: `${cqw.recipient.toFixed(2)}cqw`,
    headline: `${cqw.headline.toFixed(2)}cqw`,
    body: `${cqw.body.toFixed(2)}cqw`,
    signature: `${cqw.signature.toFixed(2)}cqw`,
    leftNote: `${cqw.leftNote.toFixed(2)}cqw`,
  };
}

export const INSIDE_TEXT_COLORS = [
  "#2D2620",
  "#4A3B31",
  "#9E1F28",
  "#1B4D3E",
  "#1E3A8A",
  "#6D28D9",
  "#9A6B2F",
] as const;

export const COVER_TEXT_COLORS = [
  "#FFFFFF",
  "#FEF3C7",
  "#1F2937",
  "#E11D48",
  "#D4AF37",
  "#1E3A8A",
] as const;

export function isLightHexColor(hex?: string): boolean {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return true;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 >= 0.55;
}

export function getCoverTextGlassCss(textColorHex?: string): {
  background: string;
  border: string;
  backdropFilter: string;
  boxShadow: string;
  textShadow: string;
} {
  if (isLightHexColor(textColorHex)) {
    return {
      background:
        "linear-gradient(135deg, rgba(255, 255, 255, 0.30) 0%, rgba(255, 255, 255, 0.14) 50%, rgba(18, 22, 32, 0.26) 100%)",
      border: "1px solid rgba(255, 255, 255, 0.54)",
      backdropFilter: "blur(14px) saturate(180%) brightness(1.04)",
      boxShadow:
        "0 8px 24px rgba(0, 0, 0, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.70), inset 0 -1px 0 rgba(255, 255, 255, 0.18)",
      textShadow: "0 1px 4px rgba(0, 0, 0, 0.32)",
    };
  }
  return {
    background:
      "linear-gradient(135deg, rgba(255, 255, 255, 0.66) 0%, rgba(255, 255, 255, 0.36) 55%, rgba(255, 255, 255, 0.48) 100%)",
    border: "1px solid rgba(255, 255, 255, 0.80)",
    backdropFilter: "blur(16px) saturate(185%)",
    boxShadow:
      "0 8px 24px rgba(15, 23, 42, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 rgba(255, 255, 255, 0.35)",
    textShadow: "0 1px 0 rgba(255, 255, 255, 0.45)",
  };
}

export interface CardTextPreset {
  id: string;
  label: string;
  headline: string;
  body: string;
  signature: string;
  fontFamily: CardFontId;
}

export const CARD_TEXT_PRESETS: CardTextPreset[] = [
  {
    id: "warm-holiday",
    label: "Warm Holiday",
    headline: "Season’s Greetings",
    body: "Wishing you quiet snowy evenings, warm mugs by the fire, and a bright year ahead.",
    signature: "With warmth,",
    fontFamily: "sf-serif",
  },
  {
    id: "happy-birthday",
    label: "Happy Birthday",
    headline: "Happy Birthday!",
    body: "Wishing you a year packed with little joys, good songs, and every bit of happiness.",
    signature: "Cheers,",
    fontFamily: "sf-rounded",
  },
  {
    id: "thank-you",
    label: "Thank You",
    headline: "So Grateful For You",
    body: "Thank you for your kindness, patience, and thoughtfulness—it meant more than words can say.",
    signature: "With gratitude,",
    fontFamily: "sf-serif",
  },
  {
    id: "thinking-of-you",
    label: "Thinking of You",
    headline: "Sending Warm Thoughts",
    body: "Just wanted to drop a little note to say hello and remind you I’m cheering you on from afar.",
    signature: "Always,",
    fontFamily: "handwritten",
  },
  {
    id: "cozy-winter",
    label: "Cozy Winter",
    headline: "Stay Cozy",
    body: "Here’s to slow mornings, soft snowfall, and the sweetest moments with the people you love.",
    signature: "Warmly,",
    fontFamily: "sf-pro",
  },
  {
    id: "short-sweet",
    label: "Short & Sweet",
    headline: "For You",
    body: "Hope this brings a big smile to your day.",
    signature: "Love,",
    fontFamily: "sf-mono",
  },
];

export type InkTool = "fountain" | "calligraphy" | "pencil" | "marker";

export const INK_TOOLS: Array<{ id: InkTool; label: string; hint: string }> = [
  { id: "fountain", label: "Pen", hint: "Fountain pen" },
  { id: "calligraphy", label: "Calligraphy", hint: "Calligraphy nib" },
  { id: "pencil", label: "Pencil", hint: "Graphite pencil" },
  { id: "marker", label: "Marker", hint: "Felt marker" },
];

export interface StrokePoint {
  x: number;
  y: number;
  p: number;
}

export interface InkStroke {
  id: string;
  color: string;
  size: number;
  tool?: InkTool;
  points: StrokePoint[];
}

export type StickerSurface = "front" | "left" | "right" | "back";

export interface PlacedSticker {
  id: string;
  stickerId: string;
  surface: StickerSurface;
  /** X coordinate inside 420x580 card viewBox */
  x: number;
  /** Y coordinate inside 420x580 card viewBox */
  y: number;
  scale: number;
  rotation: number;
  flipX?: boolean;
  flipY?: boolean;
  pokemonId?: number;
  imageUrl?: string;
  customDataUrl?: string;
}

export interface CardPayload {
  v: 1;
  themeId: string;
  envelopeThemeId?: EnvelopeThemeId;
  envelopeColorHex?: string;
  waxSealColorHex?: string;
  waxSealIcon?: WaxSealIconId;
  variantId?: string;
  giftSlotText?: string;
  customCoverDataUrl?: string;
  coverAdjustments?: CoverImageAdjustments;
  coverText?: CoverTextOverlay;
  customBulbs?: LightBulbSpec[];
  musicTrackId?: MusicTrackId;
  customYoutube?: CustomYoutubeInput;
  musicPlayback?: MusicPlaybackSettings;
  giftCard?: GiftCardInsert;
  encryptedGiftCard?: EncryptedGiftCardBlob;
  stickers?: PlacedSticker[];
  recipient: string;
  greetingHeadline: string;
  greetingBody: string;
  signature: string;
  leftNote?: string;
  leftNoteAlign?: "left" | "center";
  textSizeScale?: CardTextSizeScale;
  textFontSizePt?: number;
  textFieldSizesPt?: Partial<Record<CardTextFieldKey, number>>;
  textColorHex?: string;
  fontFamily?: CardFontId;
  customFont?: CustomHandwritingFontEmbed;
  customFontDraft?: {
    name: string;
    weight: "thin" | "regular" | "bold";
    glyphs: Record<string, InkStroke[]>;
  };
  leftStrokes: InkStroke[];
  rightStrokes: InkStroke[];
}

export interface InkColorOption {
  id: string;
  label: string;
  hex: string;
}

export const INK_COLORS: InkColorOption[] = [
  { id: "charcoal", label: "Charcoal", hex: "#1F2328" },
  { id: "warm-ink", label: "Warm Ink", hex: "#4A3525" },
  { id: "festive-red", label: "Festive Red", hex: "#B91C1C" },
  { id: "forest-green", label: "Forest Green", hex: "#1B4D3E" },
  { id: "midnight-blue", label: "Midnight Blue", hex: "#1E3A5F" },
  { id: "antique-gold", label: "Antique Gold", hex: "#9A6B2F" },
];

export interface BrushSizeOption {
  id: "fine" | "medium" | "bold";
  label: string;
  size: number;
}

export const BRUSH_SIZES: BrushSizeOption[] = [
  { id: "fine", label: "Fine", size: 3.2 },
  { id: "medium", label: "Medium", size: 5.2 },
  { id: "bold", label: "Bold", size: 8.0 },
];

function sampleWaveStroke(
  id: string,
  color: string,
  size: number,
  anchors: Array<[number, number, number]>
): InkStroke {
  const points: StrokePoint[] = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const [x0, y0, p0] = anchors[i];
    const [x1, y1, p1] = anchors[i + 1];
    const steps = 6;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      points.push({
        x: Math.round((x0 + (x1 - x0) * t) * 10) / 10,
        y: Math.round((y0 + (y1 - y0) * t) * 10) / 10,
        p: Math.round((p0 + (p1 - p0) * t) * 100) / 100,
      });
    }
  }
  const last = anchors[anchors.length - 1];
  points.push({ x: last[0], y: last[1], p: last[2] });
  return { id, color, size, points };
}

/**
 * Generates an inviting starter greeting card with expressive sample handwriting
 * on the inside-left panel so first-time viewers immediately see stroke playback.
 */
export function createDefaultCardPayload(themeId = "default"): CardPayload {
  const leftStrokes: InkStroke[] = [
    // Cursive "Warm"
    sampleWaveStroke("demo-1", "#4A3525", 5.2, [
      [74, 188, 0.35],
      [82, 232, 0.72],
      [96, 198, 0.55],
      [108, 232, 0.76],
      [126, 184, 0.42],
    ]),
    sampleWaveStroke("demo-2", "#4A3525", 4.8, [
      [130, 224, 0.48],
      [142, 214, 0.65],
      [148, 228, 0.7],
      [158, 216, 0.55],
      [168, 228, 0.65],
      [180, 216, 0.58],
      [192, 226, 0.65],
      [205, 214, 0.52],
      [216, 228, 0.64],
    ]),
    // "Wishes"
    sampleWaveStroke("demo-3", "#4A3525", 5.2, [
      [112, 272, 0.36],
      [120, 314, 0.76],
      [134, 282, 0.56],
      [146, 314, 0.78],
      [162, 270, 0.44],
    ]),
    sampleWaveStroke("demo-4", "#4A3525", 4.8, [
      [172, 296, 0.5],
      [176, 312, 0.68],
      [190, 298, 0.58],
      [204, 312, 0.66],
      [216, 268, 0.52],
      [220, 312, 0.72],
      [234, 298, 0.56],
      [246, 312, 0.68],
      [260, 298, 0.56],
      [272, 310, 0.42],
    ]),
    // Dot on the 'i'
    sampleWaveStroke("demo-5", "#B91C1C", 5.2, [
      [172, 274, 0.65],
      [173, 276, 0.75],
    ]),
    // Festive star flourish below
    sampleWaveStroke("demo-6", "#9A6B2F", 4.0, [
      [196, 368, 0.4],
      [206, 396, 0.72],
      [216, 368, 0.42],
    ]),
    sampleWaveStroke("demo-7", "#9A6B2F", 4.0, [
      [182, 382, 0.4],
      [230, 382, 0.62],
    ]),
    // Gentle underline flourish
    sampleWaveStroke("demo-8", "#B91C1C", 4.2, [
      [96, 342, 0.3],
      [176, 336, 0.68],
      [256, 338, 0.58],
      [318, 332, 0.25],
    ]),
  ];

  return {
    v: 1,
    themeId,
    musicTrackId: DEFAULT_MUSIC_TRACK_ID,
    recipient: "Friend",
    greetingHeadline: "Season’s Greetings",
    greetingBody:
      "Wishing you quiet snowy evenings, warm mugs by the fire, and a bright year ahead.",
    signature: "With warmth,\nPostd",
    leftStrokes,
    rightStrokes: [],
  };
}

export function createBlankCardPayload(themeId = "default"): CardPayload {
  return {
    v: 1,
    themeId,
    musicTrackId: DEFAULT_MUSIC_TRACK_ID,
    recipient: "",
    greetingHeadline: "Season’s Greetings",
    greetingBody:
      "Wishing you quiet snowy evenings, warm mugs by the fire, and a bright year ahead.",
    signature: "With warmth,",
    leftStrokes: [],
    rightStrokes: [],
  };
}
