import type { LightBulbSpec, PrivateCatalogEntry } from "./types";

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
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.52;
}

function renderStaticBulbs(bulbs: LightBulbSpec[], litBulbIds?: string[]): string {
  if (bulbs.length === 0) return "";
  const litSet = litBulbIds ? new Set(litBulbIds) : null;
  return bulbs
    .map((b) => {
      const isLit = litSet ? litSet.has(b.id) : true;
      const halo = isLit
        ? `<circle cx="${b.cx}" cy="${b.cy + 7}" r="12" fill="${b.glowColor}" opacity="0.34" />`
        : "";
      return `<g transform="rotate(${b.angle} ${b.cx} ${b.cy})" opacity="${
        isLit ? "1" : "0.38"
      }">${halo}<rect x="${b.cx - 2.8}" y="${b.cy - 2}" width="5.6" height="4.8" rx="1" fill="#334155" /><ellipse cx="${
        b.cx
      }" cy="${b.cy + 7}" rx="4.8" ry="7.2" fill="${b.color}" /><ellipse cx="${
        b.cx - 1.4
      }" cy="${b.cy + 5.2}" rx="1.4" ry="2.6" fill="#FFFFFF" opacity="0.65" /></g>`;
    })
    .join("");
}

function renderFestoonScene(
  entry: PrivateCatalogEntry,
  bulbs: LightBulbSpec[],
  includeStaticBulbs: boolean,
  litBulbIds?: string[]
): string {
  return `
  <defs>
    <linearGradient id="fb-dusk" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#172A46" />
      <stop offset="65%" stop-color="#274670" />
      <stop offset="100%" stop-color="#416896" />
    </linearGradient>
    <clipPath id="fb-arch">
      <path d="M 46 218 C 46 116, 118 64, 210 64 C 302 64, 374 116, 374 218 L 374 440 C 374 449, 367 456, 358 456 L 62 456 C 53 456, 46 449, 46 440 Z" />
    </clipPath>
  </defs>
  <g fill="none" stroke="#EAE0CC" stroke-width="1.2" opacity="0.9">
    <circle cx="46" cy="48" r="16" />
    <circle cx="374" cy="48" r="18" />
    <circle cx="42" cy="524" r="14" />
    <circle cx="378" cy="524" r="16" />
  </g>
  <g clip-path="url(#fb-arch)">
    <rect x="46" y="64" width="328" height="392" fill="url(#fb-dusk)" />
    <g fill="#FEF9C3" opacity="0.88">
      <circle cx="96" cy="186" r="1.4" />
      <circle cx="152" cy="216" r="1.1" />
      <circle cx="272" cy="196" r="1.5" />
      <circle cx="328" cy="176" r="1.3" />
    </g>
    <path d="M 46 374 Q 140 340 232 370 T 374 358 L 374 456 L 46 456 Z" fill="#DCE7F3" opacity="0.35" />
    <path d="M 46 398 Q 160 374 260 398 T 374 390 L 374 456 L 46 456 Z" fill="#FAF5EB" />
    <g fill="#1B3B34">
      <polygon points="88,312 62,396 114,396" />
      <polygon points="124,330 102,398 146,398" />
      <polygon points="326,304 298,394 354,394" />
      <polygon points="288,324 266,396 310,396" />
    </g>
    <!-- Snowy Red Winter Doghouse with Beagle & Little Yellow Bird Silhouette -->
    <g transform="translate(210 384)">
      <!-- Subtle ground shadow -->
      <ellipse cx="0" cy="44" rx="48" ry="8" fill="#CBD5E1" opacity="0.65" />
      <!-- Red wooden doghouse body & arched doorway -->
      <polygon points="-36,-6 0,-42 36,-6 36,42 -36,42" fill="#B91C1C" stroke="#7F1D1D" stroke-width="1.2" />
      <line x1="-35" y1="8" x2="35" y2="8" stroke="#991B1B" stroke-width="1" />
      <line x1="-35" y1="24" x2="35" y2="24" stroke="#991B1B" stroke-width="1" />
      <path d="M -13 42 L -13 18 A 13 13 0 0 1 13 18 L 13 42 Z" fill="#1E293B" />
      <!-- Thick snowy roof cap -->
      <path d="M -44 -2 L 0 -46 L 44 -2 C 42 5, 34 6, 26 2 L 0 -24 L -26 2 C -34 6, -42 5, -44 -2 Z" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1" />
      <!-- Cozy minimalist resting white beagle on rooftop ridge -->
      <g transform="translate(-4 -44)">
        <ellipse cx="0" cy="-6" rx="16" ry="7" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" />
        <circle cx="-13" cy="-12" r="7.2" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.3" />
        <ellipse cx="-8" cy="-11" rx="3.4" ry="5.5" transform="rotate(-12 -8 -11)" fill="#1E293B" />
        <circle cx="-19.5" cy="-13.5" r="1.8" fill="#1E293B" />
        <rect x="-15" y="-5" width="10" height="3.2" rx="1.5" fill="#DC2626" />
        <path d="M 15 -7 Q 22 -14 20 -18" fill="none" stroke="#1E293B" stroke-width="1.4" stroke-linecap="round" />
      </g>
      <!-- Tiny golden bird perched beside him -->
      <g transform="translate(22 -48)">
        <ellipse cx="0" cy="0" rx="5.2" ry="3.8" fill="#FACC15" stroke="#1E293B" stroke-width="1" />
        <polygon points="4.5,-1 8.5,0.5 4.5,1.5" fill="#F59E0B" />
      </g>
    </g>
    <circle cx="152" cy="182" r="18" fill="#FDE68A" opacity="0.22" />
    <circle cx="152" cy="182" r="10" fill="#FEF3C7" opacity="0.88" />
  </g>
  <path d="M 46 218 C 46 116, 118 64, 210 64 C 302 64, 374 116, 374 218 L 374 440 C 374 449, 367 456, 358 456 L 62 456 C 53 456, 46 449, 46 440 Z" fill="none" stroke="#C29B52" stroke-width="2" />
  <path d="M 18 50 Q 210 132 402 44" fill="none" stroke="#334155" stroke-width="1.8" stroke-linecap="round" />
  <path d="M 32 118 Q 210 176 388 114" fill="none" stroke="#334155" stroke-width="1.4" stroke-linecap="round" opacity="0.85" />
  ${includeStaticBulbs ? renderStaticBulbs(bulbs, litBulbIds) : ""}
  <text x="210" y="490" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="17" letter-spacing="3.2" fill="#3E2A1E">${escapeXml(
    entry.frontCopy || entry.title
  )}</text>`;
}

