import { NextResponse } from "next/server";
import type { CardPayload } from "@/lib/cardState";
import { createStoredCard } from "@/lib/cardStore";
import { checkRateLimit, getClientIp, rateLimitedResponse } from "@/lib/rateLimit";

const MAX_BODY_BYTES = 2_600_000;
const HEX_SALT_RE = /^[a-f0-9]{16,64}$/i;

export async function POST(request: Request) {
  const rl = checkRateLimit(`cards:post:${getClientIp(request)}`, {
    limit: 20,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitedResponse(
      rl.retryAfterSec,
      "Too many cards published recently. Please wait a few minutes.",
    );
  }

  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Card payload is missing or too large." },
        { status: 400 },
      );
    }

    const body = JSON.parse(rawText) as {
      payload?: CardPayload;
      passcode?: string;
      authProof?: string;
      clientAuthSalt?: string;
    };

    if (!body?.payload || typeof body.payload !== "object" || body.payload.v !== 1) {
      return NextResponse.json({ error: "Invalid card payload." }, { status: 400 });
    }

    // Hard zero-knowledge rule: plaintext gift cards may never be stored on the server
    const gc = body.payload.giftCard;
    if (gc && ((typeof gc.brand === "string" && gc.brand.trim()) || (typeof gc.code === "string" && gc.code.trim()))) {
      return NextResponse.json(
        { error: "Gift cards must be end-to-end encrypted with a passcode before saving." },
        { status: 400 },
      );
    }

    const passcode = typeof body.passcode === "string" ? body.passcode.trim() : "";
    const authProof = typeof body.authProof === "string" ? body.authProof.trim() : "";
    const clientAuthSalt =
      typeof body.clientAuthSalt === "string" ? body.clientAuthSalt.trim() : "";

    if (authProof && !HEX_SALT_RE.test(clientAuthSalt)) {
      return NextResponse.json({ error: "Invalid client auth salt." }, { status: 400 });
    }

    if (body.payload.encryptedGiftCard) {
      const eg = body.payload.encryptedGiftCard;
      if (
        eg.v !== 1 ||
        eg.alg !== "AES-GCM" ||
        eg.kdf !== "PBKDF2-SHA256" ||
        !eg.ct ||
        !eg.iv ||
        !eg.salt
      ) {
        return NextResponse.json(
          { error: "Invalid encrypted gift card envelope." },
          { status: 400 },
        );
      }
      if (!authProof && !passcode) {
        return NextResponse.json(
          { error: "A passcode is required when a gift card is included." },
          { status: 400 },
        );
      }
    }

    const saved = await createStoredCard(body.payload, {
      ...(passcode ? { passcode } : {}),
      ...(authProof ? { authProof, clientAuthSalt } : {}),
    });

    return NextResponse.json(
      {
        id: saved.id,
        path: `/c/${saved.id}`,
        isLocked: saved.isLocked,
        storage: saved.storage,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("Failed to save card:", err);
    return NextResponse.json({ error: "Could not save card." }, { status: 500 });
  }
}
