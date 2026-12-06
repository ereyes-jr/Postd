import { NextResponse } from "next/server";
import type { CardPayload } from "@/lib/cardState";
import { getTempDraft, isValidCardId, saveTempDraft } from "@/lib/cardStore";

const MAX_BODY_BYTES = 2_600_000;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidCardId(id)) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }

  try {
    const draft = await getTempDraft(id);
    if (!draft) {
      return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    }
    return NextResponse.json(draft);
  } catch (err) {
    console.error("Failed to read draft:", err);
    return NextResponse.json({ error: "Could not load draft." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidCardId(id)) {
    return NextResponse.json({ error: "Invalid draft ID." }, { status: 400 });
  }

  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Draft payload is missing or too large." },
        { status: 400 },
      );
    }

    const body = JSON.parse(rawText) as { payload?: CardPayload };
    if (!body?.payload || typeof body.payload !== "object" || body.payload.v !== 1) {
      return NextResponse.json({ error: "Invalid draft payload." }, { status: 400 });
    }

    const saved = await saveTempDraft(body.payload, id);
    return NextResponse.json({
      id: saved.id,
      updatedAt: saved.updatedAt,
      storage: saved.storage,
    });
  } catch (err) {
    console.error("Failed to update draft:", err);
    return NextResponse.json({ error: "Could not update draft." }, { status: 500 });
  }
}
