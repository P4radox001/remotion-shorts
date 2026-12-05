// Story preview 2: "Eureka!" (Archimedes and the gold crown, Syracuse). 13.5 s, 2D canvas: the king's question,
// thinking, the bath overflows (snap turn + point up), shouting in the street while townsfolk whip round.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { Outfit, SKINS, townsfolk, Pen, Expr } from "../bridge/toon";
import { idle, blinkAt, gesture, spring, turnPose, exprTrack, wobble } from "../bridge/life";
import { W, H, FPS, Line, talkOf, captionOf, char, sky, ground, cloud, crown, tub, splash, caption, title } from "./kit";
import L1 from "../../../public/preview/eur_1.json";
import L2 from "../../../public/preview/eur_2.json";
import L3 from "../../../public/preview/eur_3.json";
import L4 from "../../../public/preview/eur_4.json";

const LINES: Line[] = [
  { at: 0.3, talk: L1.talk, src: "preview/eur_1.wav", th: "อาร์คิมิดีส! มงกุฎข้าเป็นทองแท้มั้ย?" },
  { at: 5.1, talk: L2.talk, src: "preview/eur_2.wav", th: "อืม... ขอคิดก่อนนะ" },
  { at: 8.4, talk: L3.talk, src: "preview/eur_3.wav", th: "ยูเรก้า! ยูเรก้า!" },
  { at: 10.8, talk: L4.talk, src: "preview/eur_4.wav", th: "น้ำบอกความจริงได้!" },
];
export const EUREKA_FRAMES = Math.round(13.5 * FPS);
const ARCH: Outfit = { jacket: "#f4f1ea", pants: "#e9e3d6", boots: "#a0703a", hat: "hair", hair: "#d4d4d4", moustache: "#dcdcdc", dress: "#f4f1ea", skin: SKINS[1] };
const KING: Outfit = { jacket: "#7b3fa0", pants: "#4a2a63", boots: "#a0703a", hat: "hair", hair: "#5a3b2a", moustache: "#5a3b2a", dress: "#7b3fa0", sash: "#f2c447", build: "stout" };
const ARCH_EXPR = exprTrack<Expr>([[0, "neutral"], [5.1, "nervous"], [7.6, "smile_closed"], [8.35, "shock"], [8.9, "grin"], [10.6, "laugh"], [11.0, "grin"]], FPS);

const columns = (g: CanvasRenderingContext2D, xs: number[], top: number, bot: number, w: number) => {
  const p = new Pen(g);
  for (const x of xs) {
    p.poly([[x - w / 2, top], [x + w / 2, top], [x + w / 2, bot], [x - w / 2, bot]], "#f3efe6", 10);
    for (let k = -1; k <= 1; k++) p.stroke([[x + k * w * 0.25, top + 30], [x + k * w * 0.25, bot - 20]], 5, "#d6cfbf");
    p.poly([[x - w * 0.7, top - 40], [x + w * 0.7, top - 40], [x + w * 0.7, top], [x - w * 0.7, top]], "#e9e3d6", 10);
    p.poly([[x - w * 0.65, bot], [x + w * 0.65, bot], [x + w * 0.65, bot + 30], [x - w * 0.65, bot + 30]], "#e9e3d6", 10);
  }
};

