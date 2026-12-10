"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { HandwritingFontStudio } from "@/components/studio/HandwritingFontModal";

function FontMakerInner() {
  const searchParams = useSearchParams();
  const draftId = searchParams.get("draft");

  return (
    <main
      id="main-content"
      className="min-h-dvh w-full px-3 py-4 sm:px-6 sm:py-8"
      style={{
        background:
          "radial-gradient(circle at 20% 10%, #1F2D4A 0%, #111827 52%, #090D16 100%)",
      }}
    >
      <HandwritingFontStudio mode="page" initialDraftId={draftId} />
    </main>
  );
}

export default function FontMakerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#0F172A] text-sm text-neutral-300">
          Loading Handwriting Font Maker…
        </div>
      }
    >
      <FontMakerInner />
    </Suspense>
  );
}
