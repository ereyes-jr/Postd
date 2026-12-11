import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getStoredCardForViewer } from "@/lib/cardStore";
import { SharedCardClient } from "./SharedCardClient";

export const dynamic = "force-dynamic";

const loadSharedCard = cache((id: string) => getStoredCardForViewer(id));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const record = await loadSharedCard(id);
  if (!record) {
    return {
      title: "Card Not Found",
      description: "This greeting card link could not be found.",
    };
  }
  const meta = record.meta;

  const recipient = meta.recipient.trim();
  const title = recipient
    ? `✦ Special Delivery for ${recipient}`
    : "✦ Special Delivery — Greeting Card";
  const description = meta.isLocked
    ? "Enter your passcode to unseal your interactive card."
    : "Tap to unseal your interactive greeting card.";

  const ogParams = new URLSearchParams({
    theme: meta.themeId,
    env: meta.envelopeThemeId,
  });
  if (recipient) {
    ogParams.set("to", recipient);
  }
  const ogImage = `/api/og?${ogParams.toString()}`;

  return {
    title,
    description,
    openGraph: {
      siteName: "Postd",
      title,
      description,
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function SharedCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = await loadSharedCard(id);
  if (!record) {
    notFound();
  }

  return <SharedCardClient meta={record.meta} initialPayload={record.payload} />;
}
