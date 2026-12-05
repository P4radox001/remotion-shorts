// Turn order comparison, three rows playing at once: (1) a look: eyes -> head -> body, (2) body turned first:
// body -> head -> hat, (3) startled snap: all together, the head overshoots harder. 2D canvas, no WebGL.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, soldier, Expr } from "../bridge/toon";
import { idle, blinkAt, turnPose, TurnStyle } from "../bridge/life";

export const ORDER_W = 1080, ORDER_H = 1920, ORDER_FRAMES = 240;
const FPS = 30, K = 0.56, RH = 640, WHO = soldier(0);
// turn right at 0.6 s, back at 2.6 s, every 4 s
const KEYS: [number, number][] = [[0.6, 0.8], [2.6, 0], [4.6, 0.8], [6.6, 0]];
const since = (t: number) => Math.min(...KEYS.map(([s]) => (t >= s ? t - s : 99)));

const ROWS: { label: string; style: TurnStyle; expr: (t: number) => Expr }[] = [
  { label: "1. Look: eyes > head > body", style: "look", expr: () => "neutral" },
  { label: "2. Body first: body > head > hat", style: "carried", expr: () => "smile" },
  { label: "3. Startled: snap, head overshoots", style: "snap", expr: (t) => (since(t) < 1.2 ? "shock" : "nervous") },
];

export const OrderDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, ORDER_W, ORDER_H);
    ROWS.forEach((row, i) => {
      const y = i * RH, p = { ...turnPose(t, KEYS, row.style), expr: row.expr(t) }, id = idle(t, 7 + i);
      g.strokeStyle = "#c9d3de"; g.strokeRect(0.5, y + 0.5, ORDER_W - 1, RH - 1);
      g.save(); g.translate(120, y + 40); g.scale(K, K);
      bodyFront(new Pen(g), WHO, { mode: "stand", facing: p.body, headFacing: p.head, look: p.look, hatLag: p.hatLag, squash: p.squash + id.squash,
        expr: p.expr, blink: p.expr === "shock" ? 0 : blinkAt(f, 7 + i), turnDepth: 1, tilt: id.tilt * 0.5, headTilt: id.headTilt * 0.5 });
      g.restore();
      g.fillStyle = "#333"; g.font = "bold 40px sans-serif"; g.textAlign = "left";
      g.fillText(row.label, 470, y + RH / 2 - 10);
      g.font = "30px sans-serif"; g.fillStyle = "#667";
      g.fillText(`body ${p.body.toFixed(2)}   head ${p.head.toFixed(2)}`, 470, y + RH / 2 + 40);
    });
  }, [f, t]);
  return <AbsoluteFill><canvas ref={ref} width={ORDER_W} height={ORDER_H} /></AbsoluteFill>;
};
