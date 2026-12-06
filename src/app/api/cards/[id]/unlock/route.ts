import { NextResponse } from "next/server";
import { isValidCardId, unlockStoredCard } from "@/lib/cardStore";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isValidCardId(id)) {
    return NextResponse.json({ error: "Card not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as { passcode?: string };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";
    const payload = await unlockStoredCard(id, passcode);
    if (!payload) {
      return NextResponse.json({ error: "Incorrect passcode" }, { status: 401 });
    }

    return NextResponse.json({ payload });
  } catch {
    return NextResponse.json({ error: "Could not unlock card." }, { status: 400 });
  }
}