function renderDecoratedTreeScene(entry: PrivateCatalogEntry): string {
  return `
  <g transform="translate(210 264)">
    <ellipse cx="0" cy="134" rx="108" ry="16" fill="#E2E8F0" opacity="0.7" />
    <rect x="-12" y="102" width="24" height="32" rx="3" fill="#78350F" />
    <polygon points="0,-138 -56,-42 56,-42" fill="#1E5640" />
    <polygon points="0,-96 -78,16 78,16" fill="#174734" />
    <polygon points="0,-46 -100,104 100,104" fill="#133B2B" />
    <!-- Gold garland swags -->
    <path d="M -38 -58 Q 0 -36 38 -58" fill="none" stroke="#E2C378" stroke-width="2.6" stroke-linecap="round" />
    <path d="M -58 2 Q 0 28 58 2" fill="none" stroke="#E2C378" stroke-width="2.6" stroke-linecap="round" />
    <path d="M -78 72 Q 0 100 78 72" fill="none" stroke="#E2C378" stroke-width="2.8" stroke-linecap="round" />
    <!-- Ornaments -->
    <circle cx="-18" cy="-64" r="6.5" fill="#DC2626" />
    <circle cx="22" cy="-52" r="6" fill="#FBBF24" />
    <circle cx="-36" cy="-4" r="7" fill="#38BDF8" />
    <circle cx="14" cy="-8" r="6.5" fill="#DC2626" />
    <circle cx="44" cy="6" r="6" fill="#FBBF24" />
    <circle cx="-54" cy="64" r="7.5" fill="#FBBF24" />
    <circle cx="-6" cy="56" r="7" fill="#38BDF8" />
    <circle cx="48" cy="68" r="7.5" fill="#DC2626" />
    <!-- Top star -->
    <path d="M 0 -164 L 6 -146 L 24 -146 L 9 -135 L 15 -118 L 0 -128 L -15 -118 L -9 -135 L -24 -146 L -6 -146 Z" fill="#FBBF24" stroke="#B45309" stroke-width="1" />
    <!-- Wrapped gifts -->
    <rect x="-72" y="106" width="34" height="28" rx="3" fill="#B91C1C" />
    <rect x="-57" y="106" width="5" height="28" fill="#FDE68A" />
    <rect x="42" y="110" width="30" height="24" rx="3" fill="#2563EB" />
    <rect x="55" y="110" width="4" height="24" fill="#FFFFFF" />
  </g>
  <text x="210" y="476" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="21" letter-spacing="1.4" fill="#2A211B">${escapeXml(
    entry.frontCopy || entry.title
  )}</text>`;
}

