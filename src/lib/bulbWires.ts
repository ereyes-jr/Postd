import type { LightBulbSpec } from "@/themes/types";
import { CARD_VIEWBOX_HEIGHT as VH, CARD_VIEWBOX_WIDTH as VW } from "@/lib/cardState";

export interface WirePoint {
  x: number;
  y: number;
}

/** A detected light-string wire, in card viewBox units (420x580). */
export interface WirePath {
  points: WirePoint[];
  length: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Draws a cover image onto a 420x580 canvas exactly as it appears beneath the
 * bulb overlay: the `<img>` is `object-cover` inside a box of `cardAspect`, and the
 * overlay `<svg viewBox="0 0 420 580">` uses the default `xMidYMid meet`.
 */
export function drawCoverIntoViewBox(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cardAspect: number,
): void {
  const ks = Math.min(1 / VW, 1 / cardAspect / VH);
  const Bw = 1 / ks;
  const Bh = 1 / cardAspect / ks;
  const ox = (Bw - VW) / 2;
  const oy = (Bh - VH) / 2;
  const c = Math.max(Bw / img.naturalWidth, Bh / img.naturalHeight);
  const dw = img.naturalWidth * c;
  const dh = img.naturalHeight * c;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(img, (Bw - dw) / 2 - ox, (Bh - dh) / 2 - oy, dw, dh);
}

interface Track {
  xs: number[];
  ys: number[];
  slope: number;
}

function fitQuadratic(xs: number[], ys: number[]): { a: number; rms: number } {
  const S = [0, 0, 0, 0, 0];
  const T = [0, 0, 0];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    let p = 1;
    for (let k = 0; k <= 4; k++) {
      S[k] += p;
      if (k <= 2) T[k] += y * p;
      p *= x;
    }
  }
  const M = [
    [S[0], S[1], S[2], T[0]],
    [S[1], S[2], S[3], T[1]],
    [S[2], S[3], S[4], T[2]],
  ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(M[i][i]) < 1e-12) return { a: Infinity, rms: Infinity };
    for (let j = i + 1; j < 3; j++) {
      const f = M[j][i] / M[i][i];
      for (let c = i; c < 4; c++) M[j][c] -= f * M[i][c];
    }
  }
  const sol = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    let s = M[i][3];
    for (let c = i + 1; c < 3; c++) s -= M[i][c] * sol[c];
    sol[i] = s / M[i][i];
  }
  let se = 0;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const pred = sol[0] + sol[1] * x + sol[2] * x * x;
    se += (ys[i] - pred) ** 2;
  }
  return { a: sol[2], rms: Math.sqrt(se / Math.max(1, xs.length)) };
}

function buildPath(points: WirePoint[]): WirePath {
  let length = 0;
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return { points, length };
}

