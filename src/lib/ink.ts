import getStroke from "perfect-freehand";
import { CARD_VIEWBOX_WIDTH, type InkStroke, type InkTool, type StrokePoint } from "./cardState";

export type EraserKind = "object" | "pixel";

function average(a: number, b: number): number {
  return (a + b) / 2;
}

function getSvgPathFromPolygon(points: number[][]): string {
  const len = points.length;
  if (len === 0) return "";
  if (len < 4) {
    const [x, y] = points[0];
    return `M ${x.toFixed(2)} ${y.toFixed(2)} a 1.6 1.6 0 1 0 3.2 0 a 1.6 1.6 0 1 0 -3.2 0 Z`;
  }

  let a = points[0];
  let b = points[1];
  const c = points[2];

  let result = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(
    2
  )} ${average(b[0], c[0]).toFixed(2)},${average(b[1], c[1]).toFixed(2)} T`;

  for (let i = 2; i < len - 1; i++) {
    a = points[i];
    b = points[i + 1];
    result += `${average(a[0], b[0]).toFixed(2)},${average(a[1], b[1]).toFixed(2)} `;
  }

  result += "Z";
  return result;
}

function hasRealPressureVariance(stroke: InkStroke): boolean {
  if (stroke.points.length < 2) return false;
  const first = stroke.points[0].p;
  for (let i = 1; i < stroke.points.length; i++) {
    if (Math.abs(stroke.points[i].p - first) > 0.015) {
      return true;
    }
  }
  return false;
}

export function computeEffectivePressure(
  tool: InkTool,
  basePressure: number,
  tiltX: number,
  tiltY: number,
  twist: number,
  strokeAngle: number,
  hasTravelAngle: boolean,
): number {
  const tiltDeg = Math.hypot(tiltX, tiltY);
  const tiltMag = Math.min(1, tiltDeg / 70);
  const nibAngle =
    twist > 0
      ? (twist * Math.PI) / 180
      : tiltMag > 0.12
        ? Math.atan2(tiltY, tiltX)
        : Math.PI / 5;

  switch (tool) {
    case "calligraphy": {
      const dirFactor = hasTravelAngle
        ? 0.28 + 0.88 * Math.abs(Math.sin(strokeAngle - nibAngle))
        : 0.72;
      const p = Math.max(0.18, basePressure * 1.08) * dirFactor;
      return Math.round(Math.max(0.12, Math.min(1.45, p)) * 100) / 100;
    }
    case "pencil": {
      const shadeBoost = tiltDeg > 20 ? 1 + ((tiltDeg - 20) / 50) * 0.9 : 1;
      const p = (0.32 + basePressure * 0.55) * shadeBoost;
      return Math.round(Math.max(0.12, Math.min(1.85, p)) * 100) / 100;
    }
    case "marker": {
      const p = 0.86 + basePressure * 0.24 + tiltMag * 0.25;
      return Math.round(Math.max(0.45, Math.min(1.38, p)) * 100) / 100;
    }
    case "fountain":
    default: {
      return Math.round(Math.max(0.1, Math.min(1.08, basePressure)) * 100) / 100;
    }
  }
}

export function getStrokeOpacity(tool?: InkTool): number {
  if (tool === "pencil") return 0.76;
  if (tool === "marker") return 0.86;
  return 1;
}

interface StrokeTuning {
  thinning: number;
  smoothing: number;
  streamline: number;
  taperEndFactor: number;
}

function getToolTuning(tool?: InkTool): StrokeTuning {
  switch (tool) {
    case "calligraphy":
      return { thinning: 0.68, smoothing: 0.36, streamline: 0.22, taperEndFactor: 0.5 };
    case "pencil":
      return { thinning: 0.45, smoothing: 0.3, streamline: 0.18, taperEndFactor: 0.65 };
    case "marker":
      return { thinning: 0.15, smoothing: 0.48, streamline: 0.32, taperEndFactor: 0 };
    case "fountain":
    default:
      return { thinning: 0.56, smoothing: 0.42, streamline: 0.24, taperEndFactor: 1.0 };
  }
}

/**
 * Converts an InkStroke into a smooth filled SVG path using perfect-freehand,
 * tuned per Apple Pencil nib style (Fountain, Calligraphy, Graphite Pencil, Marker).
 */
export function strokeToSvgPath(stroke: InkStroke): string {
  if (stroke.points.length === 0) return "";

  if (stroke.points.length === 1) {
    const pt = stroke.points[0];
    const r = Math.max(1.2, (stroke.size * (0.45 + pt.p * 0.55)) / 2);
    return `M ${(pt.x - r).toFixed(2)} ${pt.y.toFixed(2)} a ${r.toFixed(2)} ${r.toFixed(
      2
    )} 0 1 0 ${(r * 2).toFixed(2)} 0 a ${r.toFixed(2)} ${r.toFixed(2)} 0 1 0 ${-(
      r * 2
    ).toFixed(2)} 0 Z`;
  }

  const tuning = getToolTuning(stroke.tool);
  const inputPoints = stroke.points.map((pt) => [pt.x, pt.y, pt.p]);
  const outline = getStroke(inputPoints, {
    size: stroke.size,
    thinning: tuning.thinning,
    smoothing: tuning.smoothing,
    streamline: tuning.streamline,
    simulatePressure: !hasRealPressureVariance(stroke),
    easing: (t) => t,
    start: {
      taper: 0,
      cap: true,
    },
    end: {
      taper: stroke.size * tuning.taperEndFactor,
      cap: true,
    },
  });

  return getSvgPathFromPolygon(outline);
}

/**
 * Builds a centerline polyline/curve path used inside a <clipPath> stroke reveal
 * so variable-width filled ink strokes draw progressively tip-to-tip.
 */
export function strokeToCenterlinePath(stroke: InkStroke): string {
  const pts = stroke.points;
  if (pts.length === 0) return "";
  if (pts.length === 1) {
    const pt = pts[0];
    return `M ${pt.x.toFixed(2)} ${pt.y.toFixed(2)} L ${(pt.x + 0.5).toFixed(2)} ${(
      pt.y + 0.5
    ).toFixed(2)}`;
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)}`;
  }
  return d;
}

