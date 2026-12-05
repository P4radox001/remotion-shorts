// Story preview 1: "The Great Emu War" (Australia, 1932). 12 s, 2D canvas: officer brags, emus outrun the soldiers, officer gives up.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { OFFICER, soldier, Expr } from "../bridge/toon";
import { idle, blinkAt, gesture, spring, turnPose, exprTrack, wobble } from "../bridge/life";
import { W, H, FPS, Line, talkOf, captionOf, char, sky, ground, cloud, sun, emu, caption, title } from "./kit";
import E1 from "../../../public/preview/emu_1.json";
import E2 from "../../../public/preview/emu_2.json";
import E3 from "../../../public/preview/emu_3.json";

const LINES: Line[] = [
  { at: 0.3, talk: E1.talk, src: "preview/emu_1.wav", th: "นกอีมู 2 หมื่นตัว? ส่งทหารไปเลย!" },
  { at: 4.6, talk: E2.talk, src: "preview/emu_2.wav", th: "แต่นกอีมูมีแผนของมันเอง" },
  { at: 8.2, talk: E3.talk, src: "preview/emu_3.wav", th: "พวกมัน... เร็วเกินไป" },
];
export const EMU_FRAMES = 12 * FPS;
const HZ = 1150;                                     // horizon
const BOSS = OFFICER;
const EXPR = exprTrack<Expr>([[0, "stern"], [2.6, "grin"], [8.2, "pained"], [10.2, "nervous"]], FPS);
// wide shot: emus streak past, the soldiers whip round after each one
const TURNS: [number, number][] = [[4.9, 0.8], [5.5, -0.8], [6.4, 0.8], [7.2, -0.7]];
const RUNNERS = [4.7, 5.3, 6.2, 7.0, 7.25];          // emu start times (enter right, exit left)

const backdrop = (g: CanvasRenderingContext2D, t: number) => {
  sky(g, "#5aa9e6", "#f7d9a0", HZ);
  sun(g, 860, 300, 70);
  cloud(g, 220 + 6 * t, 420, 0.9); cloud(g, 760 - 4 * t, 610, 0.6);
  ground(g, "#d99a2b", "#efc35a", HZ);
  // wheat rows
  g.strokeStyle = "rgba(160,100,20,0.35)"; g.lineWidth = 4;
  for (let i = 0; i < 26; i++) { const y = HZ + 12 + i * i * 1.3; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
};

export const EmuPreview: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    backdrop(g, t);
    const expr = EXPR.at(t), talk = talkOf(LINES, t, (i) => i !== 1);
    if (t < 4.5 || t >= 8.2) {
      // far emus pecking on the horizon, soldiers waiting in the back
      for (let i = 0; i < 6; i++) emu(g, 120 + i * 170, HZ + 40 + (i % 2) * 25, 0.22, i % 2 ? 1 : -1, null, Math.sin(t * 2 + i));
      for (let i = 0; i < 5; i++) { const id = idle(t, 20 + i); char(g, soldier(i), 160 + i * 190, 1420, 0.42, { mode: "stand", expr: "neutral", blink: blinkAt(f, 20 + i), tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, look: id.look }); }
      // officer close-up: brag + point, later facepalm
      const id = idle(t, 4), pointW = spring((t - 2.7) / 0.5) - spring((t - 4.3) / 0.4), palmW = spring((t - 9.3) / 0.45);
      const hands = t < 8.2 ? gesture("point", Math.max(0, pointW), t) : gesture("facepalm", palmW, t);
      const sweat = t >= 8.2 ? Math.min(1, (t - 8.4) * 2) : 0;
      char(g, BOSS, 540, 2080, 1.6, {
        mode: "stand", expr, talk, blink: blinkAt(f, 4, EXPR.swaps), tilt: id.tilt, headTilt: id.headTilt + wobble(t, 2.6, 6, 3),
        squash: id.squash + wobble(t, 2.6, 0.1, 4), look: t > 8.2 ? -0.4 : id.look, hands, face: { sweat, brow: t < 8.2 ? 0 : -2 },
      });
      // an emu strolls in and stares at the officer
      if (t > 9.4) { const k = Math.min(1, (t - 9.4) / 1.0); emu(g, 1240 - 330 * (1 - (1 - k) ** 3), 1900, 1.25, -1, k < 1 ? (t * 2.2) % 1 : null, k < 1 ? 0 : 0.6); }
      title(g, "สงครามนกอีมู", "ออสเตรเลีย ค.ศ. 1932", (t - 10.3) * 2);
    } else {
      // wide: a row of soldiers, emus streak across the front
      for (let i = 0; i < 5; i++) {
        const id = idle(t, 30 + i), lag = 0.04 * i, tq = turnPose(t - lag, TURNS, "snap");
        char(g, soldier(i), 140 + i * 200, 1560, 0.72, {
          mode: "stand", expr: t < 5.1 ? "neutral" : "shock", blink: 0, facing: tq.body, headFacing: tq.head, look: tq.look, hatLag: tq.hatLag,
          squash: tq.squash + id.squash, tilt: id.tilt * 0.5, face: { sweat: t > 5.4 ? 1 : 0 },
        });
      }
      for (const s of RUNNERS) { const x = 1250 - 1100 * (t - s) * 1.1; if (x > -250 && x < 1300) emu(g, x, 1820, 0.95, -1, ((t - s) * 3.2) % 1); }
      // dust puffs behind the runners
      g.fillStyle = "rgba(240,215,160,0.55)";
      for (const s of RUNNERS) for (let k = 1; k < 5; k++) { const x = 1250 - 1100 * (t - s + k * 0.05) * 1.1 + 160; const r = 30 + 12 * k; if (x > -100 && x < 1300) { g.beginPath(); g.arc(x, 1800 - 10 * k, r, 0, 7); g.fill(); } }
    }
    caption(g, captionOf(LINES, t));
  }, [f, t]);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={W} height={H} />
      {LINES.map((l) => <Sequence key={l.src} from={Math.round(l.at * FPS)}><Audio src={staticFile(l.src)} /></Sequence>)}
    </AbsoluteFill>
  );
};
