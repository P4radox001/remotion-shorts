// Shared bits for the story preview clips: placing toon characters, painted flat backdrops, emu, crown, bathtub, captions.
import { Pen, bodyFront, FrontOpts, Outfit, INK } from "../bridge/toon";

export const W = 1080, H = 1920, FPS = 30;

/** voice line placed at `at` seconds; talk = per-frame mouth openness from scripts/talk_env.py */
export type Line = { at: number; talk: number[]; src: string; th: string };
export const talkOf = (lines: Line[], t: number, who: (i: number) => boolean = () => true) => {
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], k = Math.round((t - l.at) * FPS);
    if (who(i) && k >= 0 && k < l.talk.length) return l.talk[k];
  }
  return 0;
};
export const captionOf = (lines: Line[], t: number) => lines.find((l) => t >= l.at && t < l.at + l.talk.length / FPS + 0.3)?.th ?? "";

/** draw a character with its soles at (x, y) on the canvas, k = canvas px per design unit, mirror = face the other way */
export const char = (g: CanvasRenderingContext2D, o: Outfit, x: number, y: number, k: number, opts: FrontOpts, after?: (p: Pen) => void) => {
  g.save(); g.translate(x, y); g.scale(k, k); g.translate(-300, -975);
  const p = new Pen(g);
  bodyFront(p, o, opts);
  after?.(p);
  g.restore();
};

export const sky = (g: CanvasRenderingContext2D, top: string, bot: string, horizon: number) => {
  const gr = g.createLinearGradient(0, 0, 0, horizon);
  gr.addColorStop(0, top); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, W, horizon + 2);
};
export const ground = (g: CanvasRenderingContext2D, near: string, far: string, horizon: number) => {
  const gr = g.createLinearGradient(0, horizon, 0, H);
  gr.addColorStop(0, far); gr.addColorStop(1, near);
  g.fillStyle = gr; g.fillRect(0, horizon, W, H - horizon);
};
export const cloud = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  const p = new Pen(g);
  for (const [cx, cy, r] of [[-90, 10, 55], [-20, -20, 75], [60, -5, 65], [120, 15, 45], [10, 25, 60]] as const) p.ell(cx, cy, r, r * 0.8, null, 14);
  for (const [cx, cy, r] of [[-90, 10, 55], [-20, -20, 75], [60, -5, 65], [120, 15, 45], [10, 25, 60]] as const) p.ell(cx, cy, r, r * 0.8, "#ffffff", 0);
  g.restore();
};
export const sun = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  const gr = g.createRadialGradient(x, y, r * 0.6, x, y, r * 2.4);
  gr.addColorStop(0, "rgba(255,240,170,0.9)"); gr.addColorStop(1, "rgba(255,240,170,0)");
  g.fillStyle = gr; g.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  new Pen(g).ell(x, y, r, r, "#fff3b0", 10);
};

/** cartoon emu, side view, feet at (x, y), s = scale (1 ~ 330 px tall), dir -1 faces left; phase 0..1 run cycle (null = standing) */
export const emu = (g: CanvasRenderingContext2D, x: number, y: number, s: number, dir: number, phase: number | null, look = 0) => {
  g.save(); g.translate(x, y); g.scale(s * dir, s);   // drawn facing +x; dir -1 mirrors it to face left
  const p = new Pen(g); p.ol = 9;
  const run = phase !== null, a = (phase ?? 0) * Math.PI * 2, bob = run ? 10 * Math.abs(Math.sin(a)) : 0;
  // legs: hip -> knee (bends backward) -> foot
  for (const side of [0, 1]) {
    const ph = a + side * Math.PI, sw = run ? Math.sin(ph) : (side ? 0.15 : -0.15), lift = run ? Math.max(0, Math.cos(ph)) * 40 : 0;
    const hip: [number, number] = [10, -150 - bob], foot: [number, number] = [10 + 70 * sw, -lift], knee: [number, number] = [-18 + 30 * sw, -80 - bob * 0.5 - lift * 0.4];
    const col = side ? "#7b6a55" : "#8f7d66";
    p.line([hip, knee, foot], col, 13);
    p.line([foot, [foot[0] + 30, foot[1] + 2]], col, 9);
    p.line([foot, [foot[0] + 18, foot[1] - 12]], col, 7);
  }
  // shaggy body
  const body: [number, number][] = [];
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2, r = 1 + 0.07 * Math.sin(t * 9);
    body.push([5 + 95 * r * Math.cos(t), -185 - bob + 62 * r * Math.sin(t) - (Math.cos(t) < 0 ? 20 * Math.cos(t) : 0)]);
  }
  p.poly(body, "#6e5d4c", 10);
  p.stroke([[-30, -200 - bob], [10, -180 - bob], [50, -195 - bob]], 5, "#4f4236");
  // neck + head (front at +x)
  const nb: [number, number] = [70, -215 - bob], hd: [number, number] = [105 + 8 * look, -345 - bob];
  p.line([nb, [100, -280 - bob], hd], "#7d93b0", 22);
  p.ell(hd[0], hd[1], 26, 21, "#7d93b0", 9);
  p.poly([[hd[0] + 20, hd[1] - 6], [hd[0] + 52, hd[1] + 2], [hd[0] + 20, hd[1] + 8]], "#d9b26a", 7);
  p.ell(hd[0] + 4, hd[1] - 6, 11, 12, "#ffffff", 5);
  p.dot(hd[0] + 7 + 3 * look, hd[1] - 5, 5.5);
  p.stroke([[hd[0] - 12, hd[1] - 22], [hd[0] - 4, hd[1] - 34], [hd[0] + 4, hd[1] - 22]], 6, "#4f4236");
  g.restore();
};

