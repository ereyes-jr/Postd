import type { CardTheme } from "../types";
import { defaultTheme } from "../default";

/**
 * Example private theme file.
 * Copy `src/themes/private.example/` to `src/themes/private/` (which is .gitignore'd)
 * and customize your personal/scanned SVG layers without risking copyrighted assets
 * in your public MIT repository.
 */
export const privateThemes: CardTheme[] = [
  {
    ...defaultTheme,
    id: "private-example",
    name: "Personal Keepsake (Example)",
    description: "Template showing how to register a private .gitignore'd CardTheme.",
    defaultGreeting: {
      recipientPlaceholder: "Someone Special",
      headline: "Happy Holidays!",
      body: "Replace this theme's SVG renderers with your traced or scanned artwork.",
      signature: "Love always,",
    },
  },
];
