import { Suspense } from "react";
import { CardViewer } from "@/components/card/CardViewer";

export default function CardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#0F172A] text-sm text-neutral-300">
          Loading greeting card…
        </div>
      }
    >
      <CardViewer />
    </Suspense>
  );
}
