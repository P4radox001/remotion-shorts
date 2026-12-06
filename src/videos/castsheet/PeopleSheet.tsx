// Character kit sheet (2D canvas, no WebGL), one page per frame:
//   0 hair styles   1 clothing tops + face extras   2 random crowd person(0..15)   3 the same crowd in side view
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Pen, bodyFront, bodySide, Outfit, Expr, HAIR_STYLES, TOPS } from "../bridge/toon";
import { person } from "../bridge/people";

export const PEOPLE_W = 1080, PEOPLE_H = 1920, PEOPLE_FRAMES = 4;
const COLS = 4, CW = PEOPLE_W / COLS, CH = PEOPLE_H / 4, K = 0.43;
const BASE: Outfit = person(3, { glasses: undefined, beard: undefined, freckles: false, cheeks: false, top: "tee", dress: undefined, build: "adult" });
const EXPRS: Expr[] = ["neutral", "grin", "smile", "smug", "laugh", "nervous", "shock", "relief"];

export const PeopleSheet: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.fillStyle = "#eef3f8"; g.fillRect(0, 0, PEOPLE_W, PEOPLE_H);
    const cell = (i: number, label: string, o: Outfit, expr: Expr = "neutral", side = false) => {
      const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH;
      g.save(); g.translate(x + (CW - 600 * K) / 2, y + 6); g.scale(K, K);
      if (side) bodySide(new Pen(g), o, { mode: "stand", expr, seed: i + 1 }); else bodyFront(new Pen(g), o, { mode: "stand", expr, seed: i + 1, facing: 0.15 });
      g.restore();
      g.fillStyle = "#333"; g.font = "bold 22px sans-serif"; g.textAlign = "center"; g.fillText(label, x + CW / 2, y + CH - 12);
    };
    if (f === 0) HAIR_STYLES.forEach((h, i) => cell(i, h, { ...BASE, hairStyle: h, hair: ["#2e2230", "#8a5a34", "#c8963e", "#b0442e"][i % 4] }, EXPRS[i % EXPRS.length]));
    if (f === 1) {
      TOPS.forEach((t, i) => cell(i, t, person(40 + i, { top: t, hairStyle: (["side", "bob", "spiky", "classic", "wavy", "bun", "ponytail", "buzz"] as const)[i], glasses: undefined, beard: undefined, dress: undefined, build: "adult" })));
      const ex: [string, Partial<Outfit>][] = [["round glasses", { glasses: "round" }], ["square glasses", { glasses: "square" }], ["shades", { glasses: "shades" }],
        ["beard", { beard: "#3a2a22" }], ["freckles", { freckles: true }], ["cheeks", { cheeks: true }], ["thick brows", { browK: 1.6 }], ["thin brows", { browK: 0.6 }]];
      ex.forEach(([l, v], i) => cell(8 + i, l, { ...BASE, top: "shirt", glasses: undefined, ...v }, "smile"));
    }
    if (f >= 2) for (let i = 0; i < 16; i++) cell(i, `person(${i})`, person(i), EXPRS[i % EXPRS.length], f === 3);
  }, [f]);
  return <AbsoluteFill><canvas ref={ref} width={PEOPLE_W} height={PEOPLE_H} /></AbsoluteFill>;
};
