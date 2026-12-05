// Character sheet: every outfit and every expression from the bridge toon.ts, drawn flat on one 2D canvas (no WebGL).
import React, { useEffect, useRef, useState } from "react";
import { AbsoluteFill, continueRender, delayRender } from "remotion";
import { Pen, bodyFront, soldier, OFFICER, KID, PARENT, townsfolk, Outfit, Expr } from "../bridge/toon";

const CELL_W = 300, CELL_H = 520, K = 0.5; // toon design canvas is 600x1000
const CAST: [string, Outfit][] = [
  ["soldier 0", soldier(0)], ["soldier 1", soldier(1)], ["soldier 2", soldier(2)], ["soldier 3", soldier(3)],
  ["officer", OFFICER], ["kid", KID], ["parent", PARENT], ["townsfolk 0", townsfolk(0)], ["townsfolk 1", townsfolk(1)],
];
const EXPRS: Expr[] = ["neutral", "stern", "grin", "laugh", "whistle", "nervous", "shock", "relief", "relief_open", "dazed",
  "pained", "smile", "smile_closed", "lick"];
const COLS = 9;
export const SHEET_W = CELL_W * COLS, SHEET_H = CELL_H * 3;

export const CastSheet: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender("cast sheet"));
  useEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, SHEET_W, SHEET_H);
    const cell = (i: number, label: string, o: Outfit, expr: Expr) => {
      const x = (i % COLS) * CELL_W, y = Math.floor(i / COLS) * CELL_H;
      g.save(); g.translate(x, y); g.scale(K, K);
      bodyFront(new Pen(g), o, { mode: "stand", expr });
      g.restore();
      g.fillStyle = "#333"; g.font = "20px sans-serif"; g.textAlign = "center"; g.fillText(label, x + CELL_W / 2, y + CELL_H - 8);
    };
    CAST.forEach(([name, o], i) => cell(i, name, o, "neutral"));
    EXPRS.forEach((e, i) => cell(COLS + i, e, soldier(0), e));
    continueRender(handle);
  }, [handle]);
  return <AbsoluteFill><canvas ref={ref} width={SHEET_W} height={SHEET_H} /></AbsoluteFill>;
};
