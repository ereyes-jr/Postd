import { NextResponse } from "next/server";

export interface YouTubeSearchResult {
  videoId: string;
  title: string;
  channel: string;
  duration: string;
  thumbnail: string;
}

interface YtTextRun {
  text?: string;
}

interface YtVideoRenderer {
  videoId?: string;
  title?: { runs?: YtTextRun[]; simpleText?: string };
  ownerText?: { runs?: YtTextRun[] };
  longBylineText?: { runs?: YtTextRun[] };
  lengthText?: { simpleText?: string };
  thumbnail?: { thumbnails?: Array<{ url?: string }> };
}

function extractYtInitialData(html: string): unknown | null {
  const markers = ["var ytInitialData = ", 'window["ytInitialData"] = ', "ytInitialData = "];
  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx < 0) continue;
    const jsonStart = html.indexOf("{", startIdx + marker.length);
    if (jsonStart < 0) continue;
    const endScript = html.indexOf(";</script>", jsonStart);
    if (endScript < 0) continue;
    try {
      return JSON.parse(html.slice(jsonStart, endScript));
    } catch {
      // Try next marker if slicing hit an earlier script end
    }
  }
  return null;
}

function collectVideoRenderers(
  node: unknown,
  out: YouTubeSearchResult[],
  seen: Set<string>,
): void {
  if (!node || typeof node !== "object" || out.length >= 10) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectVideoRenderers(item, out, seen);
      if (out.length >= 10) break;
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === "object") {
    const vr = record.videoRenderer as YtVideoRenderer;
    const videoId = typeof vr.videoId === "string" ? vr.videoId : "";
    const title =
      vr.title?.runs?.map((r) => r.text ?? "").join("").trim() ||
      vr.title?.simpleText?.trim() ||
      "";
    const channel =
      vr.ownerText?.runs?.[0]?.text?.trim() ||
      vr.longBylineText?.runs?.[0]?.text?.trim() ||
      "YouTube";
    const duration = vr.lengthText?.simpleText?.trim() || "";
    const thumbList = vr.thumbnail?.thumbnails ?? [];
    const thumbnail =
      thumbList[thumbList.length - 1]?.url ||
      thumbList[0]?.url ||
      (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "");

    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId) && title && !seen.has(videoId)) {
      seen.add(videoId);
      out.push({
        videoId,
        title,
        channel,
        duration,
        thumbnail,
      });
    }
    return;
  }

  for (const value of Object.values(record)) {
    if (value && typeof value === "object") {
      collectVideoRenderers(value, out, seen);
      if (out.length >= 10) break;
    }
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();

  if (query.length < 2 || query.length > 100) {
    return NextResponse.json(
      { error: "Enter at least 2 characters to search YouTube." },
      { status: 400 },
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;

    const res = await fetch(ytUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
    });
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: `YouTube returned HTTP ${res.status}` },
        { status: 502 },
      );
    }

    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) {
      return NextResponse.json({ results: [] });
    }

    const results: YouTubeSearchResult[] = [];
    collectVideoRenderers(data, results, new Set<string>());
    return NextResponse.json({ results: results.slice(0, 8) });
  } catch {
    return NextResponse.json(
      { error: "Could not reach YouTube right now. Try pasting a link below." },
      { status: 502 },
    );
  }
}
