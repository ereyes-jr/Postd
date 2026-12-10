import Link from "next/link";
import { LayoutGrid, MailX, PenTool } from "lucide-react";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex min-h-dvh w-full items-center justify-center px-4 py-10"
      style={{
        background:
          "radial-gradient(circle at 20% 10%, #1F2D4A 0%, #111827 52%, #090D16 100%)",
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-white/15 bg-neutral-900/80 p-7 text-center text-white shadow-2xl backdrop-blur-2xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/30 bg-rose-700/85 text-amber-100 shadow-lg">
          <MailX className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300/85">
          Postd · Return to Sender
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
          This card couldn’t be found
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-neutral-300">
          The link may have been mistyped, removed, or never saved on this server.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 shadow-sm transition hover:bg-neutral-100"
          >
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Postd</span>
          </Link>
          <Link
            href="/compose"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15"
          >
            <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Start a New Card</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
