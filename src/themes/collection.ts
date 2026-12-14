import type { CardTheme } from "./types";

function stationeryBackSvg(paperBg: string, borderHex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect x="0" y="0" width="420" height="580" fill="${paperBg}" />
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="${borderHex}" stroke-width="1" opacity="0.48" />
  <line x1="158" y1="452" x2="194" y2="452" stroke="${borderHex}" stroke-width="1" opacity="0.55" />
  <path d="M 210 441 L 212.5 449.5 L 221 452 L 212.5 454.5 L 210 463 L 207.5 454.5 L 199 452 L 207.5 449.5 Z" fill="${borderHex}" opacity="0.72" />
  <line x1="226" y1="452" x2="262" y2="452" stroke="${borderHex}" stroke-width="1" opacity="0.55" />
</svg>`;
}

function insideStarMotifSvg(accentHex: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 64" width="320" height="64">
  <line x1="42" y1="32" x2="132" y2="32" stroke="${accentHex}" stroke-width="1" opacity="0.6" />
  <line x1="188" y1="32" x2="278" y2="32" stroke="${accentHex}" stroke-width="1" opacity="0.6" />
  <path d="M 160 12 L 164 27 L 179 32 L 164 37 L 160 52 L 156 37 L 141 32 L 156 27 Z" fill="${accentHex}" opacity="0.82" />
</svg>`;
}

