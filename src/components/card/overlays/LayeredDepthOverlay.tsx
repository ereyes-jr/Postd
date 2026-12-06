"use client";

interface LayeredDepthOverlayProps {
  tiltDepthPx?: number;
  sheenX: number;
  sheenY: number;
  reducedMotion: boolean;
}

const POMPOMS = [
  { x: 24, y: 22, r: 9, color: "#DC2626", depth: 1.0 },
  { x: 76, y: 28, r: 8, color: "#F59E0B", depth: 0.8 },
  { x: 52, y: 40, r: 10, color: "#16A34A", depth: 1.15 },
  { x: 34, y: 66, r: 8, color: "#2563EB", depth: 0.9 },
  { x: 68, y: 64, r: 9, color: "#DC2626", depth: 1.05 },
];

export function LayeredDepthOverlay({
  tiltDepthPx = 18,
  sheenX,
  sheenY,
  reducedMotion,
}: LayeredDepthOverlayProps) {
  const ox = reducedMotion ? 0 : (sheenX - 0.5) * tiltDepthPx;
  const oy = reducedMotion ? 0 : (sheenY - 0.5) * tiltDepthPx;

  return (
    <div
      data-overlay-preset="layered-depth"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {/* Mid-depth frame shadow */}
      <div
        className="absolute inset-5 rounded-[14px] border border-amber-700/20 shadow-[inset_0_8px_24px_rgba(0,0,0,0.08)]"
        style={{
          transform: `translate3d(${(ox * 0.4).toFixed(1)}px, ${(oy * 0.4).toFixed(1)}px, 0)`,
          transition: "transform 180ms ease-out",
        }}
      />

      {/* Die-cut raised pom-pom accents */}
      {POMPOMS.map((p, idx) => (
        <div
          key={idx}
          className="absolute rounded-full shadow-md ring-1 ring-white/50"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.r * 2,
            height: p.r * 2,
            marginLeft: -p.r,
            marginTop: -p.r,
            background: `radial-gradient(circle at 32% 30%, #ffffff99, ${p.color} 58%, #00000033 100%)`,
            transform: `translate3d(${(ox * p.depth).toFixed(1)}px, ${(oy * p.depth).toFixed(
              1
            )}px, 0)`,
            transition: "transform 160ms ease-out",
          }}
        />
      ))}
    </div>
  );
}