/**
 * Estimates total arc length of an InkStroke in SVG units for timing playback.
 */
export function estimateStrokeLength(stroke: InkStroke): number {
  const pts = stroke.points;
  if (pts.length < 2) return 8;
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.hypot(dx, dy);
  }
  return Math.max(8, total);
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function distSqToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 1e-8) return (px - ax) ** 2 + (py - ay) ** 2;
  const t = clamp01(((px - ax) * dx + (py - ay) * dy) / len2);
  const qx = ax + dx * t;
  const qy = ay + dy * t;
  return (px - qx) ** 2 + (py - qy) ** 2;
}

/**
 * Returns true when any segment of `stroke` enters the circle `(cx, cy, radius)`.
 */
export function strokeHitsCircle(
  stroke: InkStroke,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;
  const r2 = radius * radius;
  if (pts.length === 1) {
    return (pts[0].x - cx) ** 2 + (pts[0].y - cy) ** 2 <= r2;
  }
  for (let i = 1; i < pts.length; i++) {
    if (distSqToSegment(cx, cy, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= r2) {
      return true;
    }
  }
  return false;
}

function lerpStrokePoint(a: StrokePoint, b: StrokePoint, t: number): StrokePoint {
  return {
    x: Math.round((a.x + (b.x - a.x) * t) * 10) / 10,
    y: Math.round((a.y + (b.y - a.y) * t) * 10) / 10,
    p: Math.round((a.p + (b.p - a.p) * t) * 100) / 100,
  };
}

function segmentCircleRoots(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  r2: number,
): [number, number] | null {
  const fx = ax - cx;
  const fy = ay - cy;
  const dx = bx - ax;
  const dy = by - ay;
  const A = dx * dx + dy * dy;
  if (A <= 1e-8) return null;
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - r2;
  const disc = B * B - 4 * A * C;
  if (disc <= 0) return null;
  const s = Math.sqrt(disc);
  return [(-B - s) / (2 * A), (-B + s) / (2 * A)];
}

function runLength(pts: StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return len;
}

/**
 * Carves a circular eraser bite `(cx, cy, radius)` out of an InkStroke,
 * splitting it cleanly into surviving vector sub-strokes (Procreate Pixel Erase).
 */
export function eraseCircleFromStroke(
  stroke: InkStroke,
  cx: number,
  cy: number,
  radius: number,
): { changed: boolean; strokes: InkStroke[] } {
  if (!strokeHitsCircle(stroke, cx, cy, radius)) {
    return { changed: false, strokes: [stroke] };
  }

  const pts = stroke.points;
  if (pts.length <= 1) {
    return { changed: true, strokes: [] };
  }

  const r2 = radius * radius;
  const runs: StrokePoint[][] = [];
  let cur: StrokePoint[] = [];

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const aOut = (a.x - cx) ** 2 + (a.y - cy) ** 2 > r2;
    const bOut = (b.x - cx) ** 2 + (b.y - cy) ** 2 > r2;
    const roots = segmentCircleRoots(a.x, a.y, b.x, b.y, cx, cy, r2);

    if (aOut) {
      if (cur.length === 0) cur.push(a);
      if (!bOut) {
        if (roots) {
          cur.push(lerpStrokePoint(a, b, clamp01(roots[0])));
        }
        runs.push(cur);
        cur = [];
      } else if (roots && roots[0] >= 0 && roots[1] <= 1 && roots[1] - roots[0] > 1e-4) {
        cur.push(lerpStrokePoint(a, b, roots[0]));
        runs.push(cur);
        cur = [lerpStrokePoint(a, b, roots[1]), b];
      } else {
        cur.push(b);
      }
    } else if (bOut) {
      if (roots) {
        cur = [lerpStrokePoint(a, b, clamp01(roots[1])), b];
      } else {
        cur = [b];
      }
    }
  }

  if (cur.length > 0) {
    runs.push(cur);
  }

  const surviving = runs.filter((run) => run.length >= 2 && runLength(run) >= 1.2);
  const stamp = Math.random().toString(36).slice(2, 6);
  const baseId = stroke.id.split("-e")[0];
  const splitStrokes: InkStroke[] = surviving.map((run, idx) => ({
    id: `${baseId}-e${idx}-${stamp}`,
    color: stroke.color,
    size: stroke.size,
    tool: stroke.tool,
    points: run,
  }));

  return { changed: true, strokes: splitStrokes };
}