const sakuraBlossomTheme: CardTheme = {
  id: "sakura-blossom",
  name: "Sakura Blossom",
  description: "Soft blush cardstock with spring cherry blossoms",
  aspectRatio: "5 / 7.18",
  animationPreset: "iridescent-shimmer",
  envelope: {
    colorHex: "#B55D6D",
    flapColorHex: "#9F4D5D",
    textColorHex: "#FFF5F7",
    linerPattern: "stars",
  },
  palette: {
    paperBg: "#FFF5F6",
    paperInnerBg: "#FFFAFA",
    inkPrimary: "#4A252E",
    accent: "#DB2777",
    goldFoil: "#D4A373",
    backdropGradient: "radial-gradient(circle at 50% 25%, #3B1F2B 0%, #1F121B 68%, #10090F 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Thinking of You",
    body: "Wishing you gentle days, warm sunshine, and plenty of little moments to smile about.",
    signature: "With love,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="sakura-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF0F3" />
      <stop offset="100%" stop-color="#FDE2E7" />
    </linearGradient>
    <radialGradient id="petal-grad" cx="40%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#FFFFFF" />
      <stop offset="100%" stop-color="#F9A8D4" />
    </radialGradient>
  </defs>
  <rect width="420" height="580" fill="url(#sakura-bg)" />
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="#E2B4BD" stroke-width="1.2" />
  <path d="M 14 148 Q 124 128 216 176 Q 290 214 362 184" fill="none" stroke="#6B4236" stroke-width="6.5" stroke-linecap="round" />
  <path d="M 122 142 Q 168 96 220 92" fill="none" stroke="#6B4236" stroke-width="3.6" stroke-linecap="round" />
  <path d="M 244 188 Q 288 228 334 252" fill="none" stroke="#6B4236" stroke-width="3.2" stroke-linecap="round" />
  <g fill="url(#petal-grad)" stroke="#EC4899" stroke-width="0.8" stroke-opacity="0.35">
    <g transform="translate(116 144)">
      <ellipse cx="0" cy="-14" rx="10" ry="14" /><ellipse cx="13" cy="-4" rx="10" ry="14" transform="rotate(72 13 -4)" />
      <ellipse cx="8" cy="11" rx="10" ry="14" transform="rotate(144 8 11)" /><ellipse cx="-8" cy="11" rx="10" ry="14" transform="rotate(-144 -8 11)" />
      <ellipse cx="-13" cy="-4" rx="10" ry="14" transform="rotate(-72 -13 -4)" />
      <circle cx="0" cy="0" r="5" fill="#FDE047" stroke="none" />
    </g>
    <g transform="translate(218 96) scale(0.9)">
      <ellipse cx="0" cy="-14" rx="10" ry="14" /><ellipse cx="13" cy="-4" rx="10" ry="14" transform="rotate(72 13 -4)" />
      <ellipse cx="8" cy="11" rx="10" ry="14" transform="rotate(144 8 11)" /><ellipse cx="-8" cy="11" rx="10" ry="14" transform="rotate(-144 -8 11)" />
      <ellipse cx="-13" cy="-4" rx="10" ry="14" transform="rotate(-72 -13 -4)" />
      <circle cx="0" cy="0" r="5" fill="#FDE047" stroke="none" />
    </g>
    <g transform="translate(298 202) scale(1.1)">
      <ellipse cx="0" cy="-14" rx="10" ry="14" /><ellipse cx="13" cy="-4" rx="10" ry="14" transform="rotate(72 13 -4)" />
      <ellipse cx="8" cy="11" rx="10" ry="14" transform="rotate(144 8 11)" /><ellipse cx="-8" cy="11" rx="10" ry="14" transform="rotate(-144 -8 11)" />
      <ellipse cx="-13" cy="-4" rx="10" ry="14" transform="rotate(-72 -13 -4)" />
      <circle cx="0" cy="0" r="5" fill="#FDE047" stroke="none" />
    </g>
  </g>
  <g fill="#F472B6" opacity="0.55">
    <ellipse cx="94" cy="312" rx="7" ry="4" transform="rotate(24 94 312)" />
    <ellipse cx="184" cy="376" rx="8" ry="4.5" transform="rotate(-18 184 376)" />
    <ellipse cx="322" cy="336" rx="6.5" ry="3.5" transform="rotate(42 322 336)" />
    <ellipse cx="142" cy="442" rx="7" ry="4" transform="rotate(-32 142 442)" />
    <ellipse cx="268" cy="466" rx="6" ry="3.5" transform="rotate(16 268 466)" />
  </g>
  <text x="210" y="494" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="18" letter-spacing="4" fill="#6D283D">FOR YOU</text>
</svg>`,
  renderCoverFullSvg: () => sakuraBlossomTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#DB2777"),
  renderBackCoverSvg: () => stationeryBackSvg("#FFF5F6", "#D9A3AF"),
};

const midnightAuroraTheme: CardTheme = {
  id: "midnight-aurora",
  name: "Midnight Aurora",
  description: "Boreal indigo sky with shimmering emerald ribbons",
  aspectRatio: "5 / 7.18",
  animationPreset: "snow-parallax",
  envelope: {
    colorHex: "#1E4D3B",
    flapColorHex: "#163B2D",
    textColorHex: "#ECFDF5",
    linerPattern: "snowflakes",
  },
  palette: {
    paperBg: "#0F1D32",
    paperInnerBg: "#FAF8F3",
    inkPrimary: "#1E293B",
    accent: "#10B981",
    goldFoil: "#A7F3D0",
    backdropGradient: "radial-gradient(circle at 50% 25%, #122E3D 0%, #091826 68%, #040B14 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Starry Winter Wishes",
    body: "May your nights sparkle with wonder and your days glow with warmth and peace.",
    signature: "Warmly,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="aurora-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#071124" />
      <stop offset="65%" stop-color="#0F2642" />
      <stop offset="100%" stop-color="#193A56" />
    </linearGradient>
    <linearGradient id="aurora-glow" x1="0" y1="0" x2="1" y2="0.6">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.72" />
      <stop offset="50%" stop-color="#38BDF8" stop-opacity="0.58" />
      <stop offset="100%" stop-color="#A78BFA" stop-opacity="0.62" />
    </linearGradient>
  </defs>
  <rect width="420" height="580" fill="url(#aurora-sky)" />
  <path d="M -20 185 Q 95 95 215 165 T 440 120 L 440 280 Q 300 325 180 260 T -20 310 Z" fill="url(#aurora-glow)" opacity="0.55" />
  <path d="M 0 155 Q 130 220 265 130 T 420 175 L 420 240 Q 285 210 155 275 T 0 225 Z" fill="#6EE7B7" opacity="0.28" />
  <g fill="#FEF9C3" opacity="0.88">
    <circle cx="64" cy="72" r="1.4" /><circle cx="142" cy="54" r="1.6" /><circle cx="238" cy="82" r="1.3" />
    <circle cx="318" cy="58" r="1.7" /><circle cx="366" cy="108" r="1.2" /><circle cx="96" cy="126" r="1.1" />
  </g>
  <path d="M 0 432 Q 115 390 225 426 T 420 404 L 420 580 L 0 580 Z" fill="#E2E8F0" />
  <path d="M 0 462 Q 160 442 290 468 T 420 452 L 420 580 L 0 580 Z" fill="#F8FAFC" />
  <g fill="#0F2E2A">
    <polygon points="62,366 36,448 88,448" /><polygon points="104,388 82,456 126,456" />
    <polygon points="326,356 296,446 356,446" /><polygon points="368,382 344,454 392,454" />
  </g>
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="#99F6E4" stroke-width="1" opacity="0.38" />
  <text x="210" y="496" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="15" letter-spacing="3.5" fill="#1E293B">WINTER WONDER</text>
</svg>`,
  renderCoverFullSvg: () => midnightAuroraTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#059669"),
  renderBackCoverSvg: () => stationeryBackSvg("#0F1D32", "#6EE7B7"),
};

const cozyMatchaTheme: CardTheme = {
  id: "cozy-matcha",
  name: "Cozy Matcha Café",
  description: "Oat-cream stationery with warm matcha latte art",
  aspectRatio: "5 / 7.18",
  animationPreset: "foil-tilt",
  envelope: {
    colorHex: "#5B7553",
    flapColorHex: "#496042",
    textColorHex: "#F7FAF3",
    linerPattern: "stripes",
  },
  palette: {
    paperBg: "#F7F3E8",
    paperInnerBg: "#FCFBF6",
    inkPrimary: "#2F3E2E",
    accent: "#4D7C0F",
    goldFoil: "#B69B5D",
    backdropGradient: "radial-gradient(circle at 50% 25%, #2B3A29 0%, #172116 68%, #0C120C 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Warm Sips & Kindness",
    body: "Here is to cozy mornings, unhurried catch-ups, and good things brewing all season long.",
    signature: "Cheers,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect width="420" height="580" fill="#F7F3E8" />
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="#A3B18A" stroke-width="1.2" />
  <ellipse cx="210" cy="364" rx="92" ry="22" fill="#E6DEC8" />
  <ellipse cx="210" cy="358" rx="84" ry="18" fill="#FFFFFF" stroke="#D6CCB2" stroke-width="1.2" />
  <path d="M 276 286 C 312 286, 312 326, 274 328" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" />
  <path d="M 276 286 C 312 286, 312 326, 274 328" fill="none" stroke="#D6CCB2" stroke-width="1.5" stroke-linecap="round" />
  <path d="M 142 268 L 278 268 C 276 336, 248 358, 210 358 C 172 358, 144 336, 142 268 Z" fill="#FFFFFF" stroke="#D6CCB2" stroke-width="1.5" />
  <ellipse cx="210" cy="268" rx="68" ry="17" fill="#749E48" stroke="#D6CCB2" stroke-width="1.2" />
  <path d="M 210 278 C 194 266, 198 256, 210 264 C 222 256, 226 266, 210 278 Z" fill="#F8FAFC" />
  <path d="M 188 228 C 184 210, 198 202, 194 184" fill="none" stroke="#C5BEA8" stroke-width="3" stroke-linecap="round" opacity="0.65" />
  <path d="M 214 222 C 218 202, 204 192, 212 174" fill="none" stroke="#C5BEA8" stroke-width="3" stroke-linecap="round" opacity="0.65" />
  <path d="M 238 232 C 242 214, 230 206, 236 190" fill="none" stroke="#C5BEA8" stroke-width="2.6" stroke-linecap="round" opacity="0.55" />
  <g fill="#84A98C" opacity="0.72">
    <ellipse cx="116" cy="148" rx="18" ry="8" transform="rotate(-28 116 148)" />
    <ellipse cx="304" cy="148" rx="18" ry="8" transform="rotate(28 304 148)" />
  </g>
  <text x="210" y="476" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" letter-spacing="3.5" fill="#3A5A40">COZY MOMENTS</text>
</svg>`,
  renderCoverFullSvg: () => cozyMatchaTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#588157"),
  renderBackCoverSvg: () => stationeryBackSvg("#F7F3E8", "#A3B18A"),
};

const goldenCelebrationTheme: CardTheme = {
  id: "golden-celebration",
  name: "Golden Confetti",
  description: "Champagne gold stars & confetti on warm ivory",
  aspectRatio: "5 / 7.18",
  animationPreset: "foil-tilt",
  envelope: {
    colorHex: "#7F1D1D",
    flapColorHex: "#691515",
    textColorHex: "#FEF3C7",
    linerPattern: "stars",
  },
  palette: {
    paperBg: "#FFFDF7",
    paperInnerBg: "#FFFEFA",
    inkPrimary: "#3B2818",
    accent: "#D97706",
    goldFoil: "#D4AF37",
    backdropGradient: "radial-gradient(circle at 50% 25%, #3D2314 0%, #1F120A 68%, #100905 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Cheers To You!",
    body: "Celebrating every milestone, big and small—may this next chapter shine brightest of all.",
    signature: "With celebration,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <rect width="420" height="580" fill="#FFFDF7" />
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="#D4AF37" stroke-width="1.5" opacity="0.72" />
  <rect x="28" y="28" width="364" height="524" rx="10" fill="none" stroke="#E5C97B" stroke-width="0.8" />
  <g fill="#D4AF37">
    <path d="M 210 156 L 222 198 L 264 210 L 222 222 L 210 264 L 198 222 L 156 210 L 198 198 Z" opacity="0.88" />
    <path d="M 118 124 L 123 141 L 140 146 L 123 151 L 118 168 L 113 151 L 96 146 L 113 141 Z" opacity="0.7" />
    <path d="M 304 128 L 309 145 L 326 150 L 309 155 L 304 172 L 299 155 L 282 150 L 299 145 Z" opacity="0.7" />
  </g>
  <g opacity="0.78">
    <circle cx="94" cy="242" r="5" fill="#FBBF24" /><circle cx="328" cy="246" r="6" fill="#F59E0B" />
    <circle cx="144" cy="314" r="4.5" fill="#FCA5A5" /><circle cx="282" cy="318" r="5" fill="#FCD34D" />
    <rect x="114" y="204" width="12" height="5" rx="2" transform="rotate(-24 114 204)" fill="#E11D48" />
    <rect x="292" y="198" width="12" height="5" rx="2" transform="rotate(28 292 198)" fill="#F59E0B" />
    <rect x="172" y="102" width="10" height="4" rx="2" transform="rotate(18 172 102)" fill="#D4AF37" />
    <rect x="242" y="106" width="10" height="4" rx="2" transform="rotate(-18 242 106)" fill="#FB7185" />
  </g>
  <text x="210" y="424" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="22" letter-spacing="4" fill="#5C3D1E">CELEBRATE</text>
  <text x="210" y="454" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="11" letter-spacing="3" fill="#9A6B2F">WISHING YOU JOY</text>
</svg>`,
  renderCoverFullSvg: () => goldenCelebrationTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#D4AF37"),
  renderBackCoverSvg: () => stationeryBackSvg("#FFFDF7", "#D4AF37"),
};

const coastalAirmailTheme: CardTheme = {
  id: "coastal-airmail",
  name: "Coastal Airmail",
  description: "Crisp Riviera airmail border with calm ocean sunset",
  aspectRatio: "5 / 7.18",
  animationPreset: "iridescent-shimmer",
  envelope: {
    colorHex: "#1E40AF",
    flapColorHex: "#1E3A8A",
    textColorHex: "#EFF6FF",
    linerPattern: "stripes",
  },
  palette: {
    paperBg: "#F8FAFC",
    paperInnerBg: "#FFFFFF",
    inkPrimary: "#1E3A5F",
    accent: "#2563EB",
    goldFoil: "#60A5FA",
    backdropGradient: "radial-gradient(circle at 50% 25%, #1E3A5F 0%, #0F1E33 68%, #07101C 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Greetings From Afar",
    body: "Sending sunshine, salty breezes, and a whole stack of warm wishes straight to your doorstep.",
    signature: "Wish you were here,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="sea-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#BAE6FD" />
      <stop offset="65%" stop-color="#FEF3C7" />
      <stop offset="100%" stop-color="#FECACA" />
    </linearGradient>
    <clipPath id="airmail-win">
      <rect x="44" y="64" width="332" height="360" rx="12" />
    </clipPath>
  </defs>
  <rect width="420" height="580" fill="#F8FAFC" />
  <rect x="14" y="14" width="392" height="552" rx="16" fill="none" stroke="#DC2626" stroke-width="3" stroke-dasharray="18 14" opacity="0.72" />
  <rect x="14" y="14" width="392" height="552" rx="16" fill="none" stroke="#2563EB" stroke-width="3" stroke-dasharray="18 14" stroke-dashoffset="16" opacity="0.72" />
  <g clip-path="url(#airmail-win)">
    <rect x="44" y="64" width="332" height="360" fill="url(#sea-sky)" />
    <circle cx="210" cy="242" r="44" fill="#FDE047" opacity="0.92" />
    <rect x="44" y="268" width="332" height="156" fill="#0284C7" opacity="0.88" />
    <path d="M 44 294 Q 140 282 230 296 T 376 290" fill="none" stroke="#BAE6FD" stroke-width="2" opacity="0.75" />
    <path d="M 44 332 Q 160 322 260 334 T 376 326" fill="none" stroke="#BAE6FD" stroke-width="1.8" opacity="0.55" />
  </g>
  <rect x="44" y="64" width="332" height="360" rx="12" fill="none" stroke="#1E3A5F" stroke-width="1" opacity="0.2" />
  <text x="210" y="486" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" letter-spacing="4" fill="#1E3A5F">PAR AVION · GREETINGS</text>
</svg>`,
  renderCoverFullSvg: () => coastalAirmailTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#2563EB"),
  renderBackCoverSvg: () => stationeryBackSvg("#F8FAFC", "#93C5FD"),
};

const pastelCloudsTheme: CardTheme = {
  id: "pastel-clouds",
  name: "Pastel Cloud Mail",
  description: "Dreamy lavender-pink sky with fluffy clouds & stars",
  aspectRatio: "5 / 7.18",
  animationPreset: "snow-parallax",
  envelope: {
    colorHex: "#A8558A",
    flapColorHex: "#8F4274",
    textColorHex: "#FDF4FF",
    linerPattern: "stars",
  },
  palette: {
    paperBg: "#FDF2F8",
    paperInnerBg: "#FFFDFE",
    inkPrimary: "#4A1D4D",
    accent: "#C026D3",
    goldFoil: "#F472B6",
    backdropGradient: "radial-gradient(circle at 50% 25%, #3B1E4A 0%, #20112B 68%, #100817 100%)",
  },
  defaultGreeting: {
    recipientPlaceholder: "Friend",
    headline: "Sweetest Wishes",
    body: "Sending fluffy clouds, bright little stars, and a pocketful of joy your way today.",
    signature: "Sending hugs,",
  },
  bulbs: [],
  renderCoverBaseSvg: () => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="420" height="580">
  <defs>
    <linearGradient id="dream-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#E9D5FF" />
      <stop offset="55%" stop-color="#FBCFE8" />
      <stop offset="100%" stop-color="#FEF3C7" />
    </linearGradient>
  </defs>
  <rect width="420" height="580" fill="url(#dream-sky)" />
  <path d="M 282 104 A 26 26 0 1 0 310 138 A 21 21 0 1 1 282 104 Z" fill="#FEF08A" />
  <g fill="#FFFFFF" opacity="0.92">
    <path d="M 78 232 C 62 232 54 220 58 208 C 60 194 78 188 90 196 C 98 180 124 180 134 196 C 148 192 162 204 158 218 C 162 228 152 232 140 232 Z" />
    <path d="M 232 292 C 216 292 206 280 212 266 C 214 252 234 246 248 256 C 258 238 288 240 296 258 C 312 254 326 268 320 282 C 322 290 312 292 300 292 Z" />
    <path d="M 96 368 C 82 368 74 358 78 346 C 82 334 98 330 108 338 C 118 322 142 324 148 338 C 160 336 170 348 166 360 C 168 366 158 368 148 368 Z" />
  </g>
  <g fill="#FEF9C3" opacity="0.9">
    <path d="M 118 108 L 121 116 L 129 119 L 121 122 L 118 130 L 115 122 L 107 119 L 115 116 Z" />
    <path d="M 224 154 L 227 162 L 235 165 L 227 168 L 224 176 L 221 168 L 213 165 L 221 162 Z" />
    <circle cx="176" cy="96" r="2.2" /><circle cx="332" cy="184" r="2" />
  </g>
  <rect x="20" y="20" width="380" height="540" rx="14" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity="0.6" />
  <text x="210" y="486" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="16" letter-spacing="3.5" fill="#6B21A8">DREAMY WISHES</text>
</svg>`,
  renderCoverFullSvg: () => pastelCloudsTheme.renderCoverBaseSvg(),
  renderInsideRightMotifSvg: () => insideStarMotifSvg("#C026D3"),
  renderBackCoverSvg: () => stationeryBackSvg("#FDF2F8", "#E879F9"),
};

export const EXTRA_PUBLIC_THEMES: CardTheme[] = [
  sakuraBlossomTheme,
  midnightAuroraTheme,
  cozyMatchaTheme,
  goldenCelebrationTheme,
  coastalAirmailTheme,
  pastelCloudsTheme,
];
