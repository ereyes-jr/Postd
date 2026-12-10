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
  { id: "match", label: "Match Card", swatchHex: "#9E1F28" },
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

export function resolveEnvelopeSpec(
  theme: CardTheme,
  envelopeThemeId?: EnvelopeThemeId,
): ResolvedEnvelopeSpec {
  const base: ResolvedEnvelopeSpec = {
    ...DEFAULT_ENVELOPE_SPEC,
    ...(theme.envelope ?? {}),
    sealHex:
      theme.palette.accent ||
      DEFAULT_ENVELOPE_SPEC.sealHex,
  };

  if (!envelopeThemeId || envelopeThemeId === "match") {
    return base;
  }

  const preset = ENVELOPE_THEMES.find((t) => t.id === envelopeThemeId);
  if (!preset?.spec) return base;

  return {
    ...preset.spec,
  };
}
