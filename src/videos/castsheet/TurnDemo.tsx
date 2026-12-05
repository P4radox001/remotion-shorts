// Smooth turns + head bounce demo for one character: continuous `facing`, front <-> profile swaps hidden by a head
// squash pop, springy overshoot, surprise stretch and a bouncing laugh. Flat 2D canvas (no WebGL).
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, bodySide, soldier, Expr } from "../bridge/toon";

export const TURN_W = 1080, TURN_H = 1920, TURN_FRAMES = 270;
const FPS = 30, K = 1.35, WHO = soldier(0);

/** 0 -> 1 with a springy overshoot (settles in ~0.6 s) */
const spring = (x: number) => (x <= 0 ? 0 : 1 - Math.exp(-7 * x) * Math.cos(10 * x));
/** decaying wobble after an event at t0 (0 before it) */
const wobble = (t: number, t0: number, amp: number, hz = 4) => (t < t0 ? 0 : amp * Math.exp(-6 * (t - t0)) * Math.cos(2 * Math.PI * hz * (t - t0)));
const lid = (f: number) => [0.5, 1, 1, 0.5][f % 52] ?? 0;

type State = { view: "front" | "sideR" | "sideL"; facing: number; look: number; squash: number; headTilt: number; tilt: number; expr: Expr };

const stateAt = (t: number): State => {
  const breathe = 0.025 * Math.sin(t * 3);
  const base: State = { view: "front", facing: 0, look: 0, squash: breathe, headTilt: 3 * Math.sin(t * 1.7), tilt: 0, expr: "neutral" };
  if (t < 1) return base;
  // turn toward screen-right (springs past 1, then the profile takes over at 1.55 s)
  if (t < 1.55) { const s = spring((t - 1) / 0.55); return { ...base, facing: Math.min(1, s), look: s, expr: "smile", squash: breathe + wobble(t, 1, 0.06) }; }
  if (t < 2.6) return { ...base, view: "sideR", expr: "smile", squash: wobble(t, 1.55, 0.16), headTilt: -4 + 2 * Math.sin(t * 4) };
  // whip back across to screen-left
  if (t < 3.2) { const s = spring((t - 2.6) / 0.6); return { ...base, facing: 1 - 2 * s, look: 1 - 2 * s, expr: "grin", squash: wobble(t, 2.6, 0.14) }; }
  if (t < 4.2) return { ...base, view: "sideL", expr: "nervous", squash: wobble(t, 3.2, 0.16), headTilt: 5 * Math.sin(t * 5) };
  // back to the lens
  if (t < 4.8) { const s = spring((t - 4.2) / 0.6); return { ...base, facing: -1 + s, look: -1 + s, expr: "neutral", squash: wobble(t, 4.2, 0.12) }; }
  // surprise: anticipation squash, big stretch, wobble out
  if (t < 6) {
    const k = t - 4.8, ant = k < 0.15 ? -0.18 * Math.sin((k / 0.15) * Math.PI / 2) : 0;
    return { ...base, expr: k < 0.15 ? "stern" : "shock", squash: ant + wobble(t, 4.95, 0.28, 3.2), headTilt: wobble(t, 4.95, 8, 2) };
  }
  // laugh: head bounces on every "ha", body rocks, face swings a little left/right
  const h = t - 6;
  return { ...base, expr: "laugh", squash: 0.1 * Math.abs(Math.sin(h * 11)) - 0.03, headTilt: 7 * Math.sin(h * 5.5), tilt: 3 * Math.sin(h * 5.5),
    facing: 0.35 * Math.sin(h * 2.2), look: 0.35 * Math.sin(h * 2.2) };
};

export const TurnDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, TURN_W, TURN_H);
    const s = stateAt(t), blink = s.expr === "shock" ? 0 : lid(f);
    g.save(); g.translate((TURN_W - 600 * K) / 2, 230); g.scale(K, K);
    if (s.view === "front") bodyFront(new Pen(g), WHO, { mode: "stand", facing: s.facing, look: s.look, squash: s.squash, headTilt: s.headTilt, tilt: s.tilt, expr: s.expr, blink });
    else {
      if (s.view === "sideL") { g.translate(600, 0); g.scale(-1, 1); } // profile faces right; mirror for left
      bodySide(new Pen(g), WHO, { mode: "stand", squash: s.squash, expr: s.expr, blink });
    }
    g.restore();
  }, [f, t]);
  return <AbsoluteFill><canvas ref={ref} width={TURN_W} height={TURN_H} /></AbsoluteFill>;
};
