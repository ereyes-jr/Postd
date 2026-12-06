# Private Themes Directory (`src/themes/private/`)

`src/themes/private/` is listed in `.gitignore` so personal or copyrighted artwork (for example, traced Snoopy & Woodstock SVG layers for family cards) stays strictly local on your machine while keeping `project-snoops` cleanly MIT-licensed.

## How to add a private theme

1. Copy `src/themes/private.example/` to `src/themes/private/`.
2. Edit `src/themes/private/index.ts` and export `privateThemes: CardTheme[]`.
3. Run `npm run dev` (or `npm run sync-themes`).
4. `scripts/sync-themes.ts` automatically detects `src/themes/private/index.ts` and wires it into `src/themes/privateRegistry.generated.ts` (also `.gitignore`'d).
5. Your private theme immediately appears in `/compose`'s Theme Selector and works with URL sharing (`?theme=your-id`), offline `.html` keepsake exports, and printable `.pdf` exports.
