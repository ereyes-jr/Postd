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

// Project Snoops (Postd)
export const metadata: Metadata = {
  title: "Postd — Interactive Digital Greeting Cards",
  description:
    "Interactive 3D greeting cards with handwriting, stickers, soundtracks, and printable keepsakes.",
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
        {children}
      </body>
    </html>
  );
}
