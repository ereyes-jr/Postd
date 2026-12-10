import { NextResponse } from "next/server";
import { isValidCardId, unlockStoredCard } from "@/lib/cardStore";

function formatRetryDuration(sec: number): string {
  if (sec >= 3600) {
    const hours = Math.ceil(sec / 3600);
    return `${hours} hour${hours === 1 ? "" : "s"}`;
  }
  if (sec >= 60) {
    const mins = Math.ceil(sec / 60);
    return `${mins} minute${mins === 1 ? "" : "s"}`;
  }
  return `${sec} second${sec === 1 ? "" : "s"}`;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidCardId(id)) {
    return NextResponse.json({ error: "Card not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      passcode?: string;
      authProof?: string;
    };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";
    const authProof = typeof body.authProof === "string" ? body.authProof : "";

    const result = await unlockStoredCard(id, { passcode, authProof });
    if (result.status === "not_found") {
      return NextResponse.json({ error: "Card not found." }, { status: 404 });
    }
    if (result.status === "locked") {
      return NextResponse.json(
        {
          error: `Too many incorrect attempts. Try again in ${formatRetryDuration(result.retryAfterSec)}.`,
          retryAfterSec: result.retryAfterSec,
        },
        {
          status: 429,
          headers: { "Retry-After": String(result.retryAfterSec) },
        },
      );
    }
    if (result.status === "invalid") {
      const hint =
        result.attemptsRemaining <= 2
          ? ` (${result.attemptsRemaining} attempt${result.attemptsRemaining === 1 ? "" : "s"} left before cooldown)`
          : "";
      return NextResponse.json(
        { error: `Incorrect passcode${hint}` },
        { status: 401 },
      );
    }

    return NextResponse.json({ payload: result.payload });
  } catch {
    return NextResponse.json({ error: "Could not unlock card." }, { status: 400 });
  }
}
