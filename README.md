# Postd

*Originally codenamed Project Snoops.*

An open-source (MIT-licensed), local-first Next.js interactive 3D greeting card app: tactile 2-step wax-seal envelope opening, continuous `0°–180°` fold hinge physics, iPad + Apple Pencil cross-spread handwriting, draggable die-cut stickers, curated & Smart BGM soundtracks, mystery gift card inserts, and portable offline/printable exports.

## Screenshots

| Welcome & Local Workspace | Compose Studio (Inside Spread) |
| :---: | :---: |
| ![Welcome Splash](docs/screenshots/home.png) | ![Compose Inside Spread](docs/screenshots/compose-inside.png) |
| **Wax-Seal Envelope Preview** | **3D Card & Mystery Gift Card** |
| ![Envelope Preview](docs/screenshots/preview-envelope.png) | ![Open Card with Gift Card](docs/screenshots/preview-card.png) |

## Features

- **Local Card Workspace & Master Backups (`/`)**
  - Zero-account local workflow: non-tracking save cookie keeps multiple card drafts in browser storage, alongside one-click **Master Backup (`.json`)** export and import.
  - **New Card Wizard** to start from an illustrated theme or **Build from Scratch** (pick your own envelope and front cover).
  - Built-in **Quick Start Tips** guide.
- **Compose (`/compose`)**
  - **Guided 4-Step Flow** (`1 Envelope → 2 Cover → 3 Inside → 4 Extras → Preview & Send`) with clickable top stepper navigation and toggleable **Guided Tips** (available anytime in **•••** or Home **Tips**).
  - Continuous cross-spread Apple Pencil vector drawing (`perfect-freehand`) with pressure, tilt shading, circular color wheel, Object & Pixel erasing, writing guides, and `2`-finger Undo / `3`-finger Redo.
  - **Typed Left-Page Notes** (with 1:1 Compose-to-Preview `cqw` typography parity) alongside custom **Handwriting Font Maker** (`/font-maker` & in-Compose modal) with iPhone / iPad QR sync and downloadable `.ttf` font export embedded directly inside cards and offline keepsakes.
  - Live PC ↔ iPhone / iPad QR pairing over your local network.
  - Draggable stickers across front cover, left, and right panels + custom cover image uploads with built-in resolution guidance (`840 × 1160 px` `5:7 portrait` recommended, auto-resized cleanly up to `900 × 1320 px`, plus non-blocking low-res and landscape crop hints).
  - Dedicated **Step 4 (Extras)** for optional Soundtracks (**Library**, YouTube search, **Smart BGM**, custom audio uploads, **Sound Check**) and Digital Gift Cards, or skip straight to Preview.
- **3D Preview & Delivery (`/card` & `/c/[id]`)**
  - 2-step envelope unseal (theme-matched wax seal → swipe up to reveal cover art) with a gentle auto-fading `Open` tap cue on the closed cover so cover artwork shines unobstructed.
  - **Full-Viewport Preview Zoom & Pan:** Uncropped `1× ↔ 1.75×` dock toggle, pinch-to-zoom, drag-to-pan across left and right pages, double-click/tap reset, and keyboard shortcuts (`+`/`=`, `-`, `0`, `←`/`→`, `Space`) — supported in both live Preview and Offline `.html` exports.
  - **Accessibility (WCAG 2.2 AA):** Global `:focus-visible` keyboard outlines, skip navigation (`#main-content`), `Escape` dismissal with focus restoration, ARIA live status/error announcements, and `prefers-reduced-motion` support.
  - Mystery pull-out **Gift Card Insert** with **Zero-Knowledge End-to-End Encryption (`AES-256-GCM`)**: cards containing gift cards require a `6+` character passcode (`PBKDF2-SHA256`), encrypt the gift card in your browser before saving so the server never sees plaintext codes, enforce progressive brute-force lockouts on unlock, and automatically strip gift card data from 24-hour pairing drafts.
  - Shareable `16`-character card links (`/c/[id]`, with optional or gift-enforced passcode), self-contained **Offline `.html`** cards (with embedded audio & custom fonts), and duplex bi-fold **`.pdf`** printing.

## Getting Started

```bash
npm install
npm run dev
```

To pair an iPad on the same Wi-Fi network:

```bash
npm run dev:lan
```

Then open `/compose` on desktop, open **••• → Pair iPhone / iPad**, and scan the QR code with your iPhone or iPad Camera.

## Deploying to Vercel

Postd runs cleanly on Vercel using Next.js App Router with zero required external accounts for local card creation, offline `.html` export, and printable `.pdf` export:

- `NEXT_PUBLIC_ENABLE_PRIVATE_THEMES=false` *(recommended default so only public MIT themes are bundled)*
- Optional for short share links (`/c/[id]`) and cross-device iPad pairing (`/api/drafts`): configure `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, and `CLOUDFLARE_D1_API_TOKEN` in your Vercel project environment variables.

## Private & Custom Themes (`src/themes/private/`)

`src/themes/private/` and `private-themes/` are `.gitignore`'d so personal or copyrighted artwork stays local while keeping this repository cleanly MIT-licensed.

1. Copy `src/themes/private.example/` to `src/themes/private/`.
2. Customize `src/themes/private/index.ts` and export `privateThemes: CardTheme[]`.
3. Run `npm run dev` or `npm run build` — `scripts/sync-themes.ts` automatically wires your private themes in without modifying tracked files.

## Adding Featured Artist Themes & Envelopes

Card themes (`src/themes/types.ts`) and envelopes (`src/lib/envelopes.ts`) support an optional `artist?: { name, handle?, url?, bio? }` field. Any public theme with `artist` set automatically appears in the **Featured Artists** section of the New Card Wizard, theme selectors, and Preview attribution pill. Recommended minimalist SVG `viewBox` dimensions are `0 0 420 580` (or `0 0 840 1160` at 2×) for front covers and closed envelopes.

## License

[MIT](./LICENSE)
