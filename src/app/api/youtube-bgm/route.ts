import { NextResponse } from "next/server";

export interface SmartBgmAnalysisResult {
  videoId: string;
  title: string;
  durationSec: number;
  startSec: number;
  endSec: number;
  loopStartSec: number;
  isBgmCandidate: boolean;
  reason: string;
}

function extractBalancedJson(html: string, markers: string[]): unknown | null {
  for (const marker of markers) {
    const startIdx = html.indexOf(marker);
    if (startIdx < 0) continue;
    const jsonStart = html.indexOf("{", startIdx + marker.length);
    if (jsonStart < 0) continue;

    let depth = 0;
    let inString = false;
    let escape = false;

    for (let i = jsonStart; i < html.length; i++) {
      const ch = html[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (inString) {
        if (ch === "\\") escape = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(html.slice(jsonStart, i + 1));
          } catch {
            break;
          }
        }
      }
    }
  }
  return null;
}

interface HeatMarker {
  startSec: number;
  durSec: number;
  intensity: number;
}

interface ChapterPoint {
  startSec: number;
  title: string;
}

function collectSignals(
  node: unknown,
  chapters: ChapterPoint[],
  heatMarkers: HeatMarker[],
): void {
  if (!node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectSignals(item, chapters, heatMarkers);
    }
    return;
  }

  const rec = node as Record<string, unknown>;

  if (rec.chapterRenderer && typeof rec.chapterRenderer === "object") {
    const cr = rec.chapterRenderer as {
      timeRangeStartMillis?: number | string;
      title?: { simpleText?: string; runs?: Array<{ text?: string }> };
    };
    const ms = Number(cr.timeRangeStartMillis);
    const title =
      cr.title?.simpleText?.trim() ||
      cr.title?.runs?.map((r) => r.text ?? "").join("").trim() ||
      "";
    if (Number.isFinite(ms) && ms >= 0) {
      chapters.push({ startSec: Math.round(ms / 1000), title });
    }
  }

  if (rec.heatMarkerRenderer && typeof rec.heatMarkerRenderer === "object") {
    const hm = rec.heatMarkerRenderer as {
      timeRangeStartMillis?: number | string;
      markerDurationMillis?: number | string;
      intensityScoreNormalized?: number;
    };
    const startMs = Number(hm.timeRangeStartMillis);
    const durMs = Number(hm.markerDurationMillis);
    const intensity = Number(hm.intensityScoreNormalized);
    if (
      Number.isFinite(startMs) &&
      Number.isFinite(durMs) &&
      Number.isFinite(intensity)
    ) {
      heatMarkers.push({
        startSec: startMs / 1000,
        durSec: Math.max(0.5, durMs / 1000),
        intensity,
      });
    }
  }

  for (const val of Object.values(rec)) {
    if (val && typeof val === "object") {
      collectSignals(val, chapters, heatMarkers);
    }
  }
}

function parseDescriptionTimestamps(description: string, durationSec: number): ChapterPoint[] {
  const out: ChapterPoint[] = [];
  const lines = description.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/(?:^|\s)(\d{1,2}:)?(\d{1,2}):(\d{2})(?:\s+[-–—:]?\s*(.+))?/);
    if (!m) continue;
    const hrs = m[1] ? Number.parseInt(m[1].replace(":", ""), 10) : 0;
    const mins = Number.parseInt(m[2], 10);
    const secs = Number.parseInt(m[3], 10);
    if (!Number.isFinite(hrs) || !Number.isFinite(mins) || !Number.isFinite(secs)) {
      continue;
    }
    const total = hrs * 3600 + mins * 60 + secs;
    if (total >= 0 && (durationSec <= 0 || total < durationSec)) {
      out.push({ startSec: total, title: (m[4] ?? "").trim() });
    }
  }
  return out.sort((a, b) => a.startSec - b.startSec);
}

