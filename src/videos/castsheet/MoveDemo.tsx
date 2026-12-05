// Motion demo for one character (soldier 0): six panels animating the toon.ts modes, drawn flat in 2D (no WebGL).
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, bodySide, soldier, Expr, FrontOpts } from "../bridge/toon";

export const MOVE_W = 1080, MOVE_H = 1920, MOVE_FRAMES = 240;
const FPS = 30, PW = 540, PH = 640, K = 0.6; // panel size; toon design canvas 600x1000 drawn at 0.6
const WHO = soldier(0);
const EXPRS: Expr[] = ["neutral", "smile", "grin", "laugh", "nervous", "shock", "dazed", "relief"];
/** 4-frame blink (half, shut, shut, half) every ~1.6 s, offset per panel */
const lid = (f: number, off: number) => [0.5, 1, 1, 0.5][(f + off) % 48] ?? 0;

const front = (g: CanvasRenderingContext2D, x: number, y: number, o: FrontOpts) => {
  g.save(); g.translate(x + (PW - 600 * K) / 2, y + 20); g.scale(K, K); bodyFront(new Pen(g), WHO, o); g.restore();
};

export const MoveDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS, ph = (t * 1) % 1; // march: 2 steps/s = one full cycle per second
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { // synchronous before paint, so every frame is drawn before the screenshot
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, MOVE_W, MOVE_H);
    const label = (i: number, s: string) => {
      const x = (i % 2) * PW, y = Math.floor(i / 2) * PH;
      g.strokeStyle = "#c9d3de"; g.strokeRect(x + 0.5, y + 0.5, PW - 1, PH - 1);
      g.fillStyle = "#333"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.fillText(s, x + PW / 2, y + PH - 18);
    };
    // 1 march (front)
    front(g, 0, 0, { mode: "march", phase: ph, expr: "stern", blink: lid(f, 0) });
    label(0, "march");
    // 2 stroll, looking around
    front(g, PW, 0, { mode: "stroll", phase: (t * 0.8) % 1, expr: "smile", look: Math.sin(t * 1.5), blink: lid(f, 17) });
    label(1, "stroll + look");
    // 3 side view march, crossing the panel (clipped)
    g.save(); g.beginPath(); g.rect(0, PH, PW, PH); g.clip();
    // 1.6 m/s = 740 design units/s, so the planted foot does not slide; starts in the middle of the panel
    const sx = ((t * 740 * K + 450) % (PW + 600 * K)) - 600 * K;
    g.translate(sx, PH + 20); g.scale(K, K); bodySide(new Pen(g), WHO, { mode: "march", phase: ph, expr: "neutral", blink: lid(f, 31) });
    g.restore();
    label(2, "side march");
    // 4 stand: expressions change every second, wave + head tilt
    front(g, PW, PH, { mode: "stand", expr: EXPRS[Math.floor(t) % EXPRS.length], wave: 30 * Math.sin(t * 9), headTilt: 6 * Math.sin(t * 2), blink: lid(f, 9) });
    label(3, "stand + wave + faces");
    // 5 sit, small breathing tilt
    front(g, 0, 2 * PH, { mode: "sit", expr: t % 4 < 2 ? "relief" : "smile_closed", tilt: 2 * Math.sin(t * 2.5), blink: lid(f, 23) });
    label(4, "sit");
    // 6 fall, tipping over and back
    front(g, PW, 2 * PH, { mode: "fall", expr: t % 2 < 1 ? "shock" : "dazed", tilt: 25 * Math.sin(t * 3), blink: 0 });
    label(5, "fall");
  }, [f, t, ph]);
  return <AbsoluteFill><canvas ref={ref} width={MOVE_W} height={MOVE_H} /></AbsoluteFill>;
};
