// 10.5 s motion test in the "narrated explainer" format (see docs/motion-analysis.md): off-screen narrator,
// expression snaps on keywords, slow camera pushes, smug cocked brow + wink, thought cards, a startle beat
// (anticipation, hop, rings, shake, flash), cross-dissolves, pop-word captions. Our own character, topic and set.
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { Outfit, SKINS, Pen, Expr, INK, FrontOpts } from "../bridge/toon";
import { idle, blinkAt, gesture, spring, exprTrack, wobble, push, shake, jolt } from "../bridge/life";
import { W, H, FPS, char } from "./kit";

export const MOTION_FRAMES = Math.round(10.5 * FPS);
export const HERO: Outfit = { jacket: "#e0703a", pants: "#3b3f52", boots: "#4a3426", hat: "hair", hair: "#2a2230", skin: SKINS[1] };
// narration word times (SAPI word events rescaled onto the measured speech segments)
const WORDS: [number, string][] = [[0.1, "You"], [0.24, "walk"], [0.5, "into"], [0.73, "a"], [0.83, "room..."], [1.53, "and"], [1.69, "forget"], [2.06, "why."],
  [3.2, "Blame"], [3.48, "the"], [3.58, "door."], [4.77, "Your"], [4.99, "brain"], [5.34, "files"], [5.77, "memories"], [6.25, "by"], [6.46, "room."],
  [7.63, "So"], [7.99, "a"], [8.05, "doorway..."], [8.9, "hits"], [9.17, "reset!"]];
export const SHOTS = [0, 3.0, 4.6, 7.5];                     // shot starts
export const XF = 6 / FPS;                                    // dissolve length into shots 2 and 4
export const HIT = 8.9;
export const EXPR = exprTrack<Expr>([[0, "smile"], [1.69, "nervous"], [3.0, "smug"], [4.6, "neutral"], [6.46, "smile_closed"], [7.5, "smile"], [HIT, "shock"], [9.6, "dazed"]], FPS);

// ---------- light (docs: one light direction, warm light / cool shadow, no crushed blacks, bloom only on emitters) ----------
const SHADE = "rgba(34,38,104,", RIM = "rgb(255,226,170)";
const layers: HTMLCanvasElement[] = [];
const layer = (i: number) => {
  if (!layers[i]) { layers[i] = document.createElement("canvas"); layers[i].width = W; layers[i].height = H; }
  const c = layers[i].getContext("2d")!;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.globalAlpha = 1; c.clearRect(0, 0, W, H);
  return c;
};
/** char() lit by a lamp at (lx, ly): its own silhouette as a floor shadow leaning away from the lamp, cool shade on the side away
 *  from the light, soft warm wash on the lit side. The character drawing itself is untouched. */