function detectBgmCandidate(
  title: string,
  author: string,
  keywords: string[],
  description: string,
): boolean {
  const combined = `${title} ${author} ${keywords.join(" ")} ${description.slice(0, 600)}`.toLowerCase();
  return /\b(ost|bgm|soundtrack|score|theme|ambient|lofi|lo-fi|instrumental|piano|waltz|lullaby|town|village|menu|title|overworld|battle|main theme|game|studio ghibli|nintendo|undertale|deltarune|zelda|minecraft|stardew|celeste|pokemon|pokémon|hollow knight|persona|final fantasy|sonic|kirby|metroid|xenoblade|octopath|nier|chrono|animal crossing|mario)\b/i.test(
    combined,
  );
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const videoId = (searchParams.get("v") ?? "").trim();

  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return NextResponse.json({ error: "Invalid YouTube video ID." }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

    const res = await fetch(watchUrl, {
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
    const playerResp = extractBalancedJson(html, [
      "var ytInitialPlayerResponse = ",
      "ytInitialPlayerResponse = ",
    ]) as {
      videoDetails?: {
        title?: string;
        author?: string;
        lengthSeconds?: string;
        keywords?: string[];
        shortDescription?: string;
      };
    } | null;

    const initialData = extractBalancedJson(html, [
      "var ytInitialData = ",
      'window["ytInitialData"] = ',
      "ytInitialData = ",
    ]);

    const details = playerResp?.videoDetails;
    const title = details?.title?.trim() || "Track";
    const author = details?.author?.trim() || "";
    const durationSec = Math.max(
      0,
      Number.parseInt(details?.lengthSeconds ?? "0", 10) || 0,
    );
    const keywords = Array.isArray(details?.keywords) ? details.keywords : [];
    const description = details?.shortDescription ?? "";

    const chapters: ChapterPoint[] = [];
    const heatMarkers: HeatMarker[] = [];
    if (initialData) {
      collectSignals(initialData, chapters, heatMarkers);
    }

    const descChapters = parseDescriptionTimestamps(description, durationSec);
    const allChapters = chapters.length > 0 ? chapters : descChapters;

    let startSec = 0;
    let loopStartSec = 0;
    let endSec =
      durationSec > 10
        ? Math.max(4, durationSec - Math.min(4, Math.max(2, Math.round(durationSec * 0.018))))
        : 0;
    const signalsUsed: string[] = [];

    // 1) Real chapter or timestamp cue analysis (detect loop / body entry & outro)
    if (allChapters.length >= 2 && durationSec > 15) {
      const earlyBody = allChapters.find(
        (c) =>
          c.startSec >= 2 &&
          c.startSec <= Math.min(32, durationSec * 0.28) &&
          !/intro|silence/i.test(c.title),
      );
      if (earlyBody) {
        loopStartSec = earlyBody.startSec;
        signalsUsed.push("chapter loop point");
      }

      const outro = [...allChapters]
        .reverse()
        .find(
          (c) =>
            c.startSec >= durationSec * 0.78 &&
            /(outro|end|ending|fade|credits|silence)/i.test(c.title),
        );
      if (outro && outro.startSec > loopStartSec + 8) {
        endSec = outro.startSec;
        signalsUsed.push("outro trim");
      }
    }

    // 2) Real YouTube engagement heat-curve analysis (spot quiet lead-in & tail fade)
    if (heatMarkers.length >= 12 && durationSec > 15) {
      const sorted = [...heatMarkers].sort((a, b) => a.startSec - b.startSec);
      if (loopStartSec === 0) {
        const earlyDrop = sorted.find(
          (m) =>
            m.startSec >= 1.5 &&
            m.startSec <= Math.min(20, durationSec * 0.2) &&
            m.intensity >= 0.35,
        );
        if (earlyDrop && earlyDrop.startSec > 2) {
          loopStartSec = Math.round(earlyDrop.startSec);
          signalsUsed.push("intensity curve");
        }
      }

      if (signalsUsed.indexOf("outro trim") === -1) {
        const tailRegion = sorted.filter((m) => m.startSec >= durationSec * 0.88);
        const lastActive = [...tailRegion]
          .reverse()
          .find((m) => m.intensity >= 0.16);
        if (lastActive) {
          const candidateEnd = Math.round(lastActive.startSec + lastActive.durSec);
          if (candidateEnd > loopStartSec + 10 && candidateEnd < durationSec) {
            endSec = candidateEnd;
            signalsUsed.push("tail fade detection");
          }
        }
      }
    }

    // 3) Clean proportional intro skip & outro tail trim when explicit markers aren't present
    const isBgmCandidate = detectBgmCandidate(title, author, keywords, description);
    if (loopStartSec === 0 && durationSec > 20) {
      // Many soundtracks have a brief 2-4s pickup/intro before the main motif repeats
      loopStartSec = Math.min(5, Math.max(2, Math.round(durationSec * 0.02)));
    }
    if (startSec >= endSec && durationSec > 8) {
      startSec = 0;
      endSec = Math.max(4, durationSec - 2);
    }

    const reason =
      signalsUsed.length > 0
        ? `Detected ${signalsUsed.join(" + ")}`
        : durationSec > 0
          ? `Tail-trimmed (${Math.max(1, durationSec - endSec)}s) & seamless ${loopStartSec}s loop return`
          : "Smart BGM seamless loop enabled";

    const result: SmartBgmAnalysisResult = {
      videoId,
      title,
      durationSec,
      startSec,
      endSec,
      loopStartSec,
      isBgmCandidate,
      reason,
    };

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: "Could not analyze track timing right now." },
      { status: 502 },
    );
  }
}
