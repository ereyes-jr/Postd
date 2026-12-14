import type { ArtistCredit, CardTheme, ThemeEnvelopeSpec } from "@/themes/types";

export type EnvelopeThemeId =
  | "match"
  | "crimson"
  | "kraft"
  | "blush"
  | "midnight"
  | "sage"
  | "cream"
  | "forest"
  | "lavender";

export interface ResolvedEnvelopeSpec extends ThemeEnvelopeSpec {
  sealHex: string;
}

export interface EnvelopePreset {
  id: EnvelopeThemeId;
  label: string;
  swatchHex: string;
  spec?: ResolvedEnvelopeSpec;
  artist?: ArtistCredit;
}

const DEFAULT_ENVELOPE_SPEC: ResolvedEnvelopeSpec = {
  colorHex: "#9E1F28",
  flapColorHex: "#8C1A22",
  textColorHex: "#FDF8EE",
  linerPattern: "stars",
  sealHex: "#DC2626",
};

export const ENVELOPE_THEMES: EnvelopePreset[] = [
  { id: "match", label: "Auto (Theme)", swatchHex: "#9E1F28" },
  {
    id: "crimson",
    label: "Crimson",
    swatchHex: "#9E1F28",
    spec: {
      colorHex: "#9E1F28",
      flapColorHex: "#8C1A22",
      textColorHex: "#FDF8EE",
      linerPattern: "stars",
      sealHex: "#DC2626",
    },
  },
  {
    id: "kraft",
    label: "Kraft",
    swatchHex: "#B08968",
    spec: {
      colorHex: "#B08968",
      flapColorHex: "#9C7454",
      textColorHex: "#3D2817",
      linerPattern: "stripes",
      sealHex: "#B91C1C",
    },
  },
  {
    id: "blush",
    label: "Blush",
    swatchHex: "#D98C99",
    spec: {
      colorHex: "#D98C99",
      flapColorHex: "#C47583",
      textColorHex: "#FFF5F7",
      linerPattern: "stars",
      sealHex: "#9F1239",
    },
  },
  {
    id: "midnight",
    label: "Midnight",
    swatchHex: "#1B2A4A",
    spec: {
      colorHex: "#1B2A4A",
      flapColorHex: "#131F38",
      textColorHex: "#F1F5F9",
      linerPattern: "snowflakes",
      sealHex: "#B45309",
    },
  },
  {
    id: "sage",
    label: "Sage",
    swatchHex: "#5C7A67",
    spec: {
      colorHex: "#5C7A67",
      flapColorHex: "#4A6654",
      textColorHex: "#F4F9F4",
      linerPattern: "stars",
      sealHex: "#92400E",
    },
  },
  {
    id: "cream",
    label: "Ivory",
    swatchHex: "#EDE4D4",
    spec: {
      colorHex: "#F3ECE0",
      flapColorHex: "#E5DACA",
      textColorHex: "#2D2620",
      linerPattern: "stripes",
      sealHex: "#B91C1C",
    },
  },
  {
    id: "forest",
    label: "Evergreen",
    swatchHex: "#1A4D3E",
    spec: {
      colorHex: "#1A4D3E",
      flapColorHex: "#133C30",
      textColorHex: "#ECFDF5",
      linerPattern: "snowflakes",
      sealHex: "#B91C1C",
    },
  },
  {
    id: "lavender",
    label: "Wisteria",
    swatchHex: "#8C7BA6",
    spec: {
      colorHex: "#8C7BA6",
      flapColorHex: "#786791",
      textColorHex: "#FAF5FF",
      linerPattern: "stars",
      sealHex: "#86198F",
    },
  },
];

export const VALID_ENVELOPE_THEMES = new Set<EnvelopeThemeId>(
  ENVELOPE_THEMES.map((t) => t.id),
);

export function isValidHexColor(hex?: string): hex is string {
  return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex);
}

function toHexChannel(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
}

function parseHexRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