const litChar = (g: CanvasRenderingContext2D, o: Outfit, x: number, y: number, k: number, opts: FrontOpts, lx: number, ly: number) => {
  const m = g.getTransform(), sc = Math.hypot(m.a, m.b) * k;
  const L = m.transformPoint(new DOMPoint(lx, ly)), Hd = m.transformPoint(new DOMPoint(x, y - 720 * k)), F = m.transformPoint(new DOMPoint(x, y));
  const len = Math.hypot(L.x - Hd.x, L.y - Hd.y) || 1, ux = (L.x - Hd.x) / len, uy = (L.y - Hd.y) / len;
  const A = layer(0); A.setTransform(m); char(A, o, x, y, k, opts); A.setTransform(1, 0, 0, 1, 0, 0);
  // cast shadow: the figure's own silhouette laid flat on the floor from the soles, leaning away from the lamp
  const C = layer(2); C.drawImage(A.canvas, 0, 0);
  C.globalCompositeOperation = "source-in"; C.fillStyle = SHADE + "1)"; C.fillRect(0, 0, W, H);
  const sy = 0.3, shx = Math.max(-1.1, Math.min(1.1, (F.x - L.x) / 380));
  g.save(); g.setTransform(1, 0, -shx * sy, -sy, shx * sy * F.y, F.y * (1 + sy));
  g.globalAlpha = 0.42; g.filter = `blur(${Math.max(1, 3 * sc)}px)`; g.drawImage(C.canvas, 0, 0); g.restore();
  // warm light wash on the side facing the lamp (soft, additive, kept inside the figure)
  const B = layer(1), wr = 330 * sc, wx = Hd.x + ux * 120 * sc, wy = Hd.y + uy * 120 * sc;
  const wash = B.createRadialGradient(wx, wy, 0, wx, wy, wr);
  wash.addColorStop(0, RIM); wash.addColorStop(1, "rgba(255,226,170,0)");
  B.fillStyle = wash; B.fillRect(0, 0, W, H);
  B.globalCompositeOperation = "destination-in"; B.drawImage(A.canvas, 0, 0);
  // shade: fades in from the light side of the head to the far side of the body
  A.globalCompositeOperation = "source-atop";
  const sh = A.createLinearGradient(Hd.x + ux * 260 * sc, Hd.y + uy * 260 * sc, Hd.x - ux * 760 * sc, Hd.y - uy * 760 * sc);
  sh.addColorStop(0, SHADE + "0)"); sh.addColorStop(0.35, SHADE + "0.12)"); sh.addColorStop(1, SHADE + "0.5)");
  A.fillStyle = sh; A.fillRect(0, 0, W, H);
  A.globalCompositeOperation = "lighter"; A.globalAlpha = 0.16; A.drawImage(B.canvas, 0, 0);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(A.canvas, 0, 0); g.restore();
};
const hsh = (n: number) => { const s = Math.sin(n * 91.7 + 13.1) * 43758.5; return s - Math.floor(s); };
/** dust motes drifting in the lamp's cone (additive, like the light catching them) */
const dust = (g: CanvasRenderingContext2D, lx: number, t: number) => {
  g.save(); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const y = 160 + ((hsh(i) * 1500 + t * (14 + 22 * hsh(i + 50))) % 1500);
    const half = 30 + ((y - 125) / 1625) * 490, x = lx + (hsh(i + 9) * 2 - 1) * half * 0.85 + 10 * Math.sin(t * 0.7 + i);
    const a = 0.5 * (1 - y / 1750) * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7));
    g.fillStyle = `rgba(255,232,180,${a})`; g.beginPath(); g.arc(x, y, 2 + 3 * hsh(i + 3), 0, 7); g.fill();
  }
  g.restore();
};