/** gold crown centred at (x, y) = bottom middle, width w */
export const crown = (p: Pen, x: number, y: number, w: number, tilt = 0) => {
  const h = w * 0.55, pts: [number, number][] = [[-0.5, 0], [-0.5, -0.6], [-0.3, -0.25], [-0.15, -1], [0, -0.35], [0.15, -1], [0.3, -0.25], [0.5, -0.6], [0.5, 0]];
  const r = (tilt * Math.PI) / 180, P = ([u, v]: [number, number]): [number, number] => [x + (u * w) * Math.cos(r) - (v * h) * Math.sin(r), y + (u * w) * Math.sin(r) + (v * h) * Math.cos(r)];
  p.poly(pts.map(P), "#f2c447", 9);
  for (const u of [-0.25, 0, 0.25]) { const [cx, cy] = P([u, -0.15]); p.ell(cx, cy, w * 0.045, w * 0.045, u ? "#d8394a" : "#3a7bd5", 5); }
};

/** bathtub front (drawn over a character's legs), water surface level 0..1 */
export const tub = (g: CanvasRenderingContext2D, x: number, y: number, w: number, water: number, t: number) => {
  const p = new Pen(g), h = w * 0.42;
  // water surface behind the rim
  g.save(); g.fillStyle = "rgba(120,190,235,0.85)";
  const lvl = y - h * (0.55 + 0.5 * water);
  g.beginPath(); g.moveTo(x - w * 0.5, lvl);
  for (let i = 0; i <= 20; i++) g.lineTo(x - w * 0.5 + (w * i) / 20, lvl + 8 * Math.sin(i * 1.3 + t * 9));
  g.lineTo(x + w * 0.5, y - h * 0.4); g.lineTo(x - w * 0.5, y - h * 0.4); g.closePath(); g.fill(); g.restore();
  p.ol = 12;
  p.poly([[x - w * 0.55, y - h], [x + w * 0.55, y - h], [x + w * 0.46, y - h * 0.12], [x - w * 0.46, y - h * 0.12]], "#f4f1ea", 12);
  p.stroke([[x - w * 0.5, y - h * 0.82], [x + w * 0.5, y - h * 0.82]], 7, "#d8d2c4");
  for (const sx of [-0.38, 0.38]) p.ell(x + w * sx, y - h * 0.06, w * 0.05, h * 0.1, "#e2b85a", 8);
};

/** water drops flying up and out from (x, y), t seconds since the splash */
export const splash = (g: CanvasRenderingContext2D, x: number, y: number, t: number) => {
  if (t < 0 || t > 1.2) return;
  const p = new Pen(g); p.ol = 6;
  for (let i = 0; i < 14; i++) {
    const a = -Math.PI / 2 + (i / 13 - 0.5) * 2.4, v = 900 + 300 * ((i * 37) % 5) / 5;
    const dx = Math.cos(a) * v * t, dy = Math.sin(a) * v * t + 1500 * t * t, r = 16 * (1 - t / 1.2) + 4;
    p.ell(x + dx, y + dy, r, r * 1.25, "#9fd3f5", 6);
  }
};

export const caption = (g: CanvasRenderingContext2D, text: string, y = H - 260) => {
  if (!text) return;
  g.font = "bold 66px 'Leelawadee UI', Tahoma, sans-serif"; g.textAlign = "center"; g.lineJoin = "round";
  g.lineWidth = 16; g.strokeStyle = INK; g.strokeText(text, W / 2, y);
  g.fillStyle = "#fff6d8"; g.fillText(text, W / 2, y);
};
export const title = (g: CanvasRenderingContext2D, text: string, sub: string, a: number) => {
  if (a <= 0) return;
  g.save(); g.globalAlpha = Math.min(1, a);
  g.textAlign = "center"; g.lineJoin = "round";
  g.font = "bold 96px 'Leelawadee UI', Tahoma, sans-serif"; g.lineWidth = 20; g.strokeStyle = INK; g.strokeText(text, W / 2, 230);
  g.fillStyle = "#ffd75e"; g.fillText(text, W / 2, 230);
  g.font = "bold 54px 'Leelawadee UI', Tahoma, sans-serif"; g.lineWidth = 12; g.strokeText(sub, W / 2, 315);
  g.fillStyle = "#ffffff"; g.fillText(sub, W / 2, 315);
  g.restore();
};