/** Detects thin dark light-string wires in RGBA pixel data of a 420x580 canvas. */
export function detectWiresFromImageData(
  data: Uint8ClampedArray,
  W: number = VW,
  H: number = VH,
): WirePath[] {
  const L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    L[i] = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
  }

  const D = 2;
  const vmax = 185;
  const diff = 20;
  const bright = 150;
  const mask = new Uint8Array(W * H);
  for (let y = D; y < H - D; y++) {
    for (let x = D; x < W - D; x++) {
      const v = L[y * W + x];
      if (v > vmax) continue;
      const up = L[(y - D) * W + x];
      const dn = L[(y + D) * W + x];
      const lf = L[y * W + x - D];
      const rt = L[y * W + x + D];
      const vr = up > bright && dn > bright && up - v > diff && dn - v > diff;
      const hr = lf > bright && rt > bright && lf - v > diff && rt - v > diff;
      if (vr || hr) mask[y * W + x] = 1;
    }
  }

  let active: Track[] = [];
  const done: Track[] = [];
  for (let x = 0; x < W; x++) {
    const centers: number[] = [];
    let y0 = -1;
    for (let y = 0; y <= H; y++) {
      const m = y < H && mask[y * W + x] === 1;
      if (m && y0 < 0) y0 = y;
      if (!m && y0 >= 0) {
        if (y - y0 <= 8) centers.push((y0 + y - 1) / 2);
        y0 = -1;
      }
    }
    const used = new Array<boolean>(centers.length).fill(false);
    for (const t of active) {
      const n = t.xs.length;
      const lastX = t.xs[n - 1];
      const pred = t.ys[n - 1] + t.slope * (x - lastX);
      const tol = 5 + 1.5 * Math.abs(t.slope);
      let best = -1;
      let bd = tol;
      for (let i = 0; i < centers.length; i++) {
        if (used[i]) continue;
        const d = Math.abs(centers[i] - pred);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      if (best >= 0) {
        used[best] = true;
        const ny = centers[best];
        if (n >= 4) {
          const k = Math.max(0, n - 6);
          t.slope = 0.6 * t.slope + 0.4 * ((ny - t.ys[k]) / (x - t.xs[k]));
        }
        t.xs.push(x);
        t.ys.push(ny);
      }
    }
    for (let i = 0; i < centers.length; i++) {
      if (!used[i]) active.push({ xs: [x], ys: [centers[i]], slope: 0 });
    }
    const still: Track[] = [];
    for (const t of active) {
      if (x - t.xs[t.xs.length - 1] > 10) done.push(t);
      else still.push(t);
    }
    active = still;
  }
  done.push(...active);

  const accepted: WirePath[] = [];
  for (const t of done) {
    const n = t.xs.length;
    if (n < 2) continue;
    const span = t.xs[n - 1] - t.xs[0];
    if (span < 0.5 * W) continue;
    if (n / (span + 1) < 0.7) continue;
    const meanY = t.ys.reduce((s, v) => s + v, 0) / n;
    if (meanY > 0.55 * H) continue;
    const { a, rms } = fitQuadratic(t.xs, t.ys);
    if (!(rms <= 4) || !(a <= 0.0005)) continue;

    const half = 4;
    const points: WirePoint[] = t.xs.map((x, i) => {
      let s = 0;
      let c = 0;
      for (let j = Math.max(0, i - half); j <= Math.min(n - 1, i + half); j++) {
        s += t.ys[j];
        c++;
      }
      return { x, y: s / c };
    });
    accepted.push(buildPath(points));
  }

  // Dedupe near-identical wires (keep the longer one)
  accepted.sort((p, q) => q.length - p.length);
  const unique: WirePath[] = [];
  for (const w of accepted) {
    const dup = unique.some((u) => {
      const byX = new Map(u.points.map((p) => [Math.round(p.x), p.y]));
      let sum = 0;
      let cnt = 0;
      for (const p of w.points) {
        const uy = byX.get(Math.round(p.x));
        if (uy !== undefined) {
          sum += Math.abs(uy - p.y);
          cnt++;
        }
      }
      return cnt > 0 && sum / cnt < 6;
    });
    if (!dup) unique.push(w);
  }

  const meanOf = (w: WirePath) => w.points.reduce((s, p) => s + p.y, 0) / w.points.length;
  return unique
    .slice(0, 4)
    .sort((p, q) => meanOf(p) - meanOf(q));
}

const resolved = new Map<string, WirePath[]>();
const pending = new Map<string, Promise<WirePath[]>>();

const cacheKey = (url: string, aspect: number) => `${aspect.toFixed(4)}|${url}`;

export function getCachedCoverWires(url: string, aspect: number): WirePath[] | undefined {
  return resolved.get(cacheKey(url, aspect));
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  const loaded = new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("image load failed"));
  });
  img.src = url;
  try {
    await img.decode();
  } catch {
    await loaded;
  }
  return img;
}

/** Loads a cover image and detects its drawn light-string wires (cached per url + aspect). */
export function detectCoverWires(url: string, aspect: number): Promise<WirePath[]> {
  if (typeof document === "undefined") return Promise.resolve([]);
  const key = cacheKey(url, aspect);
  const hit = resolved.get(key);
  if (hit) return Promise.resolve(hit);
  const inflight = pending.get(key);
  if (inflight) return inflight;

  const job = (async () => {
    let wires: WirePath[] = [];
    try {
      const img = await loadImage(url);
      const canvas = document.createElement("canvas");
      canvas.width = VW;
      canvas.height = VH;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        drawCoverIntoViewBox(ctx, img, aspect);
        const { data } = ctx.getImageData(0, 0, VW, VH);
        wires = detectWiresFromImageData(data, VW, VH);
      }
    } catch {
      wires = [];
    }
    resolved.set(key, wires);
    pending.delete(key);
    return wires;
  })();
  pending.set(key, job);
  return job;
}

export function angleFromTangent(dx: number, dy: number): number {
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return round1(clamp(deg * 0.8, -40, 40));
}

