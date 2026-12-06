"use client";

import { useEffect, useRef } from "react";

type ParticleKind = "powder" | "crystal" | "star" | "paw" | "bokeh";

interface SnowParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  size: number;
  vy: number;
  driftAmp: number;
  driftPhase: number;
  driftSpeed: number;
  rot: number;
  vRot: number;
  alpha: number;
  color: string;
}

interface SnowCanvasProps {
  disabled?: boolean;
}

const BOKEH_COLORS = [
  "255, 248, 231", // Warm cream
  "253, 230, 138", // Festive warm gold
  "186, 230, 253", // Winter sky blue
];

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(255, 252, 244, ${alpha.toFixed(2)})`;
  ctx.lineWidth = Math.max(0.85, r * 0.16);
  ctx.lineCap = "round";

  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -r);
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(-r * 0.25, -r * 0.78);
    ctx.moveTo(0, -r * 0.56);
    ctx.lineTo(r * 0.25, -r * 0.78);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2;
    const a1 = a0 + Math.PI / 4;
    if (i === 0) ctx.moveTo(Math.cos(a0) * r, Math.sin(a0) * r);
    else ctx.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
    ctx.lineTo(Math.cos(a1) * (r * 0.28), Math.sin(a1) * (r * 0.28));
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowyPawprint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  alpha: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = `rgba(255, 250, 240, ${alpha.toFixed(2)})`;

  // Main pad
  ctx.beginPath();
  ctx.ellipse(0, r * 0.28, r * 0.52, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Three delicate little toe pads
  const toes = [
    { tx: -r * 0.46, ty: -r * 0.28, tr: r * 0.2 },
    { tx: 0, ty: -r * 0.46, tr: r * 0.22 },
    { tx: r * 0.46, ty: -r * 0.28, tr: r * 0.2 },
  ];
  for (const toe of toes) {
    ctx.beginPath();
    ctx.arc(toe.tx, toe.ty, toe.tr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function SnowCanvas({ disabled = false }: SnowCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (disabled) return;
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: SnowParticle[] = [];

    const createParticle = (kind: ParticleKind, randomY: boolean): SnowParticle => {
      if (kind === "bokeh") {
        return {
          kind,
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -40,
          size: 16 + Math.random() * 26,
          vy: 0.14 + Math.random() * 0.22,
          driftAmp: 0.18 + Math.random() * 0.25,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.004 + Math.random() * 0.006,
          rot: 0,
          vRot: 0,
          alpha: 0.045 + Math.random() * 0.075,
          color: BOKEH_COLORS[Math.floor(Math.random() * BOKEH_COLORS.length)],
        };
      }

      if (kind === "crystal") {
        return {
          kind,
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -18,
          size: 4.5 + Math.random() * 4.5,
          vy: 0.34 + Math.random() * 0.45,
          driftAmp: 0.28 + Math.random() * 0.42,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.007 + Math.random() * 0.01,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.014,
          alpha: 0.32 + Math.random() * 0.42,
          color: "255, 252, 244",
        };
      }

      if (kind === "star") {
        return {
          kind,
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -16,
          size: 4 + Math.random() * 4,
          vy: 0.26 + Math.random() * 0.35,
          driftAmp: 0.22 + Math.random() * 0.32,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.008 + Math.random() * 0.012,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.016,
          alpha: 0.34 + Math.random() * 0.42,
          color: "254, 240, 138",
        };
      }

      if (kind === "paw") {
        return {
          kind,
          x: Math.random() * width,
          y: randomY ? Math.random() * height : -20,
          size: 5.5 + Math.random() * 3.5,
          vy: 0.32 + Math.random() * 0.36,
          driftAmp: 0.25 + Math.random() * 0.35,
          driftPhase: Math.random() * Math.PI * 2,
          driftSpeed: 0.007 + Math.random() * 0.01,
          rot: (Math.random() - 0.5) * 0.7,
          vRot: (Math.random() - 0.5) * 0.008,
          alpha: 0.24 + Math.random() * 0.24,
          color: "255, 250, 240",
        };
      }

      return {
        kind: "powder",
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12,
        size: 1.1 + Math.random() * 2.2,
        vy: 0.35 + Math.random() * 0.68,
        driftAmp: 0.2 + Math.random() * 0.5,
        driftPhase: Math.random() * Math.PI * 2,
        driftSpeed: 0.006 + Math.random() * 0.012,
        rot: 0,
        vRot: 0,
        alpha: 0.26 + Math.random() * 0.52,
        color: "255, 250, 240",
      };
    };

    const populate = () => {
      const bokehCount = 12;
      const crystalCount = Math.min(18, Math.max(10, Math.floor(width / 85)));
      const starCount = 10;
      const pawCount = 6;
      const powderCount = Math.min(48, Math.max(24, Math.floor((width * height) / 32000)));

      particles = [
        ...Array.from({ length: bokehCount }, () => createParticle("bokeh", true)),
        ...Array.from({ length: powderCount }, () => createParticle("powder", true)),
        ...Array.from({ length: crystalCount }, () => createParticle("crystal", true)),
        ...Array.from({ length: starCount }, () => createParticle("star", true)),
        ...Array.from({ length: pawCount }, () => createParticle("paw", true)),
      ];
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (particles.length === 0) {
        populate();
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.driftPhase += p.driftSpeed;
        p.y += p.vy;
        p.x += Math.sin(p.driftPhase) * p.driftAmp;
        p.rot += p.vRot;

        const pad = p.size + 16;
        if (p.y > height + pad) {
          p.y = -pad;
          p.x = Math.random() * width;
        }
        if (p.x > width + pad) p.x = -pad;
        if (p.x < -pad) p.x = width + pad;

        if (p.kind === "bokeh") {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grad.addColorStop(0, `rgba(${p.color}, ${p.alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(${p.color}, ${(p.alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${p.color}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === "crystal") {
          drawCrystal(ctx, p.x, p.y, p.size, p.rot, p.alpha);
        } else if (p.kind === "star") {
          const pulse = 0.65 + 0.35 * Math.sin(p.driftPhase * 2);
          drawFourPointStar(ctx, p.x, p.y, p.size, p.rot, p.alpha * pulse);
        } else if (p.kind === "paw") {
          drawSnowyPawprint(ctx, p.x, p.y, p.size, p.rot, p.alpha);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${p.alpha.toFixed(2)})`;
          ctx.fill();
        }
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);

    const onMotionChange = () => {
      if (mediaQuery.matches) {
        window.cancelAnimationFrame(animId);
        ctx.clearRect(0, 0, width, height);
      }
    };
    mediaQuery.addEventListener("change", onMotionChange);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      mediaQuery.removeEventListener("change", onMotionChange);
    };
  }, [disabled]);

  return (
    <canvas
      ref={canvasRef}
      data-snoops-snow="winter"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 no-print"
    />
  );
}
