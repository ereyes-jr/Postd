import { NextResponse } from "next/server";

const buckets = new Map<string, number[]>();
const MAX_TRACKED_KEYS = 2000;

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number },
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - options.windowMs;

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, timestamps] of buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        buckets.delete(k);
      } else {
        buckets.set(k, active);
      }
    }
  }

  const existing = buckets.get(key) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= options.limit) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((recent[0] + options.windowMs - now) / 1000),
    );
    buckets.set(key, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  buckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

export function rateLimitedResponse(
  retryAfterSec: number,
  message = "Too many requests. Please try again shortly.",
): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "Cache-Control": "no-store",
      },
    },
  );
}
