"use client";

import { useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import type { GiftCardInsert } from "@/lib/cardState";
import { useEscapeKey } from "@/lib/useEscapeKey";

const GIFT_PRESETS: Array<{ label: string; brand: string; url: string; color: string }> = [
  { label: "Steam", brand: "Steam", url: "https://store.steampowered.com/account/redeemwalletcode", color: "#1D4ED8" },
  { label: "Nintendo", brand: "Nintendo eShop", url: "https://ec.nintendo.com/redeem", color: "#DC2626" },
  { label: "Apple", brand: "Apple Gift Card", url: "https://apps.apple.com/redeem", color: "#334155" },
  { label: "Coffee", brand: "Starbucks", url: "https://www.starbucks.com/card", color: "#15803D" },
  { label: "Spotify", brand: "Spotify", url: "https://www.spotify.com/redeem", color: "#166534" },
];

const GIFT_COLORS = ["#B91C1C", "#1D4ED8", "#15803D", "#7C3AED", "#334155"];

interface GiftCardModalProps {
  open: boolean;
  giftCard?: GiftCardInsert;
  onSave: (giftCard?: GiftCardInsert) => void;
  onClose: () => void;
}

export function GiftCardModal({ open, giftCard, onSave, onClose }: GiftCardModalProps) {
  const [brand, setBrand] = useState(giftCard?.brand ?? "");
  const [amount, setAmount] = useState(giftCard?.amount ?? "$25");
  const [code, setCode] = useState(giftCard?.code ?? "");
  const [note, setNote] = useState(giftCard?.note ?? "");
  const [redeemUrl, setRedeemUrl] = useState(giftCard?.redeemUrl ?? "");
  const [accentHex, setAccentHex] = useState(giftCard?.accentHex ?? "#B91C1C");

  useEscapeKey(open, onClose);

  if (!open) return null;

  const handleSave = () => {
    if (!brand.trim() && !code.trim()) {
      onSave(undefined);
    } else {
      onSave({
        brand: brand.trim() || "Gift Card",
        amount: amount.trim(),
        code: code.trim(),
        note: note.trim() || undefined,
        redeemUrl: redeemUrl.trim() || undefined,
        accentHex,
      });
    }
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Digital Gift Card Insert"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border border-white/25 bg-white/95 p-5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-neutral-900/95"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">
              Gift Card
            </h2>
            <p className="text-[11.5px] text-neutral-500 dark:text-neutral-400">
              Include a digital gift card inside your card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close gift card modal"
            className="rounded-full p-1.5 text-neutral-500 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Security Notice */}
        <div className="mb-3 flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-snug text-neutral-700 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-neutral-200">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          <span>
            <strong>End-to-End Encrypted:</strong> Sharing a card with a gift card requires a passcode (6+ characters), and your code is encrypted in your browser before leaving your device.
          </span>
        </div>

        {/* Presets */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {GIFT_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setBrand(preset.brand);
                setRedeemUrl(preset.url);
                setAccentHex(preset.color);
              }}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                brand === preset.brand
                  ? "border-amber-600 bg-amber-500/15 text-amber-900 dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200"
                  : "border-black/10 bg-black/[0.04] text-neutral-700 hover:border-black/20 hover:bg-black/[0.08] dark:border-white/15 dark:bg-white/10 dark:text-neutral-200 dark:hover:bg-white/16"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label className="col-span-2 block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Store / Brand
              </span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Store or brand"
                aria-label="Gift card brand"
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                Value
              </span>
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="$25"
                aria-label="Gift card amount"
                className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Redeem Code
            </span>
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label="Gift card redeem code"
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 font-mono text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Note (optional)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note"
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-sm dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
              Redeem Link (optional)
            </span>
            <input
              type="url"
              value={redeemUrl}
              onChange={(e) => setRedeemUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[16px] text-neutral-900 focus:border-amber-500 focus:outline-none sm:text-xs dark:border-white/15 dark:bg-neutral-800 dark:text-white"
            />
          </label>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-1.5">
              {GIFT_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setAccentHex(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-6 w-6 rounded-full transition-transform hover:scale-110 hover:opacity-95 ${
                    accentHex === hex
                      ? "scale-110 ring-2 ring-amber-500 ring-offset-2 ring-offset-white dark:ring-offset-neutral-900"
                      : ""
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              {giftCard && (
                <button
                  type="button"
                  onClick={() => {
                    onSave(undefined);
                    onClose();
                  }}
                  className="rounded-full px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-500/10"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                className="rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900"
              >
                Save Insert
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
