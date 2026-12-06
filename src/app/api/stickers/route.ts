import { NextResponse } from "next/server";

export interface RemoteStickerResult {
  id: string;
  label: string;
  imageUrl: string;
  source: "nookipedia" | "sanrio" | "peanuts";
}

interface MediaWikiPage {
  pageid?: number;
  title?: string;
  imageinfo?: Array<{ url?: string }>;
  thumbnail?: { source?: string };
  original?: { source?: string };
}

const DEFAULT_ACNH_FILES = [
  "File:Isabelle_NH.png",
  "File:Tom_Nook_NH.png",
  "File:K.K._Slider_NH.png",
  "File:Celeste_NH.png",
  "File:Blathers_NH.png",
  "File:Brewster_NH.png",
  "File:Raymond_NH.png",
  "File:Marshal_NH.png",
  "File:Ankha_NH.png",
  "File:Maple_NH.png",
  "File:Shino_NH.png",
  "File:Judy_NH.png",
  "File:Stitches_NH.png",
  "File:Fauna_NH.png",
  "File:Molly_NH.png",
  "File:Bob_NH.png",
  "File:Sherb_NH.png",
  "File:Audie_NH.png",
  "File:Dom_NH.png",
  "File:Lolly_NH.png",
  "File:Coco_NH.png",
  "File:Lucky_NH.png",
  "File:Goldie_NH.png",
  "File:Rosie_NH.png",
  "File:Merengue_NH.png",
  "File:Beau_NH.png",
];

const DEFAULT_SANRIO_TITLES = [
  "Hello_Kitty",
  "My_Melody",
  "Cinnamoroll",
  "Kuromi",
  "Pompompurin",
  "Pochacco",
  "Kerokerokeroppi",
  "Badtz-Maru",
  "Chococat",
  "Tuxedosam",
  "Gudetama",
  "Hangyodon",
  "Little_Twin_Stars",
  "Wish_me_mell",
  "Cogimyun",
  "Aggretsuko",
  "Pekkle",
  "Dear_Daniel",
  "Charmmy_Kitty",
  "My_Sweet_Piano",
  "Corocorokuririn",
  "Usahana",
];

const DEFAULT_PEANUTS_TITLES = [
  "Snoopy",
  "Woodstock",
  "Charlie_Brown",
  "Lucy_van_Pelt",
  "Linus_van_Pelt",
  "Sally_Brown",
  "Schroeder",
  "Peppermint_Patty",
  "Marcie",
  "Franklin",
  "Pig-Pen",
  "Rerun_van_Pelt",
  "Spike",
  "Olaf",
  "Belle",
  "Andy",
  "Marbles",
  "Frieda",
  "Patty",
  "Violet",
  "Shermy",
  "Heather_Wold",
  "Joe_Cool",
  "Flying_Ace",
  "Beagle_Scouts",
];

const CACHE_TTL_MS = 30 * 60 * 1000;
const cache = new Map<string, { fetchedAt: number; data: RemoteStickerResult[] }>();

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function titleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join("_");
}

function cleanAcnhTitle(title: string): string {
  return title
    .replace(/^File:/i, "")
    .replace(/_?NH(?:_Model|_Icon)?\.png$/i, "")
    .replace(/\.[a-z]+$/i, "")
    .replace(/_/g, " ")
    .trim();
}

async function fetchMediaWikiJson(url: string): Promise<Record<string, MediaWikiPage>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ProjectSnoops/1.0 (+https://github.com)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`MediaWiki HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      query?: { pages?: Record<string, MediaWikiPage> };
    };
    return json.query?.pages ?? {};
  } finally {
    clearTimeout(timer);
  }
}

