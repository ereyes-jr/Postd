import { jsPDF } from "jspdf";
import type { CardTheme, LightBulbSpec } from "@/themes/types";
import {
  CARD_VIEWBOX_HEIGHT,
  CARD_VIEWBOX_WIDTH,
  buildCoverImageFilterCss,
  isLightHexColor,
  type CardPayload,
  type CoverImageAdjustments,
  type CoverTextOverlay,
  type InkStroke,
} from "./cardState";
import { strokeToSvgPath } from "./ink";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function safeFileSlug(recipient: string): string {
  const cleaned = recipient
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "keepsake";
}

function wrapLines(text: string, maxChars: number): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      if ((current + " " + words[i]).length <= maxChars) {
        current += " " + words[i];
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function renderStrokesGroup(strokes: InkStroke[]): string {
  return strokes
    .map((stroke) => {
      const d = strokeToSvgPath(stroke);
      if (!d) return "";
      return `<path d="${d}" fill="${escapeXml(stroke.color)}" />`;
    })
    .join("");
}

function buildInsideLeftPanelSvg(payload: CardPayload, theme: CardTheme): string {
  const safeTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : null;
  const noteLines = payload.leftNote?.trim()
    ? wrapLines(payload.leftNote, 36)
    : [];
  const isCentered = payload.leftNoteAlign === "center";
  const noteX = isCentered ? 210 : 40;
  const anchor = isCentered ? "middle" : "start";
  const noteSvg = noteLines
    .map((line, i) => {
      const ly = 72 + i * 24;
      return `<text x="${noteX}" y="${ly}" text-anchor="${anchor}" font-family="Georgia, 'Times New Roman', serif" font-size="16" fill="${safeTextColor ?? "#3E3026"}">${escapeXml(
        line
      )}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}" width="${CARD_VIEWBOX_WIDTH}" height="${CARD_VIEWBOX_HEIGHT}">
  <rect x="0" y="0" width="${CARD_VIEWBOX_WIDTH}" height="${CARD_VIEWBOX_HEIGHT}" fill="${theme.palette.paperInnerBg}" />
  <rect x="16" y="16" width="${CARD_VIEWBOX_WIDTH - 32}" height="${
    CARD_VIEWBOX_HEIGHT - 32
  }" rx="12" fill="none" stroke="#B68B42" stroke-width="1" opacity="0.3" />
  ${noteSvg}
  ${renderStrokesGroup(payload.leftStrokes)}
</svg>`;
}

function buildInsideRightPanelSvg(payload: CardPayload, theme: CardTheme): string {
  const safeTextColor =
    payload.textColorHex && /^#[0-9a-fA-F]{6}$/.test(payload.textColorHex)
      ? payload.textColorHex
      : null;
  const motifInner = theme
    .renderInsideRightMotifSvg()
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");

  const bodyLines = wrapLines(payload.greetingBody, 36);
  const sigLines = payload.signature.trim()
    ? payload.signature.split(/\r?\n/)
    : [];

  let y = 212;
  const recipientSvg = payload.recipient.trim()
    ? `<text x="210" y="${y}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11" letter-spacing="2.2" fill="${safeTextColor ?? "#7C6552"}">DEAR ${escapeXml(
        payload.recipient.trim().toUpperCase()
      )},</text>`
    : "";
  if (payload.recipient.trim()) y += 34;

  const headlineSvg = payload.greetingHeadline.trim()
    ? `<text x="210" y="${y}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" fill="${
        safeTextColor ?? theme.palette.inkPrimary
      }">${escapeXml(payload.greetingHeadline)}</text>`
    : "";
  if (payload.greetingHeadline.trim()) y += 32;

  const bodySvg = bodyLines
    .map((line, i) => {
      const ly = y + i * 21;
      return `<text x="210" y="${ly}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="13.5" fill="${safeTextColor ?? "#4A3B31"}">${escapeXml(
        line
      )}</text>`;
    })
    .join("");
  y += Math.max(1, bodyLines.length) * 21 + 18;

  const sigSvg = sigLines
    .map((line, i) => {
      const sy = y + i * 19;
      return `<text x="210" y="${sy}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="13.5" fill="${safeTextColor ?? "#6B5443"}">${escapeXml(
        line
      )}</text>`;
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}" width="${CARD_VIEWBOX_WIDTH}" height="${CARD_VIEWBOX_HEIGHT}">
  <rect x="0" y="0" width="${CARD_VIEWBOX_WIDTH}" height="${CARD_VIEWBOX_HEIGHT}" fill="${
    theme.palette.paperInnerBg
  }" />
  <rect x="16" y="16" width="${CARD_VIEWBOX_WIDTH - 32}" height="${
    CARD_VIEWBOX_HEIGHT - 32
  }" rx="12" fill="none" stroke="#B68B42" stroke-width="1" opacity="0.3" />
  <svg x="50" y="34" width="320" height="72" viewBox="0 0 320 72">${motifInner}</svg>
  ${recipientSvg}
  ${headlineSvg}
  ${bodySvg}
  ${sigSvg}
  <line x1="168" y1="528" x2="200" y2="528" stroke="#C29B52" stroke-width="1" opacity="0.65" />
  <line x1="220" y1="528" x2="252" y2="528" stroke="#C29B52" stroke-width="1" opacity="0.65" />
  ${renderStrokesGroup(payload.rightStrokes)}
</svg>`;
}

async function svgToJpegDataUrl(
  svgMarkup: string,
  pixelWidth = 1320,
  pixelHeight = 2040
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D context unavailable"));
        return;
      }
      ctx.fillStyle = "#FAF5EB";
      ctx.fillRect(0, 0, pixelWidth, pixelHeight);
      ctx.drawImage(img, 0, 0, pixelWidth, pixelHeight);
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    img.onerror = () => reject(new Error("Failed to rasterize SVG panel"));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgMarkup);
  });
}

function drawFoldRegistrationTicks(doc: jsPDF): void {
  doc.setDrawColor(195, 195, 195);
  doc.setLineWidth(0.01);
  // Top and bottom fold crop marks at x = 5.5 in
  doc.line(5.5, 0.04, 5.5, 0.22);
  doc.line(5.5, 8.28, 5.5, 8.46);
}

function buildStaticBulbsOverlaySvg(
  bulbs: LightBulbSpec[],
  litBulbIds?: string[]
): string {
  if (bulbs.length === 0) return "";
  const litSet = litBulbIds ? new Set(litBulbIds) : null;
  const items = bulbs
    .map((b) => {
      const isLit = litSet ? litSet.has(b.id) : true;
      const halo = isLit
        ? `<circle cx="${b.cx}" cy="${b.cy + 7}" r="13" fill="${b.glowColor}" opacity="0.35" />`
        : "";
      return `<g transform="rotate(${b.angle} ${b.cx} ${b.cy})" opacity="${
        isLit ? "1" : "0.38"
      }">${halo}<rect x="${b.cx - 3}" y="${b.cy - 2}" width="6" height="5" rx="1.2" fill="#334155" /><ellipse cx="${
        b.cx
      }" cy="${b.cy + 7.5}" rx="5" ry="7.4" fill="${b.color}" /><ellipse cx="${
        b.cx - 1.4
      }" cy="${b.cy + 5.5}" rx="1.4" ry="2.8" fill="#FFFFFF" opacity="0.65" /></g>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_VIEWBOX_WIDTH} ${CARD_VIEWBOX_HEIGHT}" width="${CARD_VIEWBOX_WIDTH}" height="${CARD_VIEWBOX_HEIGHT}">${items}</svg>`;
}