export function deriveCustomEnvelopeSpec(
  hex: string,
  base: ResolvedEnvelopeSpec,
): ResolvedEnvelopeSpec {
  const [r, g, b] = parseHexRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const flapColorHex =
    lum < 0.14
      ? `#${toHexChannel(r + 24)}${toHexChannel(g + 24)}${toHexChannel(b + 24)}`
      : `#${toHexChannel(r * 0.85)}${toHexChannel(g * 0.85)}${toHexChannel(b * 0.85)}`;

  const textColorHex = lum > 0.62 ? "#2D2620" : "#FDF8EE";

  let sealHex = base.sealHex;
  if (isValidHexColor(base.sealHex)) {
    const [sr, sg, sb] = parseHexRgb(base.sealHex);
    const dist = Math.hypot(r - sr, g - sg, b - sb);
    if (dist < 48) {
      sealHex = "#D4AF37";
    }
  }

  return {
    ...base,
    colorHex: hex.toUpperCase(),
    flapColorHex,
    textColorHex,
    sealHex,
  };
}

export type WaxSealIconId =
  | "star"
  | "heart"
  | "blossom"
  | "snow"
  | "crown"
  | "initial";

export const WAX_SEAL_COLORS = [
  "#B91C1C",
  "#D4AF37",
  "#BE185D",
  "#1B4D3E",
  "#1E3A8A",
  "#6D28D9",
  "#EDE4D4",
] as const;

export const WAX_SEAL_ICONS: Array<{
  id: WaxSealIconId;
  label: string;
  glyph: string;
}> = [
  { id: "star", label: "Star", glyph: "✦" },
  { id: "heart", label: "Heart", glyph: "♥" },
  { id: "blossom", label: "Blossom", glyph: "✿" },
  { id: "snow", label: "Snowflake", glyph: "❄" },
  { id: "crown", label: "Crown", glyph: "♛" },
  { id: "initial", label: "Initial", glyph: "A" },
];

export const VALID_WAX_SEAL_ICONS = new Set<WaxSealIconId>(
  WAX_SEAL_ICONS.map((i) => i.id),
);

export function resolveWaxSealGlyph(
  icon?: WaxSealIconId,
  recipient?: string,
): string {
  if (icon === "initial") {
    const cleaned = (recipient ?? "").trim();
    const match = cleaned.match(/[A-Za-z0-9]/);
    return match ? match[0].toUpperCase() : "✦";
  }
  return WAX_SEAL_ICONS.find((i) => i.id === icon)?.glyph ?? "✦";
}

export function buildWaxSealAppearance(sealHex: string): {
  background: string;
  textColor: string;
  borderColor: string;
} {
  const safeHex = isValidHexColor(sealHex) ? sealHex : "#DC2626";
  const [r, g, b] = parseHexRgb(safeHex);
  const hiR = toHexChannel(r + (255 - r) * 0.22);
  const hiG = toHexChannel(g + (255 - g) * 0.22);
  const hiB = toHexChannel(b + (255 - b) * 0.22);
  const loR = toHexChannel(r * 0.56);
  const loG = toHexChannel(g * 0.56);
  const loB = toHexChannel(b * 0.56);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  return {
    background: `radial-gradient(circle at 32% 28%, #${hiR}${hiG}${hiB} 0%, ${safeHex} 48%, #${loR}${loG}${loB} 100%)`,
    textColor: lum > 0.64 ? "#4A3525" : "#FEF3C7",
    borderColor: lum > 0.64 ? "#C5A059" : "#E2C378",
  };
}

export function resolveEnvelopeSpec(
  theme: CardTheme,
  envelopeThemeId?: EnvelopeThemeId,
  customColorHex?: string,
  customSealColorHex?: string,
): ResolvedEnvelopeSpec {
  const base: ResolvedEnvelopeSpec = {
    ...DEFAULT_ENVELOPE_SPEC,
    ...(theme.envelope ?? {}),
    sealHex:
      theme.palette.accent ||
      DEFAULT_ENVELOPE_SPEC.sealHex,
  };

  let resolved: ResolvedEnvelopeSpec = base;
  if (isValidHexColor(customColorHex)) {
    resolved = deriveCustomEnvelopeSpec(customColorHex, base);
  } else if (envelopeThemeId && envelopeThemeId !== "match") {
    const preset = ENVELOPE_THEMES.find((t) => t.id === envelopeThemeId);
    if (preset?.spec) {
      resolved = { ...preset.spec };
    }
  }

  if (isValidHexColor(customSealColorHex)) {
    return {
      ...resolved,
      sealHex: customSealColorHex.toUpperCase(),
    };
  }

  return resolved;
}
