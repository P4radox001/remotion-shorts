// Gestures + face extras + partial-turn demo for one soldier (no rifle so both hands are free). 2D canvas, no WebGL.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, soldier, Expr, FaceFx } from "../bridge/toon";
import { idle, spring, blinkAt, gesture, wobble } from "../bridge/life";

const FPS = 30, K = 1.35, WHO = soldier(0, { rifle: false });
type Seg = { name: string; label: string; expr: Expr; face?: FaceFx; dur?: number };
const SEGS: Seg[] = [
  { name: "point", label: "point", expr: "grin", face: { brow: 3 } },
  { name: "point_up", label: "point up (idea!)", expr: "smile", face: { brow: 5 } },
  { name: "scratch", label: "scratch head + sweat", expr: "nervous", face: { sweat: 1 } },
  { name: "facepalm", label: "face palm", expr: "pained", face: { sweat: 1 } },
  { name: "shrug", label: "shrug + brows up", expr: "neutral", face: { brow: 6 } },
  { name: "chin", label: "thinking", expr: "stern" },
  { name: "hands_up", label: "hands up", expr: "shock" },
  { name: "offer", label: "offer + blush", expr: "smile_closed", face: { blush: 1 } },
  { name: "", label: "angry vein", expr: "stern", face: { vein: 1, brow: -3 } },
  { name: "", label: "turn: head leads, body follows", expr: "smile", dur: 3.4 },
];
const STARTS = SEGS.reduce<number[]>((a, s, i) => [...a, i ? a[i - 1] + (SEGS[i - 1].dur ?? 1.6) : 0], []);
export const GEST_W = 1080, GEST_H = 1920, GEST_FRAMES = Math.round((STARTS[STARTS.length - 1] + 3.4) * FPS);
const SWAPS = STARTS.slice(1).map((s) => Math.round(s * FPS));

export const GestureDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, GEST_W, GEST_H);
    let i = 0; while (i + 1 < SEGS.length && t >= STARTS[i + 1]) i++;
    const s = SEGS[i], lt = t - STARTS[i], dur = s.dur ?? 1.6;
    // arrive with a springy overshoot, leave in the last 0.25 s
    const w = s.name ? spring(lt / 0.45) * Math.min(1, Math.max(0, (dur - lt) / 0.25)) : 0;
    const id = idle(t, 5);
    // partial turn segment: head leads, body follows 0.25 s later at half the angle
    const turn = (x: number) => (i === SEGS.length - 1 ? 0.8 * Math.sin(Math.max(0, x) * 1.9) : 0);
    const head = turn(lt), body = 0.55 * turn(lt - 0.25);
    const fxs: FaceFx = { ...s.face };
    if (fxs.sweat) fxs.sweat = (lt % 1.2) / 1.2;          // the drop slides down and repeats
    if (fxs.vein) fxs.vein = 0.5 + 0.5 * Math.sin(lt * 12); // throbs
    g.save(); g.translate((GEST_W - 600 * K) / 2, 260); g.scale(K, K);
    bodyFront(new Pen(g), WHO, {
      mode: "stand", expr: s.expr, face: fxs, hands: s.name ? gesture(s.name, w, t) : undefined,
      blink: s.expr === "shock" ? 0 : blinkAt(f, 5, SWAPS), facing: body, headFacing: head, turnDepth: 1,
      look: i === SEGS.length - 1 ? Math.max(-1, Math.min(1, turn(lt + 0.1) * 1.2)) : s.name === "chin" ? -0.8 : id.look,
      tilt: id.tilt + (s.name === "shrug" ? 4 * Math.sin(lt * 6) * Math.exp(-2 * lt) : 0),
      headTilt: id.headTilt + (s.name === "chin" ? -8 : 0) + (s.name === "facepalm" ? 10 : 0) + wobble(t, STARTS[i] + 0.1, 5, 3),
      squash: id.squash + wobble(t, STARTS[i] + 0.05, 0.08, 4),
    });
    g.restore();
    g.fillStyle = "#333"; g.font = "bold 54px sans-serif"; g.textAlign = "center"; g.fillText(s.label, GEST_W / 2, GEST_H - 160);
  }, [f, t]);
  return <AbsoluteFill><canvas ref={ref} width={GEST_W} height={GEST_H} /></AbsoluteFill>;
};
