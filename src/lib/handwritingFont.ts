"use client";

import { useSyncExternalStore } from "react";
import * as opentype from "opentype.js";
import getStroke from "perfect-freehand";
import {
  CUSTOM_HANDWRITING_FONT_FAMILY,
  type CardPayload,
  type InkStroke,
} from "./cardState";

export const GLYPH_BOX_W = 120;
export const GLYPH_BOX_H = 140;
export const GLYPH_ASCENDER_Y = 22;
export const GLYPH_XHEIGHT_Y = 58;
export const GLYPH_BASELINE_Y = 104;
export const GLYPH_DESCENDER_Y = 128;

export const FONT_LOWERCASE = "abcdefghijklmnopqrstuvwxyz".split("");
export const FONT_UPPERCASE = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export const FONT_SYMBOLS = "0123456789!?.,'-".split("");
export const ALL_FONT_CHARS = [
  ...FONT_LOWERCASE,
  ...FONT_UPPERCASE,
  ...FONT_SYMBOLS,
];

export type HandwritingFontWeight = "thin" | "regular" | "bold";

export interface SavedHandwritingFont {
  name: string;
  weight: HandwritingFontWeight;
  glyphs: Record<string, InkStroke[]>;
  updatedAt: number;
  ttfBase64?: string;
}

const FONT_STORAGE_KEY = "postd-custom-handwriting-font-v1";
const FONT_UPDATE_EVENT = "postd-custom-font-changed";

const UNITS_PER_EM = 1000;
const FONT_ASCENDER = 800;
const FONT_DESCENDER = -220;
const FONT_SCALE = 8.2;

let cachedServerSnapshot: SavedHandwritingFont | null = null;
let cachedRawJson: string | null | undefined = undefined;
let cachedParsedFont: SavedHandwritingFont | null = null;

function subscribeFontStore(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === FONT_STORAGE_KEY) cb();
  };
  window.addEventListener(FONT_UPDATE_EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(FONT_UPDATE_EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function readSavedHandwritingFont(): SavedHandwritingFont | null {
  if (typeof window === "undefined") return cachedServerSnapshot;
  try {
    const raw = window.localStorage.getItem(FONT_STORAGE_KEY);
    if (raw === cachedRawJson) return cachedParsedFont;
    cachedRawJson = raw;
    if (!raw) {
      cachedParsedFont = null;
      return null;
    }
    const parsed = JSON.parse(raw) as SavedHandwritingFont;
    if (parsed && typeof parsed === "object" && parsed.glyphs) {
      cachedParsedFont = parsed;
      return parsed;
    }
  } catch {
    // Ignore storage access or parse issues
  }
  cachedParsedFont = null;
  return null;
}

export function saveHandwritingFont(font: SavedHandwritingFont): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(font);
    cachedRawJson = serialized;
    cachedParsedFont = font;
    window.localStorage.setItem(FONT_STORAGE_KEY, serialized);
    window.dispatchEvent(new Event(FONT_UPDATE_EVENT));
  } catch {
    // Ignore quota errors
  }
}

export function clearSavedHandwritingFont(): void {
  if (typeof window === "undefined") return;
  try {
    cachedRawJson = null;
    cachedParsedFont = null;
    window.localStorage.removeItem(FONT_STORAGE_KEY);
    window.dispatchEvent(new Event(FONT_UPDATE_EVENT));
  } catch {
    // Ignore restricted contexts
  }
}

export function useSavedHandwritingFont(): SavedHandwritingFont | null {
  return useSyncExternalStore(
    subscribeFontStore,
    readSavedHandwritingFont,
    () => {
      cachedServerSnapshot = null;
      return null;
    },
  );
}

function resolveStrokesForChar(
  ch: string,
  glyphs: Record<string, InkStroke[]>,
): InkStroke[] | null {
  const direct = glyphs[ch];
  if (direct && direct.length > 0) return direct;
  const lower = ch.toLowerCase();
  const upper = ch.toUpperCase();
  if (lower !== ch && glyphs[lower]?.length) return glyphs[lower];
  if (upper !== ch && glyphs[upper]?.length) return glyphs[upper];
  return null;
}

function weightToStrokeSize(weight: HandwritingFontWeight): number {
  if (weight === "thin") return 3.6;
  if (weight === "bold") return 7.4;
  return 5.4;
}

function appendFreehandPolygonToPath(
  path: opentype.Path,
  outline: number[][],
  offsetX: number,
): void {
  const len = outline.length;
  if (len < 3) return;

  const mapX = (px: number) => Math.round(px * FONT_SCALE + offsetX);
  const mapY = (py: number) => Math.round((GLYPH_BASELINE_Y - py) * FONT_SCALE);

  const p0 = outline[0];
  const p1 = outline[1];
  const p2 = outline[2];

  path.moveTo(mapX(p0[0]), mapY(p0[1]));
  path.quadraticCurveTo(
    mapX(p1[0]),
    mapY(p1[1]),
    Math.round((mapX(p1[0]) + mapX(p2[0])) / 2),
    Math.round((mapY(p1[1]) + mapY(p2[1])) / 2),
  );

  for (let i = 2; i < len - 1; i++) {
    const a = outline[i];
    const b = outline[i + 1];
    path.quadraticCurveTo(
      mapX(a[0]),
      mapY(a[1]),
      Math.round((mapX(a[0]) + mapX(b[0])) / 2),
      Math.round((mapY(a[1]) + mapY(b[1])) / 2),
    );
  }

  path.close();
}