async function customCoverToJpegDataUrl(
  coverDataUrl: string,
  bulbs: LightBulbSpec[],
  litBulbIds?: string[],
  adjustments?: CoverImageAdjustments,
  coverText?: CoverTextOverlay,
  pixelWidth = 1320,
  pixelHeight = 2040
): Promise<string> {
  const baseImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load uploaded cover image"));
    img.src = coverDataUrl;
  });

  const canvas = document.createElement("canvas");
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.fillStyle = "#FAF5EB";
  ctx.fillRect(0, 0, pixelWidth, pixelHeight);

  const filterCss = buildCoverImageFilterCss(adjustments);
  const zoom = typeof adjustments?.zoom === "number" ? Math.max(1, Math.min(2.2, adjustments.zoom)) : 1;
  const maxPan = Math.max(0, (zoom - 1) * 50);
  const clampedX = Math.max(-maxPan, Math.min(maxPan, adjustments?.offsetX ?? 0));
  const clampedY = Math.max(-maxPan, Math.min(maxPan, adjustments?.offsetY ?? 0));
  const offX = (clampedX / 100) * pixelWidth;
  const offY = (clampedY / 100) * pixelHeight;

  ctx.save();
  if (filterCss) {
    ctx.filter = filterCss;
  }
  // object-cover fit + optional zoom/pan
  const scale =
    Math.max(
      pixelWidth / Math.max(1, baseImg.naturalWidth),
      pixelHeight / Math.max(1, baseImg.naturalHeight)
    ) * zoom;
  const dw = baseImg.naturalWidth * scale;
  const dh = baseImg.naturalHeight * scale;
  ctx.drawImage(baseImg, (pixelWidth - dw) / 2 + offX, (pixelHeight - dh) / 2 + offY, dw, dh);
  ctx.restore();

  if (coverText?.text?.trim()) {
    ctx.save();
    const pxFont = Math.round(((coverText.fontSizePt ?? 20) * 0.34 * pixelWidth) / 100);
    ctx.font = `600 ${pxFont}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ty = ((Math.max(12, Math.min(90, coverText.yPct ?? 78)) / 100) * pixelHeight);
    if (coverText.backdrop === "glass") {
      const measured = Math.min(pixelWidth * 0.84, ctx.measureText(coverText.text).width);
      const padX = Math.round(pxFont * 0.65);
      const padY = Math.round(pxFont * 0.38);
      const pillW = Math.min(pixelWidth * 0.92, measured + padX * 2);
      const pillH = Math.round(pxFont * 1.25 + padY * 2);
      const rx = pixelWidth / 2 - pillW / 2;
      const ry = ty - pillH / 2;
      const radius = Math.min(28, pillH * 0.42);
      const lightText = isLightHexColor(coverText.color);
      const grad = ctx.createLinearGradient(rx, ry, rx, ry + pillH);
      if (lightText) {
        grad.addColorStop(0, "rgba(255, 255, 255, 0.34)");
        grad.addColorStop(0.55, "rgba(255, 255, 255, 0.16)");
        grad.addColorStop(1, "rgba(18, 22, 32, 0.28)");
      } else {
        grad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
        grad.addColorStop(1, "rgba(255, 255, 255, 0.44)");
      }
      ctx.beginPath();
      ctx.roundRect(rx, ry, pillW, pillH, radius);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lightText ? "rgba(255,255,255,0.62)" : "rgba(255,255,255,0.88)";
      ctx.stroke();
    } else if (coverText.backdrop !== "none") {
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 4;
    }
    ctx.fillStyle = coverText.color ?? "#FFFFFF";
    ctx.fillText(coverText.text, pixelWidth / 2, ty, pixelWidth * 0.88);
    ctx.restore();
  }

  const bulbsSvg = buildStaticBulbsOverlaySvg(bulbs, litBulbIds);
  if (bulbsSvg) {
    const bulbsImg = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Failed to render bulb overlay"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(bulbsSvg);
    });
    ctx.drawImage(bulbsImg, 0, 0, pixelWidth, pixelHeight);
  }

  return canvas.toDataURL("image/jpeg", 0.92);
}

/**
 * Generates and downloads a 2-page US Letter landscape duplex bi-fold PDF:
 * - Page 1: Back Cover (left 5.5in) + Front Cover (right 5.5in)
 * - Page 2: Inside Left handwritten panel (left 5.5in) + Inside Right greeting (right 5.5in)
 */
export async function exportPrintablePdf(
  payload: CardPayload,
  theme: CardTheme,
  litBulbIds?: string[]
): Promise<void> {
  const hasManualBulbs = Boolean(payload.customBulbs && payload.customBulbs.length > 0);
  const activeBulbs = hasManualBulbs
    ? payload.customBulbs!
    : payload.customCoverDataUrl
      ? []
      : theme.bulbs;

  const frontPromise = payload.customCoverDataUrl
    ? customCoverToJpegDataUrl(
        payload.customCoverDataUrl,
        activeBulbs,
        litBulbIds,
        payload.coverAdjustments,
        payload.coverText
      )
    : svgToJpegDataUrl(theme.renderCoverFullSvg(litBulbIds));

  const [backJpg, frontJpg, insideLeftJpg, insideRightJpg] = await Promise.all([
    svgToJpegDataUrl(theme.renderBackCoverSvg()),
    frontPromise,
    svgToJpegDataUrl(buildInsideLeftPanelSvg(payload, theme)),
    svgToJpegDataUrl(buildInsideRightPanelSvg(payload, theme)),
  ]);

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "in",
    format: "letter",
  });

  // Page 1: Outside spread (Back Cover | Front Cover)
  doc.addImage(backJpg, "JPEG", 0, 0, 5.5, 8.5);
  doc.addImage(frontJpg, "JPEG", 5.5, 0, 5.5, 8.5);
  drawFoldRegistrationTicks(doc);

  // Page 2: Inside spread (Inside Left | Inside Right)
  doc.addPage("letter", "landscape");
  doc.addImage(insideLeftJpg, "JPEG", 0, 0, 5.5, 8.5);
  doc.addImage(insideRightJpg, "JPEG", 5.5, 0, 5.5, 8.5);
  drawFoldRegistrationTicks(doc);

  doc.save(`snoops-card-${safeFileSlug(payload.recipient)}-print.pdf`);
}
