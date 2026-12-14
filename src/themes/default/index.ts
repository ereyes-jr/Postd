import type { CardTheme, LightBulbSpec } from "../types";

const BULBS: LightBulbSpec[] = [
  { id: "b1", cx: 64, cy: 102, color: "#EF4444", glowColor: "#FCA5A5", angle: -18 },
  { id: "b2", cx: 102, cy: 118, color: "#FBBF24", glowColor: "#FDE68A", angle: -11 },
  { id: "b3", cx: 144, cy: 126, color: "#38BDF8", glowColor: "#BAE6FD", angle: -5 },
  { id: "b4", cx: 186, cy: 129, color: "#F59E0B", glowColor: "#FDE68A", angle: 0 },
  { id: "b5", cx: 228, cy: 128, color: "#EF4444", glowColor: "#FCA5A5", angle: 4 },
  { id: "b6", cx: 270, cy: 124, color: "#38BDF8", glowColor: "#BAE6FD", angle: 9 },
  { id: "b7", cx: 312, cy: 115, color: "#FBBF24", glowColor: "#FDE68A", angle: 14 },
  { id: "b8", cx: 350, cy: 99, color: "#EF4444", glowColor: "#FCA5A5", angle: 20 },
  { id: "b9", cx: 210, cy: 84, color: "#FDE047", glowColor: "#FEF08A", angle: 0 },
];

function renderStaticBulbs(litBulbIds?: string[]): string {
  const litSet = litBulbIds ? new Set(litBulbIds) : null;
  return BULBS.map((b) => {
    const isLit = litSet ? litSet.has(b.id) : true;
    const opacity = isLit ? "1" : "0.42";
    const halo = isLit
      ? `<circle cx="${b.cx}" cy="${b.cy + 7}" r="14" fill="${b.glowColor}" opacity="0.34" />`
      : "";
    return `
      <g transform="rotate(${b.angle} ${b.cx} ${b.cy})" opacity="${opacity}">
        ${halo}
        <rect x="${b.cx - 3.2}" y="${b.cy - 2}" width="6.4" height="5.5" rx="1.2" fill="#334155" />
        <ellipse cx="${b.cx}" cy="${b.cy + 8}" rx="5.5" ry="7.8" fill="${b.color}" />
        <ellipse cx="${b.cx - 1.6}" cy="${b.cy + 6}" rx="1.6" ry="3.2" fill="#FFFFFF" opacity="0.65" />
      </g>
    `;
  }).join("");
}

