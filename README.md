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
  - Clean 3-zone workspace across **Envelope**, **Cover**, and **Inside** views.
  - Continuous cross-spread Apple Pencil vector drawing (`perfect-freehand`) with pressure, tilt shading, circular color wheel, Object & Pixel erasing, writing guides, and `2`-finger Undo / `3`-finger Redo.
  - Live PC ↔ iPad QR pairing over your local network.
  - Draggable stickers across front cover, left, and right panels + custom photo covers.
  - Soundtrack **Library** with theme-matched suggestions, YouTube search, **Smart BGM** chapter/heat-curve loop analysis, custom audio uploads, and Sound Check loudness leveling.
- **3D Preview & Delivery (`/card` & `/c/[id]`)**
  - 2-step envelope unseal (break wax seal → swipe up to reveal cover art) and weighted cardstock opening spring.
  - Mystery pull-out **Gift Card Insert** with flip-to-reveal redemption code and link.
  - Shareable card links (`/c/[id]`, with optional passcode), self-contained **Offline `.html`** cards (with embedded audio), and duplex bi-fold **`.pdf`** printing.

## Getting Started

```bash
npm install
npm run dev
```

To pair an iPad on the same Wi-Fi network:

```bash
npm run dev:lan
```

Then open `/compose` on desktop, open **••• → Pair iPad**, and scan the QR code with your iPad Camera.

## Deploying to Vercel

Postd runs cleanly on Vercel using Next.js App Router with zero required external accounts for local card creation, offline `.html` export, and printable `.pdf` export:

- `NEXT_PUBLIC_ENABLE_PRIVATE_THEMES=false` *(recommended default so only public MIT themes are bundled)*
- Optional for short share links (`/c/[id]`) and cross-device iPad pairing (`/api/drafts`): configure `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, and `CLOUDFLARE_D1_API_TOKEN` in your Vercel project environment variables.

## Private & Custom Themes (`src/themes/private/`)

`src/themes/private/` and `private-themes/` are `.gitignore`'d so personal or copyrighted artwork stays local while keeping this repository cleanly MIT-licensed.

1. Copy `src/themes/private.example/` to `src/themes/private/`.
2. Customize `src/themes/private/index.ts` and export `privateThemes: CardTheme[]`.
3. Run `npm run dev` or `npm run build` — `scripts/sync-themes.ts` automatically wires your private themes in without modifying tracked files.

## License

[MIT](./LICENSE)