function renderSnowParallaxScene(entry: PrivateCatalogEntry, darkPaper: boolean): string {
  if (darkPaper) {
    return `
    <g fill="#FEF9C3" opacity="0.88">
      <circle cx="76" cy="92" r="1.8" />
      <circle cx="148" cy="66" r="1.4" />
      <circle cx="240" cy="82" r="1.6" />
      <circle cx="344" cy="112" r="1.8" />
      <circle cx="114" cy="148" r="1.2" />
    </g>
    <path d="M 308 82 A 26 26 0 1 0 338 114 A 21 21 0 1 1 308 82 Z" fill="#FDE68A" />
    <path d="M 0 398 Q 120 356 238 388 T 420 374 L 420 580 L 0 580 Z" fill="#DCE8F5" opacity="0.28" />
    <path d="M 0 432 Q 160 396 290 426 T 420 416 L 420 580 L 0 580 Z" fill="#F1F5F9" opacity="0.92" />
    <!-- Vintage red wooden sled hauling fresh pine tree -->
    <g transform="translate(215 394)">
      <path d="M -84 26 L 68 26 Q 88 26 94 12" fill="none" stroke="#991B1B" stroke-width="5" stroke-linecap="round" />
      <rect x="-76" y="10" width="136" height="10" rx="4" fill="#DC2626" />
      <g transform="rotate(-12)">
        <polygon points="34,-48 -46,-16 -46,16" fill="#1E5640" />
        <polygon points="56,-34 -18,-10 -18,12" fill="#174734" />
        <path d="M 34 -48 L 10 -38 L 16 -24 Z" fill="#FFFFFF" opacity="0.8" />
      </g>
    </g>
    <text x="210" y="492" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14" letter-spacing="2.4" fill="#1E3A5F">${escapeXml(
      entry.frontCopy || "WINTER DELIVERIES"
    )}</text>`;
  }

  return `
  <defs>
    <radialGradient id="fb-starbeam" cx="50%" cy="20%" r="60%">
      <stop offset="0%" stop-color="#FEF3C7" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#FAF5EB" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect x="30" y="30" width="360" height="520" rx="12" fill="url(#fb-starbeam)" />
  <g transform="translate(210 278)">
    <path d="M 0 -142 L 6 -124 L 24 -124 L 9 -113 L 15 -96 L 0 -106 L -15 -96 L -9 -113 L -24 -124 L -6 -124 Z" fill="#D4AF37" />
    <polygon points="0,-78 -54,18 54,18" fill="#1B4D3E" />
    <polygon points="0,-24 -78,94 78,94" fill="#143D30" />
    <rect x="-10" y="94" width="20" height="24" fill="#78350F" />
    <ellipse cx="0" cy="118" rx="92" ry="12" fill="#E7DEC8" opacity="0.65" />
  </g>
  <text x="210" y="484" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="14" letter-spacing="2.2" fill="#5A4634">${escapeXml(
    entry.frontCopy || "PEACE &amp; JOY"
  )}</text>`;
}

function renderFoilTiltScene(entry: PrivateCatalogEntry): string {
  const c1 = entry.interactiveProps?.foilPalette?.[0] ?? "#C83E37";
  const c2 = entry.interactiveProps?.foilPalette?.[1] ?? "#D4AF37";
  return `
  <rect x="30" y="30" width="360" height="520" rx="12" fill="none" stroke="${c1}" stroke-width="2" opacity="0.55" />
  <rect x="38" y="38" width="344" height="504" rx="9" fill="none" stroke="${c2}" stroke-width="1.2" opacity="0.7" />
  <g transform="translate(210 248)">
    <circle cx="0" cy="0" r="102" fill="#FAF0E1" stroke="${c2}" stroke-width="2.4" />
    <circle cx="0" cy="0" r="92" fill="none" stroke="${c1}" stroke-width="1" stroke-dasharray="4 4" />
    <!-- Retro mid-century starburst ornament -->
    <line x1="0" y1="-56" x2="0" y2="56" stroke="${c2}" stroke-width="2.2" stroke-linecap="round" />
    <line x1="-56" y1="0" x2="56" y2="0" stroke="${c2}" stroke-width="2.2" stroke-linecap="round" />
    <line x1="-38" y1="-38" x2="38" y2="38" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" />
    <line x1="38" y1="-38" x2="-38" y2="38" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" />
    <circle cx="0" cy="0" r="16" fill="${c1}" />
    <circle cx="0" cy="0" r="7" fill="${c2}" />
  </g>
  <text x="210" y="424" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11" letter-spacing="2.4" fill="${c2}">${escapeXml(
    entry.series.toUpperCase()
  )}</text>
  <text x="210" y="460" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" letter-spacing="1.4" fill="#3E2A1E">${escapeXml(
    entry.frontCopy || "NOSTALGIC WISHES"
  )}</text>`;
}

