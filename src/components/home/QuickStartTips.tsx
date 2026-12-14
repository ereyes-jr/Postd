"use client";

import { useState, type ElementType } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gift,
  HardDriveDownload,
  Lightbulb,
  Music,
  PenTool,
  Send,
  Sparkles,
  Sticker,
  Type,
  X,
} from "lucide-react";
import { setGuidedTipsEnabled, useGuidedTipsEnabled } from "@/lib/guidedTips";

interface QuickTipItem {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  highlights: string[];
  gradient: string;
  accentBg: string;
  icon: ElementType;
  ctaHref?: string;
  ctaLabel?: string;
}

const TIPS: QuickTipItem[] = [
  {
    id: "draw-ipad",
    title: "Draw, Pair iPhone / iPad, or Type",
    subtitle: "Finger, Apple Pencil, or typed notes",
    body: "Sketch across both inside pages or open Pair iPhone / iPad in ••• to write live with your finger or Apple Pencil. No stylus? Tap Text at the bottom to type a personal letter on the left page instead.",
    highlights: [
      "Pinch to zoom (100%–400%), 2-finger tap to Undo, 3-finger tap to Redo",
      "Use Text mode to write inside both Left & Right pages with 9pt–20pt font sizing",
      "Use the left ink wheel for colors, nib styles, and Object or Pixel erasing",
    ],
    gradient: "linear-gradient(135deg, #1E3A8A 0%, #312E81 55%, #0F172A 100%)",
    accentBg: "bg-sky-400/20 text-sky-200",
    icon: PenTool,
  },
  {
    id: "handwriting-font",
    title: "Make Your Own Handwriting Font",
    subtitle: "Write letters on your phone, keep a real .ttf forever",
    body: "Turn your actual handwriting into a real TrueType (.ttf) font without an iPad or stylus—scan the QR code from your phone to draw each letter comfortably, type inside Postd, or export to use anywhere.",
    highlights: [
      "Tap Make My Font in Text mode (or My Font at Home) and scan with your phone",
      "Embeds seamlessly into your card so recipients see your real handwriting",
      "Download the .ttf file anytime to install on Mac, Windows, iPad, or Canva",
    ],
    gradient: "linear-gradient(135deg, #7C2D12 0%, #C2410C 55%, #431407 100%)",
    accentBg: "bg-amber-300/20 text-amber-100",
    icon: Type,
    ctaHref: "/font-maker",
    ctaLabel: "Open Font Maker",
  },
  {
    id: "stickers-covers",
    title: "Stickers & Custom Covers",
    subtitle: "Decorate both the outside cover and inside pages",
    body: "Drag any sticker directly off the bottom tray onto the front cover or inside left and right pages—then pinch, resize, or rotate it anywhere.",
    highlights: [
      "Browse Pokémon, Animal Crossing, Peanuts, Sanrio, or upload your own sticker",
      "Upload custom front cover artwork or switch card themes anytime",
      "Pick matching envelopes and stationery liner styles in Envelope view",
    ],
    gradient: "linear-gradient(135deg, #9D174D 0%, #BE185D 50%, #4C0519 100%)",
    accentBg: "bg-pink-300/20 text-pink-100",
    icon: Sticker,
  },
  {
    id: "soundtracks-bgm",
    title: "Step 4 · Soundtracks & Smart BGM",
    subtitle: "Theme-matched songs & seamless loops (or skip)",
    body: "In Step 4 (Extras), pick from curated suggestions matched to your card theme, search YouTube directly, upload a clip—or tap Skip if you want a silent card.",
    highlights: [
      "Set exact Start and End timestamps for the favorite part of a track",
      "Smart BGM plays intros once and loops cleanly without awkward silence",
      "Sound Check levels quiet piano tracks alongside louder songs automatically",
    ],
    gradient: "linear-gradient(135deg, #B91C1C 0%, #E11D48 52%, #7F1D1D 100%)",
    accentBg: "bg-rose-200/20 text-rose-100",
    icon: Music,
  },
  {
    id: "gift-card",
    title: "Step 4 · Tuck In a Gift Card",
    subtitle: "Optional interactive pull-out gift pocket inside",
    body: "In Step 4 (Extras), slip in a coffee, gaming, or store code—plus an optional redemption link your recipient can copy with one tap.",
    highlights: [
      "Slides out smoothly when the card is opened in 3D view",
      "Great for pairing handwritten wishes with digital treats",
      "Stays private to your card and never requires a login",
    ],
    gradient: "linear-gradient(135deg, #065F46 0%, #047857 52%, #022C22 100%)",
    accentBg: "bg-emerald-300/20 text-emerald-100",
    icon: Gift,
  },
  {
    id: "backup-cards",
    title: "Back Up Your Cards",
    subtitle: "Local-first with Master Backup files",
    body: "Because there are no accounts or cloud profiles, your cards live right in this browser. Download a Master Backup (.json) file now and then to keep them safe.",
    highlights: [
      "Export All Cards puts every saved card into a single portable .json file",
      "Import that file on another laptop or browser to pick right back up",
      "Helpful protection if you ever clear browser history or switch devices",
    ],
    gradient: "linear-gradient(135deg, #B45309 0%, #D97706 55%, #451A03 100%)",
    accentBg: "bg-amber-200/25 text-amber-100",
    icon: HardDriveDownload,
  },
  {
    id: "send-share",
    title: "Follow the 4 Steps, Then Send",
    subtitle: "1 Envelope → 2 Cover → 3 Inside → 4 Extras",
    body: "Follow the Next buttons at the bottom of Compose from Envelope to Preview & Send (or jump straight to any step at the top).",
    highlights: [
      "Tap Send / Share to copy a short link (with an optional secret passcode to unseal)",
      "Save an interactive .html keepsake with your chosen music baked right in",
      "Download a print-ready duplex PDF for physical folded cardstock",
    ],
    gradient: "linear-gradient(135deg, #0F766E 0%, #0284C7 55%, #1E293B 100%)",
    accentBg: "bg-cyan-200/20 text-cyan-100",
    icon: Send,
  },
];

