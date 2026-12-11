import os from "node:os";
import { NextResponse } from "next/server";
import type { CardPayload } from "@/lib/cardState";
import { createOrRefreshTempDraft } from "@/lib/cardStore";
import { checkRateLimit, getClientIp, rateLimitedResponse } from "@/lib/rateLimit";

const MAX_BODY_BYTES = 2_600_000;

const VIRTUAL_ADAPTER_PATTERN =
  /vEthernet|WSL|Loopback|VirtualBox|VMware|Tailscale|Docker|Hyper-V/i;

function detectLanIpv4(): string | null {
  const ifaces = os.networkInterfaces();
  const candidates: Array<{ name: string; address: string }> = [];

  for (const [name, list] of Object.entries(ifaces)) {
    if (!list) continue;
    for (const entry of list) {
      if (
        entry.family === "IPv4" &&
        !entry.internal &&
        !entry.address.startsWith("169.254.")
      ) {
        candidates.push({ name, address: entry.address });
      }
    }
  }

  const physical = candidates.filter((c) => !VIRTUAL_ADAPTER_PATTERN.test(c.name));
  const primaryLan = physical.find((c) => /wi-?fi|ethernet/i.test(c.name));
  return primaryLan?.address ?? physical[0]?.address ?? candidates[0]?.address ?? null;
}

export async function POST(request: Request) {
  const rl = checkRateLimit(`drafts:post:${getClientIp(request)}`, {
    limit: 30,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return rateLimitedResponse(
      rl.retryAfterSec,
      "Too many pairing sessions started. Please wait a moment.",
    );
  }

  try {
    const rawText = await request.text();
    if (!rawText || rawText.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Draft payload is missing or too large." },
        { status: 400 },
      );
    }

    const body = JSON.parse(rawText) as {
      payload?: CardPayload;
      draftId?: string;
    };

    if (!body?.payload || typeof body.payload !== "object" || body.payload.v !== 1) {
      return NextResponse.json({ error: "Invalid draft payload." }, { status: 400 });
    }

    const saved = await createOrRefreshTempDraft(body.payload, body.draftId);
    return NextResponse.json(
      {
        id: saved.id,
        updatedAt: saved.updatedAt,
        storage: saved.storage,
        lanIp: process.env.NODE_ENV === "development" ? detectLanIpv4() : null,
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("Failed to save draft:", err);
    return NextResponse.json({ error: "Could not save draft." }, { status: 500 });
  }
}
