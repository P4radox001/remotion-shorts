// Cast reel: Ben and Kit side by side, 12 poses then 12 expressions in close-up. 2D canvas, idle life, blinks hide swaps,
// hands spring from the rest pose to each beat's target.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, Expr, FrontOpts } from "../bridge/toon";
import { idle, spring, wobble, blinkAt } from "../bridge/life";
import { person } from "../bridge/people";

const FPS = 30, W = 1080, H = 1920;
type Hand = { x: number; y: number; front?: boolean };
type Beat = { name: string; expr: Expr; hands?: { L?: Hand; R?: Hand }; o?: Partial<FrontOpts> };
const POSES: Beat[] = [
  { name: "Stand", expr: "smile" },
  { name: "Wave", expr: "grin", o: { wave: 0 } },
  { name: "Cheer", expr: "laugh", hands: { L: { x: -48, y: -0.55 }, R: { x: 48, y: -0.55 } } },
  { name: "Point", expr: "stern", hands: { R: { x: 75, y: 0.15 } } },
  { name: "Hands on hips", expr: "smug", hands: { L: { x: -40, y: 0.7 }, R: { x: 40, y: 0.7 } } },
  { name: "Think", expr: "neutral", hands: { R: { x: 12, y: -0.02, front: true } }, o: { look: 0.6 } },
  { name: "Facepalm", expr: "pained", hands: { R: { x: 4, y: -0.45, front: true } } },
  { name: "Shrug", expr: "nervous", hands: { L: { x: -55, y: 0.2 }, R: { x: 55, y: 0.2 } } },
  { name: "Walk", expr: "whistle", o: { mode: "stroll", facing: 0.4 } },
  { name: "Sit", expr: "smile", o: { mode: "sit" } },
  { name: "Shock", expr: "shock", o: { mode: "fall" } },
  { name: "Dizzy", expr: "dazed", o: { tilt: -8, headTilt: -10 } },
];
const EXPRS: [Expr, string][] = [["neutral", "Neutral"], ["smile", "Smile"], ["grin", "Grin"], ["laugh", "Laugh"], ["stern", "Stern"], ["smug", "Smug"],
  ["nervous", "Nervous"], ["shock", "Shock"], ["pained", "Pained"], ["dazed", "Dizzy"], ["whistle", "Whistle"], ["relief", "Relief"]];
const POSE_S = 1.6, EXPR_S = 1.0, T_POSE = POSES.length * POSE_S;
export const REEL_FRAMES = Math.round((T_POSE + EXPRS.length * EXPR_S) * FPS);
const CAST = [{ name: "Ben", o: person(9), seed: 9 }, { name: "Kit", o: person(5), seed: 5 }];
const REST: Record<"L" | "R", Hand> = { L: { x: -49, y: 1.04 }, R: { x: 49, y: 1.04 } };
const lerpH = (a: Hand, b: Hand, k: number): Hand => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, front: b.front });

export const CastReel: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, W, H);
    const close = t >= T_POSE;
    const i = close ? Math.min(EXPRS.length - 1, Math.floor((t - T_POSE) / EXPR_S)) : Math.floor(t / POSE_S);
    const t0 = close ? T_POSE + i * EXPR_S : i * POSE_S, lt = t - t0;
    const swaps = [...POSES.map((_, k) => Math.round(k * POSE_S * FPS)), ...EXPRS.map((_, k) => Math.round((T_POSE + k * EXPR_S) * FPS))];
    const label = close ? EXPRS[i][1] : POSES[i].name;
    CAST.forEach((c, ci) => {
      const lag = ci * 0.08, tt = lt - lag;                       // Kit follows a beat later (overlap)
      const id = idle(t, c.seed);
      const b: Beat = close ? { name: "", expr: EXPRS[i][0] } : POSES[i];
      const k = spring(tt / 0.35);
      const hands = b.hands ? { L: b.hands.L && lerpH(REST.L, b.hands.L, k), R: b.hands.R && lerpH(REST.R, b.hands.R, k) } : undefined;
      const laugh = b.expr === "laugh";
      const opts: FrontOpts = {
        mode: "stand", expr: b.expr, seed: c.seed, look: id.look, tilt: id.tilt + (laugh ? 3 * Math.sin(t * 9) : 0),
        headTilt: id.headTilt + (laugh ? 6 * Math.sin(t * 9) : 0), squash: id.squash + wobble(tt, 0, 0.06, 4),
        blink: b.expr === "shock" ? 0 : blinkAt(f, c.seed, swaps), hands, ...b.o,
      };
      if (b.o?.wave !== undefined) opts.wave = 0.5 + 0.5 * Math.sin(t * 9);
      if (b.o?.mode === "stroll") opts.phase = (t * 1.1) % 1;
      if (b.o?.tilt !== undefined) { opts.tilt = b.o.tilt + id.tilt; opts.headTilt = (b.o.headTilt ?? 0) + 3 * Math.sin(t * 3); }
      const K = close ? 1.25 : 0.9, cx = W / 2 + (ci ? 1 : -1) * (close ? 270 : 250), oy = close ? 420 : 520;
      g.save(); g.translate(cx - 300 * K, oy); g.scale(K, K);
      bodyFront(new Pen(g), c.o, opts);
      g.restore();
      g.fillStyle = "#2a2230"; g.font = "bold 56px sans-serif"; g.textAlign = "center";
      g.fillText(c.name, cx, close ? 1560 : 1560);
    });
    g.fillStyle = "#2a2230"; g.font = "bold 110px sans-serif"; g.textAlign = "center";
    g.fillText(label, W / 2, 300);
    g.font = "44px sans-serif"; g.fillStyle = "#6a6070";
    g.fillText(close ? "EXPRESSIONS" : "POSES", W / 2, 180);
  }, [f, t]);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={W} height={H} />
    </AbsoluteFill>
  );
};