function renderLayeredDepthScene(entry: PrivateCatalogEntry): string {
  return `
  <g transform="translate(210 278)">
    <path d="M -146 112 Q -68 62 0 100 T 146 92 L 146 144 L -146 144 Z" fill="#E6DEC8" />
    <rect x="-12" y="90" width="24" height="32" rx="3" fill="#78350F" />
    <polygon points="0,-136 -60,-32 60,-32" fill="#20634A" />
    <polygon points="0,-86 -86,28 86,28" fill="#18503B" />
    <polygon points="0,-32 -112,102 112,102" fill="#123E2D" />
    <path d="M 0 -158 L 5 -143 L 20 -143 L 8 -134 L 13 -119 L 0 -128 L -13 -119 L -8 -134 L -20 -143 L -5 -143 Z" fill="#F59E0B" />
  </g>
  <text x="210" y="486" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" letter-spacing="2.2" fill="#3E2A1E">${escapeXml(
    entry.frontCopy || "TRIMMING THE TREE"
  )}</text>`;
}

function renderCookieGridScene(): string {
  const cols = [98, 210, 322];
  const rows = [142, 290, 438];
  const icons = [
    // 1. Gingerbread star
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><path d="M0-28 L8-9 L28-9 L12 4 L18 24 L0 12 L-18 24 L-12 4 L-28-9 L-8-9 Z" fill="#B46934" stroke="#FFFDF8" stroke-width="2.2"/></g>`,
    // 2. Frosted pine cookie
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><polygon points="0,-30 -24,18 24,18" fill="#1F5E45" stroke="#FAF5EB" stroke-width="2.2"/><rect x="-5" y="18" width="10" height="10" fill="#8C4E27"/></g>`,
    // 3. Peppermint candy cane
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><path d="M -8 24 L -8 -10 A 12 12 0 1 1 16 -10" fill="none" stroke="#DC2626" stroke-width="9" stroke-linecap="round"/><path d="M -8 24 L -8 -10 A 12 12 0 1 1 16 -10" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-dasharray="6 8" stroke-linecap="round"/></g>`,
    // 4. Snowflake icing cookie
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><circle cx="0" cy="0" r="26" fill="#DBEAFE" stroke="#60A5FA" stroke-width="2"/><g stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"><line x1="0" y1="-16" x2="0" y2="16"/><line x1="-14" y1="-8" x2="14" y2="8"/><line x1="14" y1="-8" x2="-14" y2="8"/></g></g>`,
    // 5. Heart cookie
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><path d="M0 24 C-26 6,-32-20,-14-24 C-4-26,0-16,0-16 C0-16,4-26,14-24 C32-20,26 6,0 24 Z" fill="#DC2626" stroke="#FDE68A" stroke-width="2.2"/></g>`,
    // 6. Golden bell cookie
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><path d="M-18 16 Q-14-22 0-24 Q14-22 18 16 Z" fill="#EAB308" stroke="#FFFBEB" stroke-width="2"/><circle cx="0" cy="20" r="5" fill="#B45309"/></g>`,
    // 7. Cozy mitten cookie
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><rect x="-14" y="-22" width="24" height="38" rx="12" fill="#B91C1C"/><rect x="6" y="-4" width="12" height="14" rx="6" fill="#B91C1C"/><rect x="-16" y="10" width="28" height="9" rx="3" fill="#FFFFFF"/></g>`,
    // 8. Hot cocoa mug
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><rect x="-18" y="-12" width="32" height="32" rx="6" fill="#1E40AF"/><path d="M14 -4 A 8 8 0 1 1 14 12" fill="none" stroke="#1E40AF" stroke-width="4"/><circle cx="-6" cy="-14" r="5" fill="#FFFFFF"/><circle cx="4" cy="-14" r="5" fill="#FFFFFF"/></g>`,
    // 9. Peppermint swirl
    (cx: number, cy: number) =>
      `<g transform="translate(${cx} ${cy})"><circle cx="0" cy="0" r="24" fill="#FFFFFF" stroke="#DC2626" stroke-width="3"/><circle cx="0" cy="0" r="14" fill="none" stroke="#DC2626" stroke-width="3" stroke-dasharray="6 5"/><circle cx="0" cy="0" r="5" fill="#DC2626"/></g>`,
  ];

  let out = "";
  let idx = 0;
  for (const cy of rows) {
    for (const cx of cols) {
      out += `<rect x="${cx - 44}" y="${cy - 54}" width="88" height="108" rx="12" fill="#FFFDF8" stroke="#E5D7BE" stroke-width="1.2" />`;
      out += icons[idx % icons.length](cx, cy);
      idx++;
    }
  }
  return out;
}