function pagesToImageInfoResults(
  pages: Record<string, MediaWikiPage>,
  preferredOrder?: string[],
): RemoteStickerResult[] {
  const map = new Map<string, RemoteStickerResult>();
  for (const page of Object.values(pages)) {
    const rawTitle = page.title?.trim() ?? "";
    const url = page.imageinfo?.[0]?.url?.trim() ?? "";
    if (!rawTitle || !url.startsWith("https://")) continue;
    if (!/\.(png|webp|gif)(\?|$)/i.test(url)) continue;
    const label = cleanAcnhTitle(rawTitle);
    const id = `acnh-${slugify(label)}`;
    if (!map.has(id)) {
      map.set(id, { id, label, imageUrl: url, source: "nookipedia" });
    }
  }

  const all = Array.from(map.values());
  if (!preferredOrder) return all;

  const orderLabels = preferredOrder.map((f) => cleanAcnhTitle(f).toLowerCase());
  return all.sort((a, b) => {
    const ia = orderLabels.indexOf(a.label.toLowerCase());
    const ib = orderLabels.indexOf(b.label.toLowerCase());
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
}

function pagesToPageImageResults(
  pages: Record<string, MediaWikiPage>,
  source: "sanrio" | "peanuts",
  preferredOrder?: string[],
): RemoteStickerResult[] {
  const map = new Map<string, RemoteStickerResult>();
  for (const page of Object.values(pages)) {
    const title = page.title?.trim() ?? "";
    const url = page.thumbnail?.source?.trim() || page.original?.source?.trim() || "";
    if (!title || !url.startsWith("https://")) continue;
    const id = `${source}-${slugify(title)}`;
    if (!map.has(id)) {
      map.set(id, { id, label: title, imageUrl: url, source });
    }
  }

  const all = Array.from(map.values());
  if (!preferredOrder) return all;

  const orderLabels = preferredOrder.map((t) => t.replace(/_/g, " ").toLowerCase());
  return all.sort((a, b) => {
    const ia = orderLabels.indexOf(a.label.toLowerCase());
    const ib = orderLabels.indexOf(b.label.toLowerCase());
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const provider = (searchParams.get("provider") ?? "status").trim().toLowerCase();
  const rawQuery = (searchParams.get("q") ?? "").trim();

  if (provider === "status") {
    return NextResponse.json({
      nookipedia: true,
      sanrio: true,
      peanuts: true,
      giphy: Boolean(process.env.GIPHY_API_KEY?.trim()),
      tenor: Boolean(process.env.TENOR_API_KEY?.trim()),
    });
  }

  const cacheKey = `${provider}:${rawQuery.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return NextResponse.json({ configured: true, results: cached.data });
  }

  if (provider === "nookipedia") {
    try {
      let results: RemoteStickerResult[] = [];
      if (!rawQuery) {
        const url = `https://nookipedia.com/w/api.php?action=query&titles=${encodeURIComponent(
          DEFAULT_ACNH_FILES.join("|"),
        )}&prop=imageinfo&iiprop=url&format=json`;
        const pages = await fetchMediaWikiJson(url);
        results = pagesToImageInfoResults(pages, DEFAULT_ACNH_FILES);
      } else {
        const exactFile = `File:${titleCase(rawQuery)}_NH.png`;
        const exactUrl = `https://nookipedia.com/w/api.php?action=query&titles=${encodeURIComponent(
          exactFile,
        )}&prop=imageinfo&iiprop=url&format=json`;
        const searchUrl = `https://nookipedia.com/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
          `${rawQuery} NH.png`,
        )}&gsrlimit=26&prop=imageinfo&iiprop=url&format=json`;

        const [exactPages, searchPages] = await Promise.all([
          fetchMediaWikiJson(exactUrl).catch(() => ({})),
          fetchMediaWikiJson(searchUrl).catch(() => ({})),
        ]);

        const merged = new Map<string, RemoteStickerResult>();
        for (const item of [
          ...pagesToImageInfoResults(exactPages),
          ...pagesToImageInfoResults(searchPages),
        ]) {
          if (!merged.has(item.id)) merged.set(item.id, item);
          if (merged.size >= 26) break;
        }
        results = Array.from(merged.values());
      }

      if (results.length > 0) {
        cache.set(cacheKey, { fetchedAt: Date.now(), data: results });
      }
      return NextResponse.json({ configured: true, results });
    } catch {
      return NextResponse.json({
        configured: true,
        results: [],
        error: "Could not load Animal Crossing stickers right now.",
      });
    }
  }

  if (provider === "peanuts") {
    try {
      const qLower = rawQuery.toLowerCase();
      const isAll = !qLower || qLower === "all";
      let results: RemoteStickerResult[] = [];

      if (isAll) {
        const url = `https://peanuts.fandom.com/api.php?action=query&redirects=1&titles=${encodeURIComponent(
          DEFAULT_PEANUTS_TITLES.join("|"),
        )}&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;
        const pages = await fetchMediaWikiJson(url);
        results = pagesToPageImageResults(pages, "peanuts", DEFAULT_PEANUTS_TITLES);
      } else {
        const exactUrl = `https://peanuts.fandom.com/api.php?action=query&redirects=1&titles=${encodeURIComponent(
          titleCase(rawQuery),
        )}&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;
        const searchUrl = `https://peanuts.fandom.com/api.php?action=query&redirects=1&generator=search&gsrsearch=${encodeURIComponent(
          rawQuery,
        )}&gsrlimit=26&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;

        const [exactPages, searchPages] = await Promise.all([
          fetchMediaWikiJson(exactUrl).catch(() => ({})),
          fetchMediaWikiJson(searchUrl).catch(() => ({})),
        ]);
        const merged = new Map<string, RemoteStickerResult>();
        for (const item of [
          ...pagesToPageImageResults(exactPages, "peanuts"),
          ...pagesToPageImageResults(searchPages, "peanuts"),
        ]) {
          if (!merged.has(item.id)) merged.set(item.id, item);
          if (merged.size >= 26) break;
        }
        results = Array.from(merged.values());
      }

      if (results.length > 0) {
        cache.set(cacheKey, { fetchedAt: Date.now(), data: results });
      }
      return NextResponse.json({ configured: true, results });
    } catch {
      return NextResponse.json({
        configured: true,
        results: [],
        error: "Could not load Peanuts stickers right now.",
      });
    }
  }

  if (provider === "sanrio" || provider === "giphy") {
    try {
      const qLower = rawQuery.toLowerCase();
      const isAll = !qLower || qLower === "all";

      let results: RemoteStickerResult[] = [];
      if (isAll) {
        const url = `https://hellokitty.fandom.com/api.php?action=query&redirects=1&titles=${encodeURIComponent(
          DEFAULT_SANRIO_TITLES.join("|"),
        )}&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;
        const pages = await fetchMediaWikiJson(url);
        results = pagesToPageImageResults(pages, "sanrio", DEFAULT_SANRIO_TITLES);
      } else {
        const exactUrl = `https://hellokitty.fandom.com/api.php?action=query&redirects=1&titles=${encodeURIComponent(
          titleCase(rawQuery),
        )}&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;
        const searchUrl = `https://hellokitty.fandom.com/api.php?action=query&redirects=1&generator=search&gsrsearch=${encodeURIComponent(
          rawQuery,
        )}&gsrlimit=24&prop=pageimages&piprop=thumbnail|original&pithumbsize=320&format=json`;

        const [exactPages, searchPages] = await Promise.all([
          fetchMediaWikiJson(exactUrl).catch(() => ({})),
          fetchMediaWikiJson(searchUrl).catch(() => ({})),
        ]);
        const merged = new Map<string, RemoteStickerResult>();
        for (const item of [
          ...pagesToPageImageResults(exactPages, "sanrio"),
          ...pagesToPageImageResults(searchPages, "sanrio"),
        ]) {
          if (!merged.has(item.id)) merged.set(item.id, item);
          if (merged.size >= 24) break;
        }
        results = Array.from(merged.values());
      }

      if (results.length > 0) {
        cache.set(cacheKey, { fetchedAt: Date.now(), data: results });
      }
      return NextResponse.json({ configured: true, results });
    } catch {
      return NextResponse.json({
        configured: true,
        results: [],
        error: "Could not load character stickers right now.",
      });
    }
  }

  return NextResponse.json({ error: "Unknown provider" }, { status: 400 });
}
