import type { Metadata, Viewport } from "next";
import { Caveat, DM_Sans, Lora, Playfair_Display } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-caveat",
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://postd.cards";

// Project Snoops (Postd)
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Postd",
  title: "Postd — Interactive Digital Greeting Cards",
  description:
    "Interactive 3D greeting cards with handwriting, stickers, soundtracks, and printable keepsakes.",
  openGraph: {
    siteName: "Postd",
    title: "Postd — Interactive Digital Greeting Cards",
    description:
      "Interactive 3D greeting cards with handwriting, stickers, soundtracks, and printable keepsakes.",
    url: "/",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Postd — Interactive Digital Greeting Cards",
    description:
      "Interactive 3D greeting cards with handwriting, stickers, soundtracks, and printable keepsakes.",
  },
  appleWebApp: {
    capable: true,
    title: "Postd",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0F172A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`h-full antialiased ${playfair.variable} ${lora.variable} ${dmSans.variable} ${caveat.variable}`}
    >
      <body className="min-h-full bg-[#090D16] text-neutral-900 dark:text-neutral-100 selection:bg-amber-200/40">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[120] focus:rounded-full focus:border focus:border-amber-400/80 focus:bg-neutral-950 focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white focus:shadow-xl"
        >
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
