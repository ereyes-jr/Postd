import { defaultTheme } from "@/themes/default";
import { EXTRA_PUBLIC_THEMES } from "@/themes/collection";
import { renderWinterFallbackCoverSvg } from "@/themes/fallbacks";
import { privateThemes } from "@/themes/privateRegistry.generated";
import { privateSnoopyCatalog } from "@/themes/privateCatalog.generated";
import type {
  CardTheme,
  PrivateCatalogEntry,
  ThemeEnvelopeSpec,
} from "@/themes/types";
import { HANGING_LIGHTS_BULBS } from "./hangingLightsBulbs";

export const DEFAULT_THEME_ID = defaultTheme.id;

/**
 * Public flag controlling whether local private themes (`private-themes/snoopy-catalog.json`
 * and `src/themes/private/`) are merged with the open-source public starter themes.
 */
export const IS_PRIVATE_THEMES_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_PRIVATE_THEMES === "true";

export const PREFERRED_DEFAULT_THEME_ID =
  IS_PRIVATE_THEMES_ENABLED && privateSnoopyCatalog?.themes?.[0]?.id
    ? privateSnoopyCatalog.themes[0].id
    : defaultTheme.id;

export const PUBLIC_THEMES: CardTheme[] = [defaultTheme, ...EXTRA_PUBLIC_THEMES];

function renderCleanBackCoverSvg(paperHex: string, accentGold: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect x="0" y="0" width="420" height="580" fill="${escapeXml(paperHex)}" />
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="${escapeXml(
    accentGold
  )}" stroke-width="1" opacity="0.52" />
  <line x1="158" y1="452" x2="194" y2="452" stroke="${escapeXml(
    accentGold
  )}" stroke-width="1" opacity="0.55" />
  <path d="M 210 441 L 212.5 449.5 L 221 452 L 212.5 454.5 L 210 463 L 207.5 454.5 L 199 452 L 207.5 449.5 Z" fill="${escapeXml(
    accentGold
  )}" opacity="0.72" />
  <line x1="226" y1="452" x2="262" y2="452" stroke="${escapeXml(
    accentGold
  )}" stroke-width="1" opacity="0.55" />
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isDarkHex(hex: string): boolean {
  const cleaned = hex.replace("#", "");
  if (cleaned.length !== 6) return false;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.52;
}

function buildDesignerEnvelope(entry: PrivateCatalogEntry): ThemeEnvelopeSpec {
  if (entry.envelope) return entry.envelope;

  if (entry.paperBaseHex.toUpperCase() === "#2C5E8A") {
    return {
      colorHex: "#244C70",
      flapColorHex: "#1E4160",
      textColorHex: "#F8FAFC",
      linerPattern: "snowflakes",
    };
  }
  if (
    entry.animationPreset === "iridescent-shimmer" ||
    entry.animationPreset === "snow-parallax"
  ) {
    return {
      colorHex: "#F6F1E5",
      flapColorHex: "#EDE5D4",
      textColorHex: "#4A3525",
      linerPattern: "snowflakes",
    };
  }
  if (entry.animationPreset === "tile-stagger") {
    return {
      colorHex: "#1E4D3B",
      flapColorHex: "#173D2E",
      textColorHex: "#FAF5EB",
      linerPattern: "stripes",
    };
  }
  return {
    colorHex: "#A6212A",
    flapColorHex: "#8F1B23",
    textColorHex: "#FDF8EE",
    linerPattern: "stars",
  };
}

function adaptCatalogEntryToCardTheme(entry: PrivateCatalogEntry): CardTheme {
  const darkPaper = isDarkHex(entry.paperBaseHex);
  const accentGold = darkPaper ? "#E2C378" : "#B68B42";
  const bulbs = entry.interactiveProps?.hasBulbMap ? HANGING_LIGHTS_BULBS : [];

  const headline = entry.frontCopy || entry.title;
  const body =
    entry.insideCopy ||
    "Wishing you warm holiday moments and bright memories all season long.";

  return {
    id: entry.id,
    name: entry.title,
    description: `${entry.series} · ${entry.physicalFinish.replace(/-/g, " ")}`,
    isPrivate: true,
    series: entry.series,
    aspectRatio: entry.aspectRatio || "5 / 7.18",
    frontCopy: entry.frontCopy,
    insideCopy: entry.insideCopy,
    physicalFinish: entry.physicalFinish,
    animationPreset: entry.animationPreset,
    variants: entry.variants,
    interactiveProps: entry.interactiveProps,
    assets: entry.assets,
    envelope: buildDesignerEnvelope(entry),
    palette: {
      paperBg: entry.paperBaseHex,
      paperInnerBg: "#FCF9F2",
      inkPrimary: "#2A211B",
      accent: entry.interactiveProps?.foilPalette?.[0] ?? "#B91C1C",
      goldFoil: entry.interactiveProps?.foilPalette?.[1] ?? "#C29B52",
      backdropGradient: darkPaper
        ? "radial-gradient(circle at 50% 25%, #1B3B5C 0%, #0D1E32 65%, #07101C 100%)"
        : "radial-gradient(circle at 50% 25%, #1E293B 0%, #0F172A 65%, #090D16 100%)",
    },
    defaultGreeting: {
      recipientPlaceholder: "Friend",
      headline,
      body,
      signature: "With warmth,",
    },
    bulbs,
    renderCoverBaseSvg: () => renderWinterFallbackCoverSvg(entry, false, bulbs),
    renderCoverFullSvg: (litBulbIds?: string[]) =>
      renderWinterFallbackCoverSvg(entry, true, bulbs, litBulbIds),
    renderInsideRightMotifSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 68" width="320" height="68">
  <line x1="36" y1="34" x2="132" y2="34" stroke="#C29B52" stroke-width="1" opacity="0.7" />
  <line x1="188" y1="34" x2="284" y2="34" stroke="#C29B52" stroke-width="1" opacity="0.7" />
  <path d="M 160 14 L 164 29 L 179 34 L 164 39 L 160 54 L 156 39 L 141 34 L 156 29 Z" fill="#D4AF37" opacity="0.82" />
</svg>`,
    renderBackCoverSvg: () => renderCleanBackCoverSvg(entry.paperBaseHex, accentGold),
  };
}

/**
 * Returns all active themes. When NEXT_PUBLIC_ENABLE_PRIVATE_THEMES !== "true",
 * only open-source public placeholder themes are returned so public MIT builds
 * never require or expose `private-themes/`.
 */
export function getAvailableThemes(): CardTheme[] {
  if (!IS_PRIVATE_THEMES_ENABLED) {
    return PUBLIC_THEMES;
  }

  const catalogThemes = (privateSnoopyCatalog?.themes ?? []).map(
    adaptCatalogEntryToCardTheme
  );

  const merged = [...PUBLIC_THEMES];
  for (const theme of [...catalogThemes, ...privateThemes]) {
    if (!merged.some((existing) => existing.id === theme.id)) {
      merged.push(theme);
    }
  }
  return merged;
}

export const ALL_THEMES: CardTheme[] = getAvailableThemes();

export function getThemeById(id?: string | null): CardTheme {
  const themes = getAvailableThemes();
  if (!id) return themes[0] ?? defaultTheme;
  return themes.find((theme) => theme.id === id) ?? themes[0] ?? defaultTheme;
}

export function parseAspectRatio(ratio?: string): number {
  if (!ratio) return 420 / 580;
  const parts = ratio.split("/").map((p) => Number(p.trim()));
  if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1]) && parts[1] > 0) {
    return parts[0] / parts[1];
  }
  return 420 / 580;
}
