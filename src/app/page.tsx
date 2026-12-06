import { Suspense } from "react";
import { HomeHub } from "@/components/home/HomeHub";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[#0F172A] text-sm text-neutral-300">
          Loading Postd…
        </div>
      }
    >
      <HomeHub />
    </Suspense>
  );
}