function buildCoverSvg(includeStaticBulbs: boolean, litBulbIds?: string[]): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="cabin-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#14233C" />
      <stop offset="58%" stop-color="#223B61" />
      <stop offset="100%" stop-color="#395B86" />
    </linearGradient>
    <linearGradient id="gold-foil" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#D4AF63" />
      <stop offset="50%" stop-color="#B68B42" />
      <stop offset="100%" stop-color="#DFBE78" />
    </linearGradient>
    <radialGradient id="window-glow" cx="50%" cy="50%" r="55%">
      <stop offset="0%" stop-color="#FEF3C7" />
      <stop offset="70%" stop-color="#F59E0B" />
      <stop offset="100%" stop-color="#D97706" />
    </radialGradient>
    <radialGradient id="emboss-circle" cx="45%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#E7DEC8" stop-opacity="0.2" />
    </radialGradient>
    <clipPath id="arch-window">
      <path d="M 48 220 C 48 118, 118 64, 210 64 C 302 64, 372 118, 372 220 L 372 456 C 372 465, 365 472, 356 472 L 64 472 C 55 472, 48 465, 48 456 Z" />
    </clipPath>
  </defs>

  <!-- Cream embossed cardstock base -->
  <rect x="0" y="0" width="420" height="580" fill="#FAF5EB" />

  <!-- Subtle embossed circular snow rings -->
  <g fill="none" stroke="#EFE6D3" stroke-width="1.2" opacity="0.85">
    <circle cx="52" cy="54" r="18" />
    <circle cx="368" cy="56" r="22" />
    <circle cx="36" cy="148" r="11" />
    <circle cx="386" cy="162" r="14" />
    <circle cx="38" cy="496" r="16" />
    <circle cx="380" cy="512" r="20" />
    <circle cx="102" cy="544" r="9" />
    <circle cx="318" cy="546" r="11" />
  </g>
  <g fill="url(#emboss-circle)" opacity="0.5">
    <circle cx="88" cy="40" r="5" />
    <circle cx="334" cy="38" r="6" />
    <circle cx="28" cy="300" r="7" />
    <circle cx="394" cy="316" r="6" />
    <circle cx="210" cy="554" r="5" />
  </g>

  <!-- Outer delicate gold-foil hairline frame -->
  <rect x="18" y="18" width="384" height="544" rx="14" fill="none" stroke="url(#gold-foil)" stroke-width="1.4" opacity="0.7" />
  <rect x="24" y="24" width="372" height="532" rx="10" fill="none" stroke="#DFD4BE" stroke-width="0.8" />

  <!-- Arched Winter Night Scene -->
  <g clip-path="url(#arch-window)">
    <rect x="48" y="64" width="324" height="408" fill="url(#cabin-sky)" />

    <!-- Soft stars & crescent moon -->
    <g fill="#FEF9C3" opacity="0.9">
      <circle cx="96" cy="148" r="1.6" />
      <circle cx="132" cy="112" r="1.2" />
      <circle cx="174" cy="158" r="1.4" />
      <circle cx="256" cy="142" r="1.5" />
      <circle cx="284" cy="108" r="1.3" />
      <circle cx="332" cy="154" r="1.7" />
      <circle cx="118" cy="204" r="1.2" />
      <circle cx="316" cy="212" r="1.2" />
    </g>
    <path d="M 304 146 A 20 20 0 1 0 326 172 A 16 16 0 1 1 304 146 Z" fill="#FDE68A" opacity="0.92" />

    <!-- Distant snowy hills -->
    <path d="M 48 368 Q 140 330 232 362 T 372 352 L 372 472 L 48 472 Z" fill="#CBD5E1" opacity="0.35" />
    <path d="M 48 394 Q 158 368 258 392 T 372 384 L 372 472 L 48 472 Z" fill="#E2E8F0" opacity="0.65" />

    <!-- Background evergreen pine trees -->
    <g fill="#1E3A34">
      <polygon points="88,288 64,376 112,376" />
      <polygon points="88,314 58,402 118,402" />
      <polygon points="126,304 104,388 148,388" />
      <polygon points="326,282 298,376 354,376" />
      <polygon points="326,312 294,404 358,404" />
      <polygon points="288,314 266,388 310,388" />
    </g>

    <!-- Snow caps on trees -->
    <g fill="#F8FAFC" opacity="0.92">
      <polygon points="88,288 76,326 100,326" />
      <polygon points="126,304 116,336 136,336" />
      <polygon points="326,282 312,324 340,324" />
    </g>

    <!-- Chimney & gentle curling smoke -->
    <path d="M 244 268 C 242 252, 256 244, 252 228 C 248 214, 264 206, 260 192" fill="none" stroke="#E2E8F0" stroke-width="5" stroke-linecap="round" opacity="0.45" />
    <rect x="236" y="274" width="16" height="34" rx="2" fill="#7C2D12" />
    <rect x="233" y="271" width="22" height="5" rx="2" fill="#F8FAFC" />

    <!-- Cozy Nordic Cabin -->
    <rect x="150" y="330" width="120" height="74" rx="3" fill="#78350F" />
    <g stroke="#5C280B" stroke-width="1.2" opacity="0.55">
      <line x1="150" y1="346" x2="270" y2="346" />
      <line x1="150" y1="362" x2="270" y2="362" />
      <line x1="150" y1="378" x2="270" y2="378" />
      <line x1="150" y1="394" x2="270" y2="394" />
    </g>

    <!-- Pitched roof + thick snow blanket -->
    <polygon points="134,334 210,272 286,334" fill="#451A03" />
    <path d="M 130 334 L 210 268 L 290 334 C 282 342, 270 339, 264 334 L 210 284 L 156 334 C 148 340, 138 342, 130 334 Z" fill="#F8FAFC" />

    <!-- Warm cabin door & mullioned windows -->
    <rect x="197" y="356" width="26" height="48" rx="13" fill="#92400E" stroke="#FDE68A" stroke-width="1" />
    <circle cx="217" cy="382" r="2.1" fill="#FCD34D" />

    <rect x="163" y="348" width="24" height="24" rx="3" fill="url(#window-glow)" stroke="#451A03" stroke-width="2" />
    <line x1="175" y1="348" x2="175" y2="372" stroke="#451A03" stroke-width="1.6" />
    <line x1="163" y1="360" x2="187" y2="360" stroke="#451A03" stroke-width="1.6" />

    <rect x="233" y="348" width="24" height="24" rx="3" fill="url(#window-glow)" stroke="#451A03" stroke-width="2" />
    <line x1="245" y1="348" x2="245" y2="372" stroke="#451A03" stroke-width="1.6" />
    <line x1="233" y1="360" x2="257" y2="360" stroke="#451A03" stroke-width="1.6" />

    <!-- Foreground snowdrift & warm window reflection on snow -->
    <path d="M 48 408 Q 130 392 212 406 T 372 402 L 372 472 L 48 472 Z" fill="#FAF5EB" />
    <ellipse cx="175" cy="416" rx="22" ry="6" fill="#FDE68A" opacity="0.35" />
    <ellipse cx="245" cy="416" rx="22" ry="6" fill="#FDE68A" opacity="0.35" />
    <path d="M 197 404 Q 210 434 188 472 L 234 472 Q 222 434 223 404 Z" fill="#E2D7C1" opacity="0.55" />

    <!-- Festoon string-light wire -->
    <path d="M 46 92 Q 130 136 210 130 T 374 90" fill="none" stroke="#1E293B" stroke-width="2" stroke-linecap="round" />
    <path d="M 118 82 Q 210 92 302 80" fill="none" stroke="#1E293B" stroke-width="1.4" stroke-linecap="round" opacity="0.7" />
  </g>

  <!-- Gold foil arch border around scene -->
  <path d="M 48 220 C 48 118, 118 64, 210 64 C 302 64, 372 118, 372 220 L 372 456 C 372 465, 365 472, 356 472 L 64 472 C 55 472, 48 465, 48 456 Z" fill="none" stroke="url(#gold-foil)" stroke-width="2.2" />

  ${includeStaticBulbs ? renderStaticBulbs(litBulbIds) : ""}

  <!-- Subtle editorial cover caption -->
  <text x="210" y="496" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" letter-spacing="3.5" fill="#4A3525">WARM WINTER WISHES</text>
  <line x1="168" y1="508" x2="252" y2="508" stroke="url(#gold-foil)" stroke-width="1" opacity="0.8" />
