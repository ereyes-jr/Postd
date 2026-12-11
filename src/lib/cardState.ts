import type { LightBulbSpec } from "@/themes/types";
import {
  DEFAULT_MUSIC_TRACK_ID,
  type CustomYoutubeInput,
  type MusicPlaybackSettings,
  type MusicTrackId,
} from "@/lib/music";
import type { EnvelopeThemeId } from "@/lib/envelopes";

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

/**
 * Container-query proportional typography sizes (`cqw`) so text matches 1:1
 * between Compose Studio (whether Full Spread, Single Page, or zoomed) and 3D Preview.
 */
export function getCardTypographySizes(scale: CardTextSizeScale = "md"): {
  recipient: string;
  headline: string;
  body: string;
  signature: string;
  leftNote: string;
} {
  const factor = scale === "sm" ? 0.86 : scale === "lg" ? 1.18 : 1;
  return {
    recipient: `${(3.0 * factor).toFixed(2)}cqw`,
    headline: `${(6.0 * factor).toFixed(2)}cqw`,
    body: `${(3.85 * factor).toFixed(2)}cqw`,
    signature: `${(3.85 * factor).toFixed(2)}cqw`,
    leftNote: `${(4.15 * factor).toFixed(2)}cqw`,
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
  variantId?: string;
  giftSlotText?: string;
  customCoverDataUrl?: string;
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