export function pointAtLength(
  wire: WirePath,
  s: number,
): { x: number; y: number; dx: number; dy: number } {
  const pts = wire.points;
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, dx: 1, dy: 0 };
  let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + seg >= s || i === pts.length - 1) {
      const t = seg > 0 ? clamp((s - acc) / seg, 0, 1) : 0;
      // Use a wider window for a stable tangent
      const p0 = pts[Math.max(0, i - 4)];
      const p1 = pts[Math.min(pts.length - 1, i + 3)];
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        dx: p1.x - p0.x,
        dy: p1.y - p0.y,
      };
    }
    acc += seg;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, dx: 1, dy: 0 };
}

function usableRun(wire: WirePath): WirePath | null {
  let best: WirePoint[] = [];
  let cur: WirePoint[] = [];
  for (const p of wire.points) {
    if (p.x >= 10 && p.x <= VW - 10 && p.y >= 10 && p.y <= VH - 10) {
      cur.push(p);
    } else {
      if (cur.length > best.length) best = cur;
      cur = [];
    }
  }
  if (cur.length > best.length) best = cur;
  if (best.length < 2) return null;
  return buildPath(best);
}

/** Evenly hangs the template's bulbs along detected wires (keeps ids & colors by order). */
export function layoutBulbsOnWires(
  template: LightBulbSpec[],
  wires: WirePath[],
): LightBulbSpec[] | null {
  const N = template.length;
  if (N === 0) return null;
  const INSET = 14;

  let runs = wires
    .map((w) => usableRun(w))
    .filter((w): w is WirePath => Boolean(w))
    .map((w) => ({ wire: w, usable: w.length - INSET * 2 }))
    .filter((r) => r.usable >= 60);

  let counts: number[] = [];
  for (;;) {
    if (runs.length === 0) return null;
    const total = runs.reduce((s, r) => s + r.usable, 0);
    if (total < 120) return null;
    const exact = runs.map((r) => (r.usable / total) * N);
    counts = exact.map((e) => Math.floor(e));
    let remaining = N - counts.reduce((s, c) => s + c, 0);
    const order = exact
      .map((e, i) => ({ i, frac: e - Math.floor(e) }))
      .sort((p, q) => q.frac - p.frac);
    for (let k = 0; remaining > 0; k = (k + 1) % order.length) {
      counts[order[k].i]++;
      remaining--;
    }
    const tooSmall = counts.findIndex((c) => c < 3);
    if (tooSmall >= 0 && runs.length > 1) {
      // Drop the shortest wire that is under-populated and redo the split
      runs = runs.filter((_, i) => i !== tooSmall);
      continue;
    }
    break;
  }

  const out: LightBulbSpec[] = [];
  runs.forEach((r, wi) => {
    const n = counts[wi];
    for (let i = 0; i < n; i++) {
      const s = INSET + ((i + 0.5) / n) * r.usable;
      const p = pointAtLength(r.wire, s);
      const tpl = template[out.length];
      out.push({
        id: tpl.id,
        color: tpl.color,
        glowColor: tpl.glowColor,
        cx: round1(p.x),
        cy: round1(p.y + 1),
        angle: angleFromTangent(p.dx, p.dy),
      });
    }
  });
  return out.length === N ? out : null;
}

/** Projects a point onto the nearest wire if within `maxDist` viewBox units. */
export function snapPointToWires(
  x: number,
  y: number,
  wires: WirePath[],
  maxDist = 22,
): { cx: number; cy: number; angle: number; wireIndex: number; dist: number } | null {
  let best: { cx: number; cy: number; angle: number; wireIndex: number; dist: number } | null =
    null;
  wires.forEach((w, wi) => {
    const pts = w.points;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const len2 = vx * vx + vy * vy;
      const t = len2 > 0 ? clamp(((x - a.x) * vx + (y - a.y) * vy) / len2, 0, 1) : 0;
      const px = a.x + vx * t;
      const py = a.y + vy * t;
      const d = Math.hypot(x - px, y - py);
      if (d <= maxDist && (!best || d < best.dist)) {
        const p0 = pts[Math.max(0, i - 4)];
        const p1 = pts[Math.min(pts.length - 1, i + 3)];
        best = {
          cx: round1(px),
          cy: round1(py + 1),
          angle: angleFromTangent(p1.x - p0.x, p1.y - p0.y),
          wireIndex: wi,
          dist: d,
        };
      }
    }
  });
  return best;
}