</svg>`;
}

export const defaultTheme: CardTheme = {
  id: "default",
  name: "Cozy Winter Cabin",
  description: "Embossed cream cardstock with a snowy Nordic cabin and interactive string lights.",
  isPrivate: false,
  series: "Open-Source Starter",
  aspectRatio: "420 / 580",
  frontCopy: "WARM WINTER WISHES",
  insideCopy: "Wishing you quiet snowy evenings, warm mugs by the fire, and a bright year ahead.",
  physicalFinish: "embossed-snow-cardstock",
  animationPreset: "twinkling-bulbs",
  interactiveProps: {
    hasBulbMap: true,
    bulbCount: BULBS.length,
    tiltSpecularSheen: true,
  },
  envelope: {
    colorHex: "#9E1F28",
    flapColorHex: "#8C1A22",
    textColorHex: "#FDF8EE",
    linerPattern: "stars",
  },
  palette: {
    paperBg: "#FAF5EB",
    paperInnerBg: "#FCF9F2",
    inkPrimary: "#2A211B",
    accent: "#B91C1C",
    goldFoil: "#C29B52",
    backdropGradient: "radial-gradient(circle at 50% 25%, #1E293B 0%, #0F172A 65%, #090D16 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Season’s Greetings",
    body: "Wishing you quiet snowy evenings, warm mugs by the fire, and a bright year ahead.",
    signature: "With warmth,",
  },
  bulbs: BULBS,
  renderCoverBaseSvg: () => buildCoverSvg(false),
  renderCoverFullSvg: (litBulbIds?: string[]) => buildCoverSvg(true, litBulbIds),
  renderInsideRightMotifSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 72" width="320" height="72">
  <path d="M 16 18 Q 90 48 160 38 T 304 18" fill="none" stroke="#8C7355" stroke-width="1.3" stroke-linecap="round" />
  <g stroke="#8C7355" stroke-width="1.2" fill="#FEF3C7">
    <ellipse cx="64" cy="37" rx="4.2" ry="6" transform="rotate(-12 64 37)" />
    <ellipse cx="112" cy="43" rx="4.2" ry="6" transform="rotate(-4 112 43)" fill="#FECACA" />
    <ellipse cx="160" cy="42" rx="4.2" ry="6" fill="#BAE6FD" />
    <ellipse cx="208" cy="41" rx="4.2" ry="6" transform="rotate(5 208 41)" fill="#FDE68A" />
    <ellipse cx="256" cy="36" rx="4.2" ry="6" transform="rotate(12 256 36)" fill="#FECACA" />
  </g>
  <g stroke="#C29B52" stroke-width="1" stroke-linecap="round" opacity="0.85">
    <line x1="160" y1="54" x2="160" y2="66" />
    <line x1="154" y1="60" x2="166" y2="60" />
    <line x1="156" y1="56" x2="164" y2="64" />
    <line x1="164" y1="56" x2="156" y2="64" />
  </g>
</svg>`,
  renderBackCoverSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect x="0" y="0" width="420" height="580" fill="#FAF5EB" />
  <rect x="18" y="18" width="384" height="544" rx="14" fill="none" stroke="#C29B52" stroke-width="1.1" opacity="0.55" />
  <g transform="translate(210 278)" stroke="#B68B42" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.85">
    <line x1="0" y1="-18" x2="0" y2="18" />
    <line x1="-18" y1="0" x2="18" y2="0" />
    <line x1="-13" y1="-13" x2="13" y2="13" />
    <line x1="13" y1="-13" x2="-13" y2="13" />
    <circle cx="0" cy="0" r="4" fill="#FAF5EB" />
  </g>
  <text x="210" y="324" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11" letter-spacing="2.4" fill="#7C6552">HANDCRAFTED WITH POSTD</text>
</svg>`,
};