/**
 * Sweeps a circular pixel eraser continuously along `(x0, y0) -> (x1, y1)` across strokes.
 */
export function erasePathFromStrokes(
  strokes: InkStroke[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
): { changed: boolean; strokes: InkStroke[] } {
  if (strokes.length === 0) return { changed: false, strokes };
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.min(16, Math.ceil(dist / Math.max(2, radius * 0.45))));

  let anyChanged = false;
  let current = strokes;

  for (let s = 1; s <= steps; s++) {
    const t = steps === 1 ? 1 : s / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const next: InkStroke[] = [];
    let stepChanged = false;
    for (const stroke of current) {
      const res = eraseCircleFromStroke(stroke, cx, cy, radius);
      if (res.changed) stepChanged = true;
      for (const piece of res.strokes) next.push(piece);
    }
    if (stepChanged) {
      anyChanged = true;
      current = next;
    }
  }

  return { changed: anyChanged, strokes: current };
}

/**
 * Splits a continuous full-spread InkStroke (`0..840` x `0..580`) cleanly at the
 * center fold seam (`seamX = 420`) into matching left-panel and right-panel strokes.
 * Includes short un-clamped bleed context across the seam so perfect-freehand
 * keeps identical width, pressure, and curvature across both clipped halves.
 */
export function splitSpreadStroke(
  stroke: InkStroke,
  seamX = CARD_VIEWBOX_WIDTH,
): { left: InkStroke[]; right: InkStroke[] } {
  const pts = stroke.points;
  if (pts.length === 0) return { left: [], right: [] };

  const allLeft = pts.every((p) => p.x <= seamX);
  if (allLeft) {
    return { left: [stroke], right: [] };
  }

  const allRight = pts.every((p) => p.x >= seamX);
  if (allRight) {
    return {
      left: [],
      right: [
        {
          ...stroke,
          points: pts.map((pt) => ({
            x: Math.round((pt.x - seamX) * 100) / 100,
            y: pt.y,
            p: pt.p,
          })),
        },
      ],
    };
  }

  // Build unified point sequence with exact seam intersection points inserted.
  const unified: StrokePoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const aLeft = a.x <= seamX;
    const bLeft = b.x <= seamX;
    if (aLeft !== bLeft && Math.abs(b.x - a.x) > 1e-4) {
      const t = (seamX - a.x) / (b.x - a.x);
      unified.push({
        x: seamX,
        y: Math.round((a.y + (b.y - a.y) * t) * 100) / 100,
        p: Math.round((a.p + (b.p - a.p) * t) * 100) / 100,
      });
    }
    unified.push(b);
  }

  interface SeamRun {
    side: "left" | "right";
    startIdx: number;
    endIdx: number;
  }

  const runs: SeamRun[] = [];
  let curSide: "left" | "right" = unified[0].x <= seamX ? "left" : "right";
  let runStart = 0;

  for (let i = 1; i < unified.length; i++) {
    const pt = unified[i];
    const nextSide: "left" | "right" =
      pt.x < seamX ? "left" : pt.x > seamX ? "right" : curSide;
    if (nextSide !== curSide) {
      // End previous run at index i-1 (or at seam crossing i if pt is exactly on seam)
      runs.push({ side: curSide, startIdx: runStart, endIdx: i - 1 });
      // New run starts at the seam crossing point (i-1 if previous was seam, else i)
      const seamIdx = Math.abs(unified[i - 1].x - seamX) < 1e-3 ? i - 1 : i;
      curSide = nextSide;
      runStart = seamIdx;
    }
  }
  runs.push({ side: curSide, startIdx: runStart, endIdx: unified.length - 1 });

  const BLEED_DIST = 34;
  const toSideStrokes = (targetSide: "left" | "right", prefix: "L" | "R"): InkStroke[] => {
    const out: InkStroke[] = [];
    let count = 0;
    for (const run of runs) {
      if (run.side !== targetSide) continue;
      const runPts = unified.slice(run.startIdx, run.endIdx + 1);
      if (runPts.length === 0) continue;

      const withBleed: StrokePoint[] = [];

      // Entering across seam: prepend context points before run.startIdx
      if (run.startIdx > 0) {
        const pre: StrokePoint[] = [];
        let dist = 0;
        let prev = unified[run.startIdx];
        for (let k = run.startIdx - 1; k >= 0; k--) {
          const cand = unified[k];
          dist += Math.hypot(cand.x - prev.x, cand.y - prev.y);
          pre.unshift(cand);
          prev = cand;
          if (dist >= BLEED_DIST && pre.length >= 2) break;
        }
        if (pre.length > 0) {
          withBleed.push(...pre);
        }
      }

      withBleed.push(...runPts);

      // Exiting across seam: append context points after run.endIdx
      if (run.endIdx < unified.length - 1) {
        let dist = 0;
        let prev = unified[run.endIdx];
        let appended = 0;
        for (let k = run.endIdx + 1; k < unified.length; k++) {
          const cand = unified[k];
          dist += Math.hypot(cand.x - prev.x, cand.y - prev.y);
          withBleed.push(cand);
          appended++;
          prev = cand;
          if (dist >= BLEED_DIST && appended >= 2) break;
        }
      }

      const mapped = withBleed.map((pt) => ({
        x:
          targetSide === "right"
            ? Math.round((pt.x - seamX) * 100) / 100
            : Math.round(pt.x * 100) / 100,
        y: pt.y,
        p: pt.p,
      }));

      const normalized =
        mapped.length === 1
          ? [mapped[0], { ...mapped[0], x: Math.round((mapped[0].x + 0.35) * 100) / 100 }]
          : mapped;

      out.push({
        id: `${stroke.id}-${prefix}${count++}`,
        color: stroke.color,
        size: stroke.size,
        tool: stroke.tool,
        points: normalized,
      });
    }
    return out;
  };

  return {
    left: toSideStrokes("left", "L"),
    right: toSideStrokes("right", "R"),
  };
}