export const EurekaPreview: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    const ae = ARCH_EXPR.at(t), ablink = ae === "shock" ? 0 : blinkAt(f, 8, ARCH_EXPR.swaps);
    if (t < 7.6) {
      // palace: sky, sea, columns, marble floor
      sky(g, "#4f9fe0", "#bfe3f7", 1050); cloud(g, 300, 380, 0.8);
      g.fillStyle = "#2f86c8"; g.fillRect(0, 980, W, 90);
      ground(g, "#d9d2c3", "#efeadf", 1060);
      columns(g, [90, 990], 260, 1130, 120);
      const kid = idle(t, 11), aid = idle(t, 8);
      const offerW = Math.max(0, spring((t - 1.0) / 0.5));
      char(g, KING, 320, 1720, 1.0, {
        mode: "stand", expr: t < 4.9 ? "stern" : "neutral", talk: talkOf(LINES, t, (i) => i === 0), blink: blinkAt(f, 11), facing: 0.55,
        tilt: kid.tilt, headTilt: kid.headTilt, squash: kid.squash, look: 0.8, hands: gesture("offer", offerW, t),
      }, (p) => crown(p, 300 + 6 + 120 * offerW, 975 - 470 + 140 * offerW, 120, -8));
      const thinkW = Math.max(0, spring((t - 5.2) / 0.45)), scratch = t > 6.4;
      char(g, ARCH, 780, 1720, 1.0, {
        mode: "stand", expr: ae, talk: talkOf(LINES, t, (i) => i === 1), blink: ablink, facing: -0.5,
        tilt: aid.tilt, headTilt: aid.headTilt + (scratch ? 5 : 0), squash: aid.squash, look: t < 5.1 ? -0.9 : 0.5,
        hands: scratch ? gesture("scratch", Math.max(0, spring((t - 6.4) / 0.4)), t) : gesture("chin", thinkW, t), face: { brow: t > 5.1 ? 3 : 0 },
      });
    } else if (t < 10.6) {
      // bath: tiled wall, close-up, water rises, splash, snap turn + point up
      g.fillStyle = "#cfe8e4"; g.fillRect(0, 0, W, H);
      g.strokeStyle = "#b4d6d1"; g.lineWidth = 4;
      for (let y = 60; y < H; y += 120) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
      for (let x = 60; x < W; x += 120) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      const tp = turnPose(t, [[6.9, -0.7], [8.35, 0]], "snap"), id = idle(t, 8);
      const up = Math.max(0, spring((t - 8.6) / 0.45));
      char(g, ARCH, 540, 2150, 1.55, {
        mode: "stand", expr: ae, talk: talkOf(LINES, t, (i) => i === 2), blink: ablink, facing: tp.body, headFacing: tp.head, look: tp.look,
        hatLag: tp.hatLag, squash: tp.squash + id.squash, headTilt: id.headTilt, hands: gesture("point_up", up, t), face: { brow: t > 8.35 ? -3 : 0 },
      });
      const water = Math.min(1, Math.max(0, (t - 7.6) / 0.75));
      tub(g, 540, 1900, 980, water, t);
      splash(g, 540, 1600, t - 8.35);
    } else {
      // street: townsfolk whip round to stare, Archimedes shouting, blushing
      sky(g, "#5aa9e6", "#cdeaf8", 1000); cloud(g, 780, 330, 0.7);
      const p = new Pen(g);
      for (const [x, w, h, c] of [[0, 330, 520, "#f1e7d3"], [310, 300, 640, "#ead9bd"], [590, 260, 470, "#f4ecdc"], [830, 280, 580, "#e8d6b8"]] as const) {
        p.poly([[x, 1000 - h], [x + w, 1000 - h], [x + w, 1000], [x, 1000]], c, 10);
        p.poly([[x + w * 0.35, 1000 - 170], [x + w * 0.65, 1000 - 170], [x + w * 0.65, 1000], [x + w * 0.35, 1000]], "#7a5236", 8);
      }
      ground(g, "#c9b48f", "#e3d3b0", 1000);
      for (let i = 0; i < 3; i++) {
        const keys: [number, number][] = [[10.9 + 0.12 * i, i === 2 ? -0.8 : 0.8]], tp = turnPose(t, keys, "snap"), id = idle(t, 40 + i);
        char(g, townsfolk(i * 2 + (i === 1 ? 1 : 0)), [190, 540, 900][i], 1330, 0.6, {
          mode: "stand", expr: t > 11.0 ? "shock" : "neutral", blink: t > 11 ? 0 : blinkAt(f, 40 + i), facing: tp.body, headFacing: tp.head, look: tp.look,
          hatLag: tp.hatLag, squash: tp.squash + id.squash, tilt: id.tilt,
        });
      }
      const id = idle(t, 8), wave = Math.max(0, spring((t - 10.7) / 0.4));
      char(g, ARCH, 540, 2000, 1.25, {
        mode: "stand", expr: ae, talk: talkOf(LINES, t, (i) => i === 3), blink: ablink, tilt: id.tilt + 3 * Math.sin(t * 7),
        headTilt: id.headTilt + wobble(t, 10.6, 8, 3), squash: id.squash + wobble(t, 10.6, 0.15, 4), hands: gesture("hands_up", wave, t), face: { blush: 1 },
      });
      title(g, "ยูเรก้า!", "อาร์คิมิดีส กับมงกุฎทองคำ", (t - 12.3) * 2);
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