// ---------- set pieces ----------
const room = (g: CanvasRenderingContext2D, door: number | null) => {
  let gr = g.createLinearGradient(0, 0, 0, 1250); gr.addColorStop(0, "#3a2e38"); gr.addColorStop(1, "#5e4434");
  g.fillStyle = gr; g.fillRect(0, 0, W, 1260);
  g.fillStyle = "#4d3528"; g.fillRect(0, 980, W, 280);                     // wainscot
  g.strokeStyle = "#35262a"; g.lineWidth = 6; for (let x = 60; x < W; x += 160) { g.strokeRect(x, 1010, 120, 210); }
  gr = g.createLinearGradient(0, 1250, 0, H); gr.addColorStop(0, "#5c3c28"); gr.addColorStop(1, "#3a2a30");
  g.fillStyle = gr; g.fillRect(0, 1250, W, H - 1250);
  gr = g.createLinearGradient(0, 1255, 0, 900); gr.addColorStop(0, SHADE + "0.32)"); gr.addColorStop(1, SHADE + "0)");  // wall darker at its foot
  g.fillStyle = gr; g.fillRect(0, 900, W, 355);
  gr = g.createLinearGradient(0, 1250, 0, 1380); gr.addColorStop(0, SHADE + "0.35)"); gr.addColorStop(1, SHADE + "0)");   // floor darker at the wall
  g.fillStyle = gr; g.fillRect(0, 1250, W, 130);
  const p = new Pen(g);
  for (let i = 5; i >= 0; i--) p.ell(540, 1620, 120 + 95 * i, 40 + 30 * i, i % 2 ? "#9c6a3c" : "#c99a62", i === 5 ? 8 : 0);
  if (door !== null) {
    const x = door, w = 380, top = 640, bot = 1290;
    const glow = g.createRadialGradient(x, bot - 200, 40, x, bot - 200, 520);
    glow.addColorStop(0, "#ffe2a8"); glow.addColorStop(1, "#d98f4a");
    p.poly([[x - w / 2, top], [x + w / 2, top], [x + w / 2, bot], [x - w / 2, bot]], null, 0);
    g.fillStyle = glow; g.fill();
    p.poly([[x - w / 2 - 34, top - 34], [x + w / 2 + 34, top - 34], [x + w / 2 + 34, bot], [x + w / 2, bot], [x + w / 2, top], [x - w / 2, top], [x - w / 2, bot], [x - w / 2 - 34, bot]], "#6a4428", 9);
    g.fillStyle = "rgba(255,220,150,0.18)"; g.beginPath(); g.moveTo(x - w / 2, bot); g.lineTo(x + w / 2, bot); g.lineTo(x + w / 2 + 160, H); g.lineTo(x - w / 2 - 160, H); g.fill();
    const halo = g.createRadialGradient(x, bot - 300, 150, x, bot - 300, 620);                    // the doorway is a light source: bloom
    halo.addColorStop(0, "rgba(255,200,120,0.28)"); halo.addColorStop(1, "rgba(255,200,120,0)");
    g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = halo; g.fillRect(x - 640, bot - 940, 1280, 1280); g.restore();
  }
};
const lamp = (g: CanvasRenderingContext2D, x: number, flick: number) => {
  g.strokeStyle = "#140d0a"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 110); g.stroke();
  const cone = g.createLinearGradient(0, 120, 0, 1700);
  cone.addColorStop(0, `rgba(255,226,160,${0.34 * flick})`); cone.addColorStop(1, "rgba(255,226,160,0)");
  g.fillStyle = cone; g.beginPath(); g.moveTo(x - 30, 125); g.lineTo(x + 30, 125); g.lineTo(x + 520, 1750); g.lineTo(x - 520, 1750); g.fill();
  const b = g.createRadialGradient(x, 130, 5, x, 130, 160); b.addColorStop(0, `rgba(255,240,190,${flick})`); b.addColorStop(1, "rgba(255,240,190,0)");
  g.fillStyle = b; g.fillRect(x - 170, 0, 340, 300);
  new Pen(g).ell(x, 132, 22, 26, "#fff4cf", 6);
  const pool = g.createRadialGradient(x, 1640, 20, x, 1640, 560);                                 // warm pool on the floor
  pool.addColorStop(0, `rgba(255,205,140,${0.22 * flick})`); pool.addColorStop(1, "rgba(255,205,140,0)");
  g.save(); g.globalCompositeOperation = "lighter"; g.translate(x, 1640); g.scale(1, 0.32); g.translate(-x, -1640);
  g.fillStyle = pool; g.fillRect(x - 560, 1080, 1120, 1120); g.restore();
};
const vignette = (g: CanvasRenderingContext2D) => {
  const v = g.createRadialGradient(W / 2, H * 0.48, 420, W / 2, H * 0.5, 1250);
  v.addColorStop(0, "rgba(14,12,34,0)"); v.addColorStop(1, "rgba(14,12,34,0.62)");
  g.fillStyle = v; g.fillRect(0, 0, W, H);
};
/** little paper card with a simple icon: 0 key, 1 milk, 2 phone */
export const card = (g: CanvasRenderingContext2D, x: number, y: number, s: number, kind: number, rot: number, alpha = 1) => {
  if (s <= 0.01 || alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const p = new Pen(g); p.ol = 7;
  p.poly([[-70, -80], [70, -80], [70, 80], [-70, 80]], "#f3e6c8", 7);
  if (kind === 0) { p.ell(-25, 0, 22, 22, null, 9); p.stroke([[-3, 0], [45, 0], [45, 16]], 9); p.stroke([[30, 0], [30, 14]], 9); }
  if (kind === 1) { p.poly([[-25, -20], [25, -20], [25, 50], [-25, 50]], "#ffffff", 7); p.poly([[-25, -20], [0, -45], [25, -20]], "#4a8fd8", 7); p.ell(0, 15, 12, 12, "#4a8fd8", 0); }
  if (kind === 2) { p.poly([[-24, -45], [24, -45], [24, 45], [-24, 45]], "#2b2b33", 7); p.poly([[-16, -33], [16, -33], [16, 28], [-16, 28]], "#8fd0ff", 0); }
  g.restore();
};
export const rings = (g: CanvasRenderingContext2D, x: number, y: number, t: number) => {
  if (t < 0 || t > 0.7) return;
  for (let i = 0; i < 3; i++) {
    const k = t * 1.6 - i * 0.18; if (k <= 0 || k > 1) continue;
    g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`; g.lineWidth = 14 * (1 - k) + 3;
    g.beginPath(); g.arc(x, y, 120 + 520 * k, Math.PI * 0.95, Math.PI * 2.05); g.stroke();
  }
};
export const popWord = (g: CanvasRenderingContext2D, t: number) => {
  let cur: [number, string] | null = null;
  for (const w of WORDS) if (t >= w[0]) cur = w;
  if (!cur || t > cur[0] + 1.2) return;
  const s = 1 + 0.28 * Math.exp(-16 * (t - cur[0])) * Math.cos(20 * (t - cur[0]));
  g.save(); g.translate(W / 2, 1330); g.scale(s, s);
  g.font = "900 104px 'Arial Black', 'Segoe UI', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = 20; g.strokeStyle = INK; g.strokeText(cur[1], 0, 0); g.fillStyle = "#ffffff"; g.fillText(cur[1], 0, 0);
  g.restore();
};

// ---------- shots ----------
const shot = (g: CanvasRenderingContext2D, s: number, t: number, f: number) => {
  const e = EXPR.at(t), blink = e === "shock" || e === "dazed" ? 0 : blinkAt(f, 2, EXPR.swaps), id = idle(t, 2);
  g.save();
  if (s === 0) {
    // wide: walks in, stops, forgets
    const z = push(t, 0, 3, 1, 1.1); g.translate(W / 2, 1100); g.scale(z, z); g.translate(-W / 2, -1100);
    room(g, null); lamp(g, 540, 1); dust(g, 540, t);
    const walk = Math.min(1, t / 1.25), x = 180 + 360 * (1 - (1 - walk) ** 2), confused = spring((t - 1.69) / 0.45);
    litChar(g, HERO, x, 1640, 1.05, {
      mode: walk < 1 ? "stroll" : "stand", phase: (t * 1.6) % 1, expr: e, blink, facing: walk < 1 ? 0.5 : 0.5 * (1 - confused),
      look: t < 1.69 ? 0.6 : -0.7, headTilt: id.headTilt + 9 * confused, tilt: walk < 1 ? 0 : id.tilt, squash: id.squash, face: { browLR: [5 * confused, 0] },
    }, 540, 132);
  } else if (s === 1) {
    // close-up: smug, cocked brow, wink on "door"
    const z = push(t, 3, 4.6, 1, 1.07); g.translate(W / 2, 700); g.scale(z, z); g.translate(-W / 2, -700);
    room(g, null); lamp(g, 760, 1); dust(g, 760, t);
    const tiltIn = spring((t - 3.15) / 0.5), wink = t > 3.72 && t < 4.08 ? -1 : undefined;
    litChar(g, HERO, 520, 2330, 2.45, {
      mode: "stand", expr: e, blink: wink ? 0 : blink, look: 0.75, headTilt: -7 * tiltIn + id.headTilt * 0.5, squash: id.squash + wobble(t, 3.72, 0.05, 5),
      face: { browLR: [0, 7 * tiltIn], wink },
    }, 760, 132);
  } else if (s === 2) {
    // thinking next to the doorway, memory cards pop in
    const z = push(t, 4.6, 7.5, 1, 1.05); g.translate(W / 2 - 40 * (t - 4.6) / 2.9, 1000); g.scale(z, z); g.translate(-W / 2, -1000);
    room(g, 790); lamp(g, 430, 1); dust(g, 430, t);
    litChar(g, HERO, 400, 1640, 1.08, {
      mode: "stand", expr: e, blink, facing: 0.35, look: 0.7, headTilt: id.headTilt + 5, tilt: id.tilt, squash: id.squash,
      hands: gesture("chin", Math.max(0, spring((t - 4.8) / 0.45)), t),
    }, 430, 132);
    [5.34, 5.77, 6.25].forEach((tc, i) => card(g, 560 + i * 150, 560 - (i % 2) * 70, spring((t - tc) / 0.35) * 0.9, i, (i - 1) * 0.12 + 0.03 * Math.sin(t * 3 + i)));
  } else {
    // in the doorway: the startle
    const [sx, sy] = shake(t, HIT, 34), z = push(t, 7.5, HIT, 1, 1.12) + 0.03 * Math.exp(-6 * Math.max(0, t - HIT)) * (t > HIT ? 1 : 0);
    g.translate(W / 2 + sx, 1000 + sy); g.scale(z, z); g.translate(-W / 2, -1000);
    const flick = t > HIT && t < HIT + 0.35 ? 0.5 + 0.5 * Math.round(Math.sin(t * 90) * 0.5 + 0.5) : 1;
    room(g, 540); lamp(g, 540, flick); dust(g, 540, t);
    const j = jolt(t, HIT), startled = t > HIT && t < 9.6, dazed = t >= 9.6;
    const hands = startled ? gesture("hands_up", Math.max(0, spring((t - HIT) / 0.25)), t) : dazed ? gesture("limp", Math.min(1, (t - 9.6) / 0.3), t) : undefined;
    litChar(g, HERO, 540, 1660 + j.hop * 1.1, 1.1, {
      mode: "stand", expr: e, blink, look: dazed ? 0 : 0.2, headTilt: dazed ? 8 * Math.sin((t - 9.6) * 3) : id.headTilt, tilt: dazed ? 3 * Math.sin((t - 9.6) * 3 + 1) : id.tilt,
      squash: id.squash + j.squash, hands, face: { sweat: dazed ? 1 : 0 },
    }, 540, 132);
    // the memory cards hover, then blow away on the hit
    for (let i = 0; i < 3; i++) {
      const k = Math.max(0, t - HIT), a = (-0.5 + i * 0.5) * 1.6 - Math.PI / 2;
      const x = 390 + i * 150 + Math.cos(a) * 1400 * k * k * 2 + (k ? 0 : 6 * Math.sin(t * 2 + i));
      const y = 520 - (i % 2) * 60 + Math.sin(a) * 900 * k + 2600 * k * k;
      card(g, x, y, 0.75, i, (i - 1) * 0.12 + k * (i - 1) * 9, k > 0.6 ? 0 : 1);
    }
    rings(g, 540, 640, t - HIT);
  }
  vignette(g);
  g.restore();
  if (s === 3 && t > HIT && t < HIT + 0.3) { g.fillStyle = `rgba(255,250,235,${0.65 * (1 - (t - HIT) / 0.3)})`; g.fillRect(0, 0, W, H); }
};

export const MotionDemo: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const ref = useRef<HTMLCanvasElement>(null), off = useRef<HTMLCanvasElement | null>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    let s = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i]) s = i;
    const dissolve = (s === 1 || s === 3) && t < SHOTS[s] + XF;
    shot(g, dissolve ? s - 1 : s, t, f);
    if (dissolve) {
      if (!off.current) { off.current = document.createElement("canvas"); off.current.width = W; off.current.height = H; }
      const o = off.current.getContext("2d")!;
      o.clearRect(0, 0, W, H); shot(o, s, t, f);
      g.save(); g.globalAlpha = (t - SHOTS[s]) / XF; g.drawImage(off.current, 0, 0); g.restore();
    }
    popWord(g, t);
  }, [f, t]);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={W} height={H} />
      <Audio src={staticFile("motion/voice.wav")} />
    </AbsoluteFill>
  );
};
