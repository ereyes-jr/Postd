"use client";

import { useState, type FormEvent } from "react";
import { Loader2, Lock, ShieldCheck } from "lucide-react";
import type { CardPayload } from "@/lib/cardState";
import type { StoredCardMeta } from "@/lib/cardStore";
import { resolveEnvelopeSpec } from "@/lib/envelopes";
import { decryptGiftCardWithPasscode, deriveUnlockAuthProof } from "@/lib/giftCardCrypto";
import { getThemeById } from "@/lib/themes";
import { CardViewer } from "@/components/card/CardViewer";

interface SharedCardClientProps {
  meta: StoredCardMeta;
  initialPayload: CardPayload | null;
}

export function SharedCardClient({ meta, initialPayload }: SharedCardClientProps) {
  const [unlockedPayload, setUnlockedPayload] = useState<CardPayload | null>(initialPayload);
  const [passcode, setPasscode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (unlockedPayload) {
    return <CardViewer initialPayload={unlockedPayload} recipientMode />;
  }

  const theme = getThemeById(meta.themeId);
  const env = resolveEnvelopeSpec(theme, meta.envelopeThemeId);

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError("Enter the passcode to open this card.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const trimmedPass = passcode.trim();
      let requestBody: { passcode?: string; authProof?: string };
      if (meta.clientAuthSalt) {
        const authProof = await deriveUnlockAuthProof(trimmedPass, meta.clientAuthSalt);
        requestBody = { authProof };
      } else {
        requestBody = { passcode: trimmedPass };
      }

      const res = await fetch(`/api/cards/${encodeURIComponent(meta.id)}/unlock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const data = (await res.json()) as { payload?: CardPayload; error?: string };
      if (!res.ok || !data.payload) {
        setError(data.error || "Incorrect passcode");
        return;
      }

      let resolvedPayload: CardPayload = data.payload;
      if (resolvedPayload.encryptedGiftCard) {
        try {
          const decryptedGift = await decryptGiftCardWithPasscode(
            resolvedPayload.encryptedGiftCard,
            trimmedPass
          );
          const cleaned = { ...resolvedPayload };
          delete cleaned.encryptedGiftCard;
          cleaned.giftCard = decryptedGift;
          resolvedPayload = cleaned;
        } catch {
          setError("Could not decrypt gift card payload.");
          return;
        }
      }

      setUnlockedPayload(resolvedPayload);
    } catch {
      setError("Could not unlock card right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      data-passcode-gate="true"
      className="relative flex min-h-dvh w-full flex-col items-center justify-center px-4 py-8"
      style={{ background: theme.palette.backdropGradient }}
    >
      <div
        className="relative flex w-full max-w-[440px] flex-col items-center overflow-hidden rounded-[24px] p-7 text-center shadow-[0_28px_70px_rgba(0,0,0,0.52)] ring-1 ring-white/25"
        style={{ backgroundColor: env.colorHex, color: env.textColorHex }}
      >
        {/* Envelope top seam tint */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-85"
          style={{
            backgroundColor: env.flapColorHex,
            clipPath: "polygon(0 0, 100% 0, 50% 100%)",
          }}
        />

        <div
          className="relative z-10 mt-10 mb-4 flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#E2C378] text-base font-bold text-[#FEF3C7] shadow-lg"
          style={{
            background:
              env.sealHex === "#DC2626"
                ? "radial-gradient(circle at 32% 28%, #EF4444 0%, #B91C1C 45%, #7F1D1D 100%)"
                : `radial-gradient(circle at 32% 28%, ${env.sealHex} 0%, ${env.flapColorHex} 100%)`,
          }}
        >
          <Lock className="h-5 w-5" />
        </div>

        <span className="relative z-10 text-[10px] tracking-[0.26em] uppercase opacity-75">
          ✦ Special Delivery ✦
        </span>
        <h1 className="font-card-serif relative z-10 mt-1 text-2xl">
          {meta.recipient.trim() ? `For ${meta.recipient.trim()}` : "For Someone Special"}
        </h1>
        <p className="relative z-10 mt-1 text-xs opacity-80">
          Enter the passcode to unseal your card.
        </p>

        <form onSubmit={handleUnlock} className="relative z-10 mt-5 w-full space-y-2.5">
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            data-unlock-input="true"
            placeholder="Passcode"
            aria-label="Card passcode"
            className="w-full rounded-full border border-white/30 bg-black/25 px-4 py-2.5 text-center text-sm text-white placeholder:text-white/55 focus:border-[#E2C378] focus:outline-none"
          />
          {error && (
            <p
              data-unlock-error="true"
              className="rounded-full bg-black/35 px-3 py-1 text-xs font-medium text-amber-200"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            data-unlock-submit="true"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-neutral-900 shadow-lg transition hover:bg-neutral-100 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Unlock Card</span>
          </button>

          {meta.clientAuthSalt && (
            <p className="inline-flex items-center justify-center gap-1 pt-1 text-[10.5px] opacity-75">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Zero-knowledge passcode · Decrypted locally</span>
            </p>
          )}
        </form>
      </div>
    </main>
  );
}
