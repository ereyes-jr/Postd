import { NextResponse } from "next/server";
import type { CardPayload } from "@/lib/cardState";
import { getTempDraftIfChanged, isValidCardId, updateTempDraft } from "@/lib/cardStore";
import { checkRateLimit, getClientIp, rateLimitedResponse } from "@/lib/rateLimit";

const MAX_BODY_BYTES = 2_600_000;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidCardId(id)) {
    return NextResponse.json({ error: "Draft not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const sinceParam = url.searchParams.get("since");
  const since = sinceParam && /^\d+$/.test(sinceParam) ? Number(sinceParam) : undefined;

  try {
    const result = await getTempDraftIfChanged(id, since);
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Draft not found." }, { status: 404 });
    }
    if (result.status === "unchanged") {
      return NextResponse.json(
        { id: result.id, updatedAt: result.updatedAt, unchanged: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { id: result.id, payload: result.payload, updatedAt: result.updatedAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("Failed to read draft:", err);
    return NextResponse.json({ error: "Could not load draft." }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const rl = checkRateLimit(`drafts:put:${getClientIp(request)}`, {
    limit: 120,
    windowMs: 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitedResponse(
      rl.retryAfterSec,
      "Too many sync updates. Retrying shortly.",
    );
  }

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

    const saved = await updateTempDraft(id, body.payload);
    if (!saved) {
      return NextResponse.json(
        { error: "Draft session not found or expired." },
        { status: 404 },
      );
    }
    return NextResponse.json(
      {
        id: saved.id,
        updatedAt: saved.updatedAt,
        storage: saved.storage,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("Failed to update draft:", err);
    return NextResponse.json({ error: "Could not update draft." }, { status: 500 });
  }
}