export function QuickStartTips({ onClose }: { onClose?: () => void } = {}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const guidedTipsEnabled = useGuidedTipsEnabled();
  const current = TIPS[activeIndex];
  const HeroIcon = current.icon;

  return (
    <section
      aria-label="Quick Start Guide"
      data-quick-start-tips="true"
      className="rounded-[28px] border border-white/25 bg-white/80 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.22)] backdrop-blur-2xl sm:p-6 dark:border-white/15 dark:bg-neutral-900/75"
    >
      {/* iOS Tips-style Section Header */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
            <Lightbulb className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900 dark:text-white">
                Quick Start Guide
              </h2>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:bg-amber-400/20 dark:text-amber-300">
                Tips
              </span>
            </div>
            <p className="text-[12px] text-neutral-500 dark:text-neutral-400">
              Everything you can do in Postd
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <span className="text-xs font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
            {activeIndex + 1} of {TIPS.length}
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Tips"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/8 text-neutral-700 transition hover:bg-black/16 dark:bg-white/15 dark:text-white dark:hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Featured Tip Artwork Card */}
      <div
        className="overflow-hidden rounded-[22px] border border-white/15 text-white shadow-lg transition-all"
        style={{ background: current.gradient }}
      >
        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-[180px_1fr] sm:items-center sm:p-6">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/10 px-4 py-6 backdrop-blur-md">
            <div
              className={`mb-2.5 flex h-14 w-14 items-center justify-center rounded-2xl shadow-inner ${current.accentBg}`}
            >
              <HeroIcon className="h-7 w-7" />
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90">
              <Sparkles className="h-2.5 w-2.5" />
              Tip {activeIndex + 1}
            </span>
          </div>

          <div className="space-y-2.5">
            <div>
              <h3 className="text-[19px] font-semibold tracking-tight text-white">
                {current.title}
              </h3>
              <p className="text-[12.5px] font-medium text-white/75">
                {current.subtitle}
              </p>
            </div>
            <p className="text-[13px] leading-relaxed text-white/90">
              {current.body}
            </p>
            <ul className="space-y-1 pt-0.5 text-[12px] text-white/85">
              {current.highlights.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/80" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            {current.ctaHref && current.ctaLabel && (
              <div className="pt-1.5">
                <Link
                  href={current.ctaHref}
                  onClick={() => onClose?.()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-semibold text-neutral-900 shadow-sm transition hover:bg-white/90"
                >
                  <span>{current.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Step Controls + Dots */}
        <div className="flex items-center justify-between border-t border-white/15 bg-black/20 px-4 py-2.5">
          <button
            type="button"
            onClick={() =>
              setActiveIndex((idx) => (idx - 1 + TIPS.length) % TIPS.length)
            }
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>Previous</span>
          </button>

          <div className="flex items-center gap-1.5">
            {TIPS.map((tip, idx) => (
              <button
                key={tip.id}
                type="button"
                aria-label={`View tip ${idx + 1}: ${tip.title}`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === activeIndex
                    ? "w-5 bg-white"
                    : "w-2 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveIndex((idx) => (idx + 1) % TIPS.length)}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold text-white/85 transition hover:bg-white/15 hover:text-white"
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Tip Collection Tiles */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {TIPS.map((tip, idx) => {
          const Icon = tip.icon;
          const active = idx === activeIndex;
          return (
            <button
              key={tip.id}
              type="button"
              data-tip-tile={tip.id}
              onClick={() => setActiveIndex(idx)}
              className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                active
                  ? "border-neutral-900/35 bg-neutral-900/[0.06] shadow-xs dark:border-white/35 dark:bg-white/12"
                  : "border-black/8 bg-white/70 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
              }`}
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                style={{ background: tip.gradient }}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-semibold text-neutral-900 dark:text-neutral-100">
                  {tip.title}
                </p>
                <p className="line-clamp-2 text-[10.5px] leading-snug text-neutral-500 dark:text-neutral-400">
                  {tip.subtitle}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Compose Guided Step Tips Toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/8 bg-black/[0.03] px-4 py-3 dark:border-white/10 dark:bg-white/[0.04]">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-neutral-900 dark:text-white">
            Compose Step-by-Step Tips
          </p>
          <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
            Show helpful step tips while making a card in Compose (also toggleable anytime in •••).
          </p>
        </div>
        <button
          type="button"
          data-home-toggle-guided-tips="true"
          aria-pressed={guidedTipsEnabled}
          onClick={() => setGuidedTipsEnabled(!guidedTipsEnabled)}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
            guidedTipsEnabled
              ? "bg-emerald-600 text-white hover:bg-emerald-700"
              : "bg-black/8 text-neutral-700 hover:bg-black/14 dark:bg-white/12 dark:text-neutral-200 dark:hover:bg-white/20"
          }`}
        >
          {guidedTipsEnabled ? "Tips On" : "Tips Off"}
        </button>
      </div>
    </section>
  );
}