export function buildHandwritingTtfBuffer(
  fontName: string,
  glyphs: Record<string, InkStroke[]>,
  weight: HandwritingFontWeight = "regular",
  subsetChars?: Iterable<string>,
): ArrayBuffer {
  const cleanFamily =
    fontName.replace(/[^a-zA-Z0-9 _-]/g, "").trim() || "My Handwriting";
  const strokeSize = weightToStrokeSize(weight);

  const notdefPath = new opentype.Path();
  notdefPath.moveTo(90, 0);
  notdefPath.lineTo(90, 620);
  notdefPath.lineTo(430, 620);
  notdefPath.lineTo(430, 0);
  notdefPath.close();

  const glyphList: opentype.Glyph[] = [
    new opentype.Glyph({
      name: ".notdef",
      unicode: 0,
      advanceWidth: 520,
      path: notdefPath,
    }),
    new opentype.Glyph({
      name: "space",
      unicode: 32,
      advanceWidth: 340,
      path: new opentype.Path(),
    }),
  ];

  const candidateChars = subsetChars
    ? Array.from(new Set(Array.from(subsetChars).filter((c) => c.codePointAt(0)! > 32)))
    : ALL_FONT_CHARS;

  const usedUnicodes = new Set<number>([0, 32]);

  for (const ch of candidateChars) {
    const code = ch.codePointAt(0);
    if (!code || usedUnicodes.has(code)) continue;

    const strokes = resolveStrokesForChar(ch, glyphs);
    if (!strokes || strokes.length === 0) continue;

    const outlines: number[][][] = [];
    let minFontX = Infinity;
    let maxFontX = -Infinity;

    for (const s of strokes) {
      if (s.points.length === 0) continue;
      const pts =
        s.points.length === 1
          ? [
              [s.points[0].x, s.points[0].y, s.points[0].p],
              [s.points[0].x + 0.5, s.points[0].y + 0.5, s.points[0].p],
            ]
          : s.points.map((pt) => [pt.x, pt.y, pt.p]);

      const outline = getStroke(pts, {
        size: s.size || strokeSize,
        thinning: 0.48,
        smoothing: 0.45,
        streamline: 0.28,
        simulatePressure: true,
        start: { taper: 0, cap: true },
        end: { taper: (s.size || strokeSize) * 0.45, cap: true },
      });

      if (outline.length >= 3) {
        outlines.push(outline);
        for (const [ox] of outline) {
          const fx = ox * FONT_SCALE;
          if (fx < minFontX) minFontX = fx;
          if (fx > maxFontX) maxFontX = fx;
        }
      }
    }

    if (outlines.length === 0 || !Number.isFinite(minFontX)) continue;

    const lsb = 52;
    const rsb = 62;
    const offsetX = lsb - minFontX;
    const advanceWidth = Math.max(220, Math.round(maxFontX - minFontX + lsb + rsb));

    const path = new opentype.Path();
    for (const outline of outlines) {
      appendFreehandPolygonToPath(path, outline, offsetX);
    }

    usedUnicodes.add(code);
    glyphList.push(
      new opentype.Glyph({
        name: `uni${code.toString(16).toUpperCase().padStart(4, "0")}`,
        unicode: code,
        advanceWidth,
        path,
      }),
    );
  }

  const font = new opentype.Font({
    familyName: cleanFamily,
    styleName: weight === "bold" ? "Bold" : weight === "thin" ? "Light" : "Regular",
    unitsPerEm: UNITS_PER_EM,
    ascender: FONT_ASCENDER,
    descender: FONT_DESCENDER,
    glyphs: glyphList,
  });

  return font.toArrayBuffer();
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function collectCardTextCharacters(
  payload: Pick<
    CardPayload,
    "recipient" | "greetingHeadline" | "greetingBody" | "signature" | "leftNote"
  >,
): string {
  return [
    payload.recipient,
    payload.greetingHeadline,
    payload.greetingBody,
    payload.signature,
    payload.leftNote ?? "",
    "Dear ,",
  ].join("");
}

export function buildCardSubsetFontEmbed(
  saved: Pick<SavedHandwritingFont, "name" | "weight" | "glyphs">,
  textContent: string,
): { name: string; ttfBase64: string } | undefined {
  const drawnCount = Object.values(saved.glyphs).filter((list) => list.length > 0).length;
  if (drawnCount === 0) return undefined;

  const chars = Array.from(new Set(Array.from(textContent)));
  const buffer = buildHandwritingTtfBuffer(
    saved.name,
    saved.glyphs,
    saved.weight,
    chars.length > 0 ? chars : undefined,
  );
  return {
    name: saved.name || "My Handwriting",
    ttfBase64: arrayBufferToBase64(buffer),
  };
}

let lastLoadedSignature = "";

export async function ensureCustomFontLoaded(
  ttfBase64: string | undefined,
  familyName = CUSTOM_HANDWRITING_FONT_FAMILY,
): Promise<void> {
  if (typeof window === "undefined" || !ttfBase64 || typeof FontFace === "undefined") {
    return;
  }
  const sig = `${familyName}:${ttfBase64.length}:${ttfBase64.slice(0, 28)}:${ttfBase64.slice(-20)}`;
  if (sig === lastLoadedSignature) return;
  lastLoadedSignature = sig;

  try {
    // Remove previous instances for this family so updates apply immediately
    for (const face of Array.from(document.fonts)) {
      if (face.family === familyName) {
        document.fonts.delete(face);
      }
    }
    const buf = base64ToArrayBuffer(ttfBase64);
    const face = new FontFace(familyName, buf);
    const loaded = await face.load();
    document.fonts.add(loaded);
  } catch {
    lastLoadedSignature = "";
  }
}

export function downloadHandwritingTtf(name: string, buffer: ArrayBuffer): void {
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "my-handwriting";
  const blob = new Blob([buffer], { type: "font/ttf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}.ttf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