function renderPocketRibbonScene(entry: PrivateCatalogEntry): string {
  return `
  <rect x="192" y="18" width="36" height="544" fill="#9E1F28" opacity="0.92" />
  <rect x="200" y="18" width="2" height="544" fill="#E2C378" opacity="0.85" />
  <rect x="218" y="18" width="2" height="544" fill="#E2C378" opacity="0.85" />
  <rect x="18" y="232" width="384" height="32" fill="#9E1F28" opacity="0.92" />
  <rect x="18" y="238" width="384" height="2" fill="#E2C378" opacity="0.85" />
  <rect x="18" y="256" width="384" height="2" fill="#E2C378" opacity="0.85" />
  <g transform="translate(210 248)">
    <ellipse cx="-26" cy="-10" rx="26" ry="14" transform="rotate(-18 -26 -10)" fill="#B91C1C" stroke="#E2C378" stroke-width="1.6" />
    <ellipse cx="26" cy="-10" rx="26" ry="14" transform="rotate(18 26 -10)" fill="#B91C1C" stroke="#E2C378" stroke-width="1.6" />
    <circle cx="0" cy="0" r="14" fill="#991B1B" stroke="#E2C378" stroke-width="2" />
  </g>
  <text x="210" y="388" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11" letter-spacing="2.4" fill="#8C6E42">${escapeXml(
    entry.series.toUpperCase()
  )}</text>
  <text x="210" y="420" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" letter-spacing="1.4" fill="#3E2A1E">${escapeXml(
    entry.frontCopy || "SPECIAL GIFT"
  )}</text>`;
}

/**
 * Generates an original, MIT-safe cozy winter illustration SVG
 * tailored to each catalog preset when no custom photo or local scan is present.
 */
export function renderWinterFallbackCoverSvg(
  entry: PrivateCatalogEntry,
  includeStaticBulbs: boolean,
  bulbs: LightBulbSpec[],
  litBulbIds?: string[]
): string {
  const darkPaper = isDarkHex(entry.paperBaseHex);
  const accentGold = darkPaper ? "#E2C378" : "#C29B52";

  let sceneBody = "";
  switch (entry.animationPreset) {
    case "twinkling-bulbs":
      sceneBody = renderFestoonScene(entry, bulbs, includeStaticBulbs, litBulbIds);
      break;
    case "iridescent-shimmer":
      sceneBody = renderDecoratedTreeScene(entry);
      break;
    case "snow-parallax":
      sceneBody = renderSnowParallaxScene(entry, darkPaper);
      break;
    case "foil-tilt":
      sceneBody = renderFoilTiltScene(entry);
      break;
    case "layered-depth":
      sceneBody = renderLayeredDepthScene(entry);
      break;
    case "tile-stagger":
      sceneBody = renderCookieGridScene();
      break;
    case "pocket-reveal":
      sceneBody = renderPocketRibbonScene(entry);
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect x="0" y="0" width="420" height="580" fill="${escapeXml(entry.paperBaseHex)}" />
  <rect x="18" y="18" width="384" height="544" rx="14" fill="none" stroke="${accentGold}" stroke-width="1.4" opacity="0.72" />
  <rect x="24" y="24" width="372" height="532" rx="10" fill="none" stroke="${accentGold}" stroke-width="0.7" opacity="0.38" />
  ${sceneBody}
</svg>`;
}
