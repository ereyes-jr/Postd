import { NextResponse } from "next/server";
import type { CardPayload } from "@/lib/cardState";
import { createStoredCard } from "@/lib/cardStore";

const MAX_BODY_BYTES = 2_600_000;

export async function POST(request: Request) {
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
    };

    if (!body?.payload || typeof body.payload !== "object" || body.payload.v !== 1) {
      return NextResponse.json({ error: "Invalid card payload." }, { status: 400 });
    }

    const passcode = typeof body.passcode === "string" ? body.passcode : undefined;
    const saved = await createStoredCard(body.payload, passcode);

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
