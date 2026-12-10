export type AnimationPreset =
  | "twinkling-bulbs"
  | "iridescent-shimmer"
  | "snow-parallax"
  | "foil-tilt"
  | "layered-depth"
  | "tile-stagger"
  | "pocket-reveal";

export interface ThemeVariant {
  id: string;
  label: string;
}

export interface ThemeInteractiveProps {
  hasBulbMap?: boolean;
  bulbCount?: number;
  bulbPalette?: string[];
  tiltSpecularSheen?: boolean;
  glitterDensity?: "subtle" | "medium" | "high";
  optionalAudioChime?: boolean;
  snowCanvas?: boolean;
  snowColor?: string;
  parallaxTilt?: boolean;
  foilPalette?: string[];
  comicBackdrop?: boolean;
  zLayers?: string[];
  tiltDepthPx?: number;
  gridCols?: number;
  gridRows?: number;
  hoverSpringPop?: boolean;
  warmVignette?: boolean;
  hasDigitalGiftSlot?: boolean;
  slotSupportsLinkOrCode?: boolean;
  supportsCustomUpload?: boolean;
}

export interface ThemeAssets {
  front?: string;
  insideRight?: string;
}

export interface ArtistCredit {
  name: string;
  handle?: string;
  url?: string;
  bio?: string;
}

export interface ThemeEnvelopeSpec {
  colorHex: string;
  flapColorHex: string;
  textColorHex: string;
  linerPattern: "stars" | "snowflakes" | "stripes";
  frontAsset?: string;
  flapAsset?: string;
}

export interface PrivateCatalogEntry {
  id: string;
  title: string;
  series: string;
  aspectRatio: string;
  paperBaseHex: string;
  frontCopy: string;
  insideCopy: string;
  physicalFinish: string;
  animationPreset: AnimationPreset;
  variants?: ThemeVariant[];
  interactiveProps?: ThemeInteractiveProps;
  assets?: ThemeAssets;
  envelope?: ThemeEnvelopeSpec;
  artist?: ArtistCredit;
}

export interface PrivateThemeCatalog {
  licenseScope: string;
  excludeFromMitRepo: boolean;
  themes: PrivateCatalogEntry[];
}

export interface LightBulbSpec {
  id: string;
  cx: number;
  cy: number;
  color: string;
  glowColor: string;
  angle: number;
}

export interface CardThemePalette {
  paperBg: string;
  paperInnerBg: string;
  inkPrimary: string;
  accent: string;
  goldFoil: string;
  backdropGradient: string;
}

export interface CardThemeGreeting {
  recipientPlaceholder: string;
  headline: string;
  body: string;
  signature: string;
}

export interface CardTheme {
  id: string;
  name: string;
  description: string;
  isPrivate?: boolean;
  series?: string;
  aspectRatio: string;
  frontCopy?: string;
  insideCopy?: string;
  physicalFinish?: string;
  animationPreset: AnimationPreset;
  variants?: ThemeVariant[];
  interactiveProps?: ThemeInteractiveProps;
  assets?: ThemeAssets;
  envelope?: ThemeEnvelopeSpec;
  artist?: ArtistCredit;
  palette: CardThemePalette;
  defaultGreeting: CardThemeGreeting;
  bulbs: LightBulbSpec[];
  /**
   * Renders the front cover SVG markup (`0 0 420 580`) with bulb sockets ready
   * for interactive React bulb overlays.
   */
  renderCoverBaseSvg: () => string;
  /**
   * Renders the complete front cover SVG (`0 0 420 580`) including illuminated
   * bulbs, used for standalone HTML and printable PDF exports.
   */
  renderCoverFullSvg: (litBulbIds?: string[]) => string;
  /**
   * Minimalist vector motif rendered at the top of the inside-right panel.
   */
  renderInsideRightMotifSvg: () => string;
  /**
   * Minimalist colophon artwork rendered on the outside back cover for duplex PDFs.
   */
  renderBackCoverSvg: () => string;
}
