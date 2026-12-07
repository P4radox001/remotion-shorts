// Our own flat 2D cartoon cast (riflemen, officer, townsfolk, kid, parent) + 2D effects, drawn on a canvas.
// Construction v2 (characters.md, our own cast): superellipse heads (pointed crown 1.75 / full jaw 2.3, chin taper,
// seeded side bulge + tilt), bean torsos, single-stroke limbs with ink-dot hands, a thick-thin plum outline weighted
// away from the light, soft painted crescents, deadpan lidded eyes, no blush, no catchlights.
// Design space 600 x 1000 units (soles at y = 975); the canvas transform scales it.
export const INK = "#271c22";   // brown-black, less purple (reference ink reads ~#2a1f27)
export const SKIN = "#ffe2c2";
const WHITE = "#ffffff";
const MOUTH = "#5a1e28";
const TONGUE = "#e86e78";
type C3 = [number, number, number];
const SH_SKIN: C3 = [0.96, 0.86, 0.84]; // measured shadow/lit ratio on skin heads
const SH_WHITE: C3 = [0.92, 0.9, 0.96];  // white heads: lavender crescent (ricks face style)
const SH_CLOTH: C3 = [0.64, 0.66, 0.74]; // torsos: lit side -> far side ~0.65
const SH_FELT: C3 = [0.62, 0.62, 0.7];

export type Build = "adult" | "stout" | "kid";
export type Outfit = {
  jacket: string; pants: string; boots: string; hat?: string | null; belt?: string | null; buttons?: string; rifle?: boolean;
  sash?: string; sword?: boolean; moustache?: string; skin?: string; head?: number; cap?: string; hair?: string; dress?: string;
  build?: Build;
  /** stick-arm colour (default: jacket mixed with ink) and width in u (default 5.2) */
  arms?: string; armW?: number; armOut?: number;   // armOut: elbow gap from the torso in u (default 4; < 0 hugs the body)
  /** opt-in looks (defaults keep the bridge cast unchanged): face-feature scale, a scarf colour, a chest pocket, and
   *  body proportions in head-heights (torso, legs), torso width and pear-ness (egg) */
  faceK?: number; scarf?: string; pocket?: boolean;
  /** volume shading strength for the ricks cast (default 1, 0 = the old crescent look) */
  vol?: number;
  /** ricks-face brow shape (default "ricks": low, short, close over the eye; "brush" = the older high arch) */
  browStyle?: BrowStyle;
  /** inked-tube limbs: dark outline with a lighter core (arm / leg core colours), and mitten hands with a thumb */
  limbs?: { arm: string; leg: string }; body?: { torso?: number; legs?: number; tw?: number; egg?: number };
  /** character kit (opt-in): hair style (with hat "hair"), clothing top drawn on the jacket (+ accent colour), face
   *  extras and brow thickness */
  hairStyle?: HairStyle; top?: Top; topCol?: string;
  glasses?: "round" | "square" | "shades"; beard?: string; freckles?: boolean; cheeks?: boolean; browK?: number;
  /** body + head outline width multiplier (reference measures 5% of head width; default 1 = 5u) */
  inkK?: number;
  /** suit tie colour; a mask worn over the whole head (front view) */
  tie?: string; mask?: "clown";
  /** suit pocket square colour; head height multiplier (1.15 = egg head) */
  square?: string; headTall?: number;
  /** comb lines on the hair cap; a print on the top (colour patternCol) */
  hairLines?: boolean; pattern?: "dots" | "stripes"; patternCol?: string;
  /** wrap skirt (sarong) from the waist, worn under the top */
  skirt?: string;
  /** leg width in u (default 5.8) */
  legW?: number;
  /** face style: "dots" = small solid-dot eyes, two-line sleepy eyes, tiny mouth, thin face lines; matte = no gloss shine */
  faceStyle?: "dots" | "waltz" | "ricks"; matte?: boolean; lightStyle?: "ricks"; sideHair?: boolean; shiny?: boolean;
};
export type BrowStyle = "ricks" | "brush" | "bold" | "thin" | "bushy" | "bean" | "angular";
export type HairStyle ="classic" | "buzz" | "side" | "spiky" | "curly" | "afro" | "bob" | "long" | "ponytail" | "bun" | "pigtails" | "wavy" | "mohawk" | "bald"
  | "quiff" | "middle" | "slick" | "bowl";
export const HAIR_STYLES: HairStyle[] = ["classic", "buzz", "side", "spiky", "curly", "afro", "bob", "long", "ponytail", "bun", "pigtails", "wavy", "mohawk", "bald",
  "quiff", "middle", "slick", "bowl"];
export type Top = "shirt" | "tee" | "hoodie" | "suit" | "sweater" | "apron" | "school" | "doctor" | "sabai";   // sabai: opt-in, not in TOPS
export const TOPS: Top[] = ["shirt", "tee", "hoodie", "suit", "sweater", "apron", "school", "doctor"];
type P2 = [number, number];

const rad = (d: number) => (d * Math.PI) / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
export const mul = (c: string, m: C3) => {
  const n = parseInt(c.slice(1), 16);
  const ch = (v: number, k: number) => Math.min(255, Math.round(v * k)).toString(16).padStart(2, "0");
  return `#${ch((n >> 16) & 255, m[0])}${ch((n >> 8) & 255, m[1])}${ch(n & 255, m[2])}`;
};
export const shade = (c: string, k: number) => mul(c, [k, k, k]);
export const mix = (a: string, b: string, t: number) => {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((A >> s) & 255) * (1 - t) + ((B >> s) & 255) * t).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};
/** deterministic per-character random in [0, 1) */
const rnd = (seed: number, k: number) => { const x = Math.sin(seed * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const rotPts = (pts: P2[], a: number, cx: number, cy: number): P2[] =>
  pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
const rotAbout = (q: P2, a: number, c: P2): P2 => rotPts([q], a, c[0], c[1])[0];
const lerp2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** smooth curve from a through (near) k to b, as a polyline */
const curve = (a: P2, k: P2, b: P2, n = 10): P2[] => {
  const c: P2 = [2 * k[0] - (a[0] + b[0]) / 2, 2 * k[1] - (a[1] + b[1]) / 2], out: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, s = 1 - t;
    out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * b[0], s * s * a[1] + 2 * s * t * c[1] + t * t * b[1]]);
  }
  return out;
};

export const RIFLEMAN: Outfit = { jacket: "#357650", pants: "#3d4440", boots: INK, hat: "shako", belt: "#f1efe6", buttons: "#d9dde0", rifle: true };
export const OFFICER: Outfit = { ...RIFLEMAN, hat: "shako_tall", buttons: "#e8c45a", sash: "#c0353a", sword: true, moustache: "#4a3020", rifle: false, belt: null, build: "stout" };
export const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "cap", cap: "#e2453c", build: "kid" };
export const PARENT: Outfit = { jacket: "#7b5ac9", pants: "#3b3f52", boots: "#5a3b2a", hat: "hair", hair: "#5a3b2a" };
export const SKINS = [SKIN, "#f5c9a0", "#ecd0b6", "#c99067"];

export const soldier = (v = 0, extra: Partial<Outfit> = {}): Outfit => {
  const o: Outfit = { ...RIFLEMAN, skin: SKINS[v % 4] };
  if (v % 4 === 1) o.moustache = "#4a3426";
  if (v % 4 === 3) o.moustache = "#2a201a";
  return { ...o, ...extra };
};

export const townsfolk = (v = 0): Outfit => {
  const coats = ["#3f6fb5", "#8c3b4a", "#5d7a3a", "#b5653f", "#2f5f6a", "#7b5ac9"];
  const o: Outfit = { jacket: coats[v % 6], pants: "#3b3f52", boots: "#4a3426", skin: SKINS[v % 4] };
  return v % 2 ? { ...o, hat: "bonnet", dress: ["#d9a441", "#c25a7a", "#5a8fc2"][v % 3] } : { ...o, hat: "tophat" };
};

export class Pen {
  g: CanvasRenderingContext2D;
  ol = 12;
  /** glossy sheen strength (0 = matte, as before; ~0.6 = shiny like a lit 3D body). Global so every card picks it up. */
  static gloss = 0;
  /** volume shading (opt-in, 0..1): full-form gradients instead of edge crescents (lit plateau, core shadow, bounce
   *  light at the far rim) so flat drawings read as round 3D bodies */
  static vol = 0;
  /** [angle, cx, cy] rotation about (cx, cy), optional post-translation [.., dx, dy] */
  rot: number[] | null = null;
  /** optional bend applied before rot (clothing wrapped round the torso); paths are subdivided while it is on */
  warp: ((x: number, y: number) => P2) | null = null;
  constructor(g: CanvasRenderingContext2D) { this.g = g; }
  P(x: number, y: number): P2 {
    if (this.warp) [x, y] = this.warp(x, y);
    if (!this.rot) return [x, y];
    const r = this.rot, a = r[0], cx = r[1], cy = r[2], dx = r.length > 3 ? r[3] : 0, dy = r.length > 4 ? r[4] : 0, c = Math.cos(a), s = Math.sin(a);
    return [cx + (x - cx) * c - (y - cy) * s + dx, cy + (x - cx) * s + (y - cy) * c + dy];
  }
  path(pts: P2[], close: boolean) {
    const g = this.g;
    g.beginPath();
    if (this.warp && pts.length > 1) {   // subdivide so straight seams bend with the wrap
      const q: P2[] = [pts[0]], all = close ? [...pts, pts[0]] : pts;
      for (let i = 1; i < all.length; i++) for (let k = 1; k <= 6; k++) q.push([all[i - 1][0] + (all[i][0] - all[i - 1][0]) * k / 6, all[i - 1][1] + (all[i][1] - all[i - 1][1]) * k / 6]);
      pts = q;
    }
    pts.forEach((p, i) => { const [x, y] = this.P(p[0], p[1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    if (close) g.closePath();
  }
  /** filled shape with an ink outline; fill=null draws the outline only */
  poly(pts: P2[], fill: string | null, ol?: number) {
    const g = this.g, w = ol ?? this.ol;
    this.path(pts, true);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (w) { g.lineWidth = w; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); }
  }
  ell(cx: number, cy: number, rx: number, ry: number, fill: string | null, ol?: number, a0 = 0, a1 = 360, rot = 0) {
    this.poly(ellPts(cx, cy, rx, ry, a0, a1, rot), fill, ol);
  }
  /** thick round-capped limb with an ink rim (effects, rope) */
  line(pts: P2[], fill: string, w: number, ink = true) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    if (ink) { this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * this.ol * 0.9; g.stroke(); }
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  stroke(pts: P2[], w: number, fill = INK) {
    const g = this.g;
    g.lineCap = "round"; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
  }
  arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, w: number, fill = INK) {
    const pts: P2[] = [];
    for (let i = 0; i <= 24; i++) pts.push([cx + rx * Math.cos(rad(a0 + ((a1 - a0) * i) / 24)), cy + ry * Math.sin(rad(a0 + ((a1 - a0) * i) / 24))]);
    this.stroke(pts, w, fill);
  }
  dot(cx: number, cy: number, r: number, fill = INK) {
    const [x, y] = this.P(cx, cy);
    this.g.beginPath(); this.g.arc(x, y, r, 0, Math.PI * 2); this.g.fillStyle = fill; this.g.fill();
  }
  /** draw with a closed shape as clip */
  clip(pts: P2[], fn: () => void) { const g = this.g; g.save(); this.path(pts, true); g.clip(); fn(); g.restore(); }
  /** flat fill + soft crescent on the side away from the light (light = canvas angle the light comes FROM).
   *  Radial ramp centred `shift` R toward the light: flat out to ~0.6 R on the far side, full shadow by ~0.8 R. */
  shadedFill(pts: P2[], base: string, shadow: string, light: number, R: number, shift = 0.45, r0 = 1.05, r1 = 1.25) {
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [gx, gy] = this.P(cx + Math.cos(light) * shift * R, cy + Math.sin(light) * shift * R);
    const v = Pen.vol;
    if (v > 0) {   // sphere: hot lit plateau -> base -> core shadow -> bounce at the far rim
      const deep = mix(shadow, mul(base, [0.72, 0.68, 0.76]), v), bounce = mix(deep, mix(base, "#ffd9b0", 0.3), 0.5 * v);
      const gr = g.createRadialGradient(gx, gy, 0, gx, gy, 1.5 * R);
      gr.addColorStop(0, mix(base, "#ffffff", 0.3 * v)); gr.addColorStop(0.25, base); gr.addColorStop(0.58, mix(base, deep, 0.45));
      gr.addColorStop(0.86, deep); gr.addColorStop(1, bounce);
      this.path(pts, true); g.fillStyle = gr; g.fill();
    } else {
      const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r1 * R);
      gr.addColorStop(0, base); gr.addColorStop(r0 / r1, base); gr.addColorStop(1, shadow);
      this.path(pts, true); g.fillStyle = gr; g.fill();
    }
    this.sheen(pts, light, R, 1.5);   // heads, hair, hats: pale fills need a stronger spot to read
  }
  /** specular sheen inside a shape: a bright hot spot plus a soft halo, offset toward the light and a little up
   *  (what makes a lit 3D body read as glossy). Off while Pen.gloss = 0. */
  sheen(pts: P2[], light: number, R: number, k = 1) {
    const s = Pen.gloss * k; if (s <= 0) return;
    const g = this.g, n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const [hx, hy] = this.P(cx + Math.cos(light) * 0.34 * R, cy + Math.sin(light) * 0.34 * R - 0.05 * R);
    this.clip(pts, () => {
      // round falloff away from the spot (multiply), so the hot spot still reads on pale skin that is already near white
      const v = Math.round(255 * (1 - 0.2 * Math.min(1, s))), fall = g.createRadialGradient(hx, hy, 0, hx, hy, 1.5 * R);
      fall.addColorStop(0, "#ffffff"); fall.addColorStop(0.3, "#ffffff"); fall.addColorStop(1, `rgb(${v},${v},${v})`);
      g.globalCompositeOperation = "multiply"; g.fillStyle = fall; g.fillRect(hx - 2 * R, hy - 2 * R, 4 * R, 4 * R); g.globalCompositeOperation = "source-over";
      const halo = g.createRadialGradient(hx, hy, 0, hx, hy, 0.62 * R);
      halo.addColorStop(0, `rgba(255,255,255,${0.32 * s})`); halo.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = halo; g.fillRect(hx - R, hy - R, 2 * R, 2 * R);
      const hot = g.createRadialGradient(hx, hy, 0, hx, hy, 0.2 * R);
      hot.addColorStop(0, `rgba(255,255,255,${0.9 * s})`); hot.addColorStop(0.55, `rgba(255,255,255,${0.55 * s})`); hot.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = hot; g.fillRect(hx - R, hy - R, 2 * R, 2 * R);
    });
  }
  /** broad gradient across a shape along the light: lit edge = base, far edge = shadow (torsos, coats) */
  gradFill(pts: P2[], base: string, shadow: string, light: number, flat = 0.22) {
    const g = this.g, dx = Math.cos(light), dy = Math.sin(light), n = pts.length;
    let cx = 0, cy = 0, lo = Infinity, hi = -Infinity;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; const d = x * dx + y * dy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const dc = cx * dx + cy * dy;
    const [ax, ay] = this.P(cx + dx * (hi - dc), cy + dy * (hi - dc)), [bx, by] = this.P(cx + dx * (lo - dc), cy + dy * (lo - dc));
    const gr = g.createLinearGradient(ax, ay, bx, by), v = Pen.vol;
    if (v > 0) {   // cylinder: lit edge glint, broad lit face, core shadow, bounce on the far edge
      const deep = mix(shadow, mul(shadow, [0.8, 0.8, 0.88]), v);
      gr.addColorStop(0, mix(base, "#ffffff", 0.12 * v)); gr.addColorStop(0.12, mix(base, "#ffffff", 0.2 * v)); gr.addColorStop(0.4, base);
      gr.addColorStop(0.78, deep); gr.addColorStop(1, mix(deep, base, 0.4 * v));
    } else { gr.addColorStop(0, base); gr.addColorStop(flat, base); gr.addColorStop(1, shadow); }
    this.path(pts, true); g.fillStyle = gr; g.fill();
    if (v > 0) {   // vertical form: lighter shoulders, darker toward the hem (the body curves away from a high key light)
      const [, ty] = this.P(cx, Math.min(...pts.map((q) => q[1]))), [, by2] = this.P(cx, Math.max(...pts.map((q) => q[1])));
      const vg = g.createLinearGradient(0, ty, 0, by2);
      vg.addColorStop(0, `rgba(255,255,255,${0.1 * v})`); vg.addColorStop(0.35, "rgba(255,255,255,0)"); vg.addColorStop(0.75, "rgba(0,0,0,0)"); vg.addColorStop(1, `rgba(20,10,30,${0.22 * v})`);
      this.path(pts, true); g.fillStyle = vg; g.fill();
    }
    this.sheen(pts, light, 0.5 * (hi - lo), 0.8);
  }
  /** thick-thin ink ring: w(θ) = w0 (1 + k cos(θ − thick)), θ from the contour centroid (canvas angles) */
  inkRing(pts: P2[], w0: number, thick: number, k = 0.45, col = INK) {
    const n = pts.length;
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    const out: P2[] = [], inn: P2[] = [];
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0]; // outward normal for clockwise-on-screen contours
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const h = 0.5 * w0 * (1 + k * Math.cos(Math.atan2(q[1] - cy, q[0] - cx) - thick));
      out.push([q[0] + nx * h, q[1] + ny * h]); inn.push([q[0] - nx * h, q[1] - ny * h]);
    });
    const g = this.g;
    const trace = (r: P2[]) => { r.forEach(([x0, y0], i) => { const [x, y] = this.P(x0, y0); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.beginPath(); trace(out); trace(inn.reverse());
    g.fillStyle = col; g.fill("evenodd");
  }
  /** thin light line just inside the ink ring (measured on the reference: near-white on heads, cloth + ~50 % white on
   *  torsos, ~1.5-2 % of head width). Strongest on the side away from the light, `base` alpha elsewhere.
   *  Contour must be clockwise on screen (blobPts); ow / thick as passed to inkRing so the line hugs its inner edge. */
  rimLine(pts: P2[], col: string, w: number, ow: number, thick: number, light: number, base = 0.35) {
    const n = pts.length, g = this.g, inn: P2[] = [], al: number[] = [];
    let cx = 0, cy = 0;
    for (const [x, y] of pts) { cx += x / n; cy += y / n; }
    pts.forEach((q, i) => {
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
      let nx = b[1] - a[1], ny = a[0] - b[0];
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const th = Math.atan2(q[1] - cy, q[0] - cx), d = 0.5 * ow * (1 + 0.45 * Math.cos(th - thick)) + 0.5 * w;
      inn.push([q[0] - nx * d, q[1] - ny * d]); al.push(base + (1 - base) * Math.max(0, Math.cos(th - light - Math.PI)));
    });
    this.clip(pts, () => {
      // alpha in 10 % steps, each run of equal alpha stroked as one path (no seams between segments)
      g.lineCap = "butt"; g.lineJoin = "round"; g.strokeStyle = col; g.lineWidth = w;
      const q = al.map((a) => Math.round(a * 10) / 10);
      let i0 = q.findIndex((a, i) => a !== q[(i + n - 1) % n]); if (i0 < 0) i0 = 0;
      for (let k = 0; k < n;) {
        const a = q[(i0 + k) % n], run: P2[] = [inn[(i0 + k) % n]];
        while (k < n && q[(i0 + k) % n] === a) { k++; run.push(inn[(i0 + k) % n]); }
        g.globalAlpha = a; this.path(run, false); g.stroke();
      }
      g.globalAlpha = 1; g.lineCap = "round";
    });
  }
  /** flat strap with a thin ink rim (cross belts, sash, rifle, handles) */
  band(pts: P2[], fill: string, w: number, rim: number, cap: CanvasLineCap = "butt") {
    const g = this.g; g.lineCap = cap; g.lineJoin = "round";
    this.path(pts, false); g.strokeStyle = INK; g.lineWidth = w + 2 * rim; g.stroke();
    this.path(pts, false); g.strokeStyle = fill; g.lineWidth = w; g.stroke();
    g.lineCap = "round";
  }
}

const ellPts = (cx: number, cy: number, rx: number, ry: number, a0 = 0, a1 = 360, rot = 0, n = 48): P2[] => {
  const r = rad(rot), pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = rad(a0 + ((a1 - a0) * i) / n), x = rx * Math.cos(a), y = ry * Math.sin(a);
    pts.push([cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]);
  }
  return pts;
};

const rrect = (x0: number, y0: number, x1: number, y1: number, r: number, n = 8): P2[] => {
  const pts: P2[] = [];
  for (const [cx, cy, a] of [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]])
    for (let i = 0; i <= n; i++) pts.push([cx + r * Math.cos(rad(a + (90 * i) / n)), cy + r * Math.sin(rad(a + (90 * i) / n))]);
  return pts;
};

/** tapered stroke, thick end at a: brows, moustache halves */
const taper = (p: Pen, a: P2, b: P2, wa: number, wb: number, col = INK) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
  p.poly([[a[0] + nx * wa / 2, a[1] + ny * wa / 2], [b[0] + nx * wb / 2, b[1] + ny * wb / 2],
    [b[0] - nx * wb / 2, b[1] - ny * wb / 2], [a[0] - nx * wa / 2, a[1] - ny * wa / 2]], col, 0);
  p.dot(a[0], a[1], wa / 2, col); p.dot(b[0], b[1], wb / 2, col);
};

// ---------------- contours ----------------
export type Blob = { a: number; b: number; nTop: number; nBot: number; egg: number; asym: number; rot: number; noise: number; seed: number };

/** superellipse "bean": separate crown / jaw exponents, egg taper (neg = narrower chin), one-side bulge, soft noise.
 *  Points run right -> down -> left -> up (clockwise on screen). */
export const blobPts = (cx: number, cy: number, B: Blob, n = 72): P2[] => {
  const ph = [rnd(B.seed, 11), rnd(B.seed, 12), rnd(B.seed, 13)].map((v) => v * Math.PI * 2);
  const pts: P2[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), e = 2 / (s < 0 ? B.nTop : B.nBot);
    let X = Math.sign(c) * Math.abs(c) ** e;
    const Y = Math.sign(s) * Math.abs(s) ** e;
    X *= (1 + B.egg * Y) * (1 + B.asym * Math.sign(X));
    const r = 1 + B.noise * (Math.cos(2 * t + ph[0]) + 0.7 * Math.cos(3 * t + ph[1]) + 0.5 * Math.cos(4 * t + ph[2]));
    const x = B.a * X * r, y = B.b * Y * r;
    pts.push([cx + x * Math.cos(B.rot) - y * Math.sin(B.rot), cy + x * Math.sin(B.rot) + y * Math.cos(B.rot)]);
  }
  return pts;
};

/** head height multiplier: > 1 = taller egg (narrower chin), < 1 = wide bun head (full round jaw); the body keeps its base proportions */
const tallHead = (H: Blob, o: Outfit): Blob => {
  const k = o.headTall; if (!k || k === 1) return H;
  return k > 1 ? { ...H, b: H.b * k, egg: H.egg - 0.06 } : { ...H, b: H.b * k, egg: 0.04, nBot: 2.45, nTop: 1.95, asym: H.asym * 0.5 };
};
/** measured head: H/W 0.94, slightly pointed crown (1.75), fuller jaw (2.3), chin taper -0.12, 8 % bulge to the facing side */
export const headBlob = (seed: number, a = 118, facing = 0): Blob => ({
  a, b: a * (0.94 + 0.08 * (rnd(seed, 1) - 0.5)),
  nTop: 1.75 + 0.3 * (rnd(seed, 2) - 0.5), nBot: 2.3 + 0.3 * (rnd(seed, 3) - 0.5),
  egg: -0.12 + 0.06 * (rnd(seed, 4) - 0.5),
  asym: (0.06 + 0.04 * rnd(seed, 5)) * (facing || (rnd(seed, 6) < 0.5 ? -1 : 1)),
  rot: rad(8 * (rnd(seed, 7) - 0.5)), noise: 0.008, seed,
});

/** thickest outline direction: away from the light, pulled toward the ground (64 deg measured for upper-left light) */
export const thickAngle = (light: number) => Math.atan2(-Math.sin(light) + 0.8, -Math.cos(light));
const DEF_LIGHT = rad(-120);

// ---------------- faces ----------------
export type Expr = "neutral" | "stern" | "grin" | "laugh" | "whistle" | "nervous" | "shock" | "relief" | "relief_open" | "dazed"
  | "pained" | "smile" | "smile_closed" | "lick" | "smug"
  | "angry" | "furious" | "sad" | "cry" | "sob" | "sleepy" | "surprised" | "amazed" | "love" | "disgust" | "suspicious" | "bored"
  | "eyeroll" | "embarrassed" | "scared" | "confused" | "pout" | "cheeky" | "kiss" | "dead" | "evil" | "determined" | "proud";
type EyeK = "dot" | "small" | "lid" | "slit" | "happy" | "dash" | "squeeze" | "shock" | "shockHalf" | "spiral"
  | "wide" | "angry" | "sad" | "closed" | "star" | "heart" | "x" | "roll";
type MouthK = "dash" | "frown" | "smirk" | "smile" | "smileWide" | "grin" | "laugh" | "o" | "O" | "wave" | "teeth" | "lick"
  | "pout" | "zigzag" | "sadOpen" | "yell" | "tongue" | "kiss" | "flat";
/** eyes [back, front], brows [inner, outer] offsets in u (+ = down), mouth kind, built-in face extras */
const FACE: Record<Expr, { eye: [EyeK, EyeK]; brow: [number, number]; mouth: MouthK; fx?: FaceFx }> = {
  angry: { eye: ["angry", "angry"], brow: [5, -4], mouth: "frown", fx: { vein: 1 } },
  furious: { eye: ["angry", "angry"], brow: [6, -5], mouth: "yell", fx: { vein: 1 } },
  sad: { eye: ["sad", "sad"], brow: [-4, 3], mouth: "frown" },
  cry: { eye: ["closed", "closed"], brow: [-4, 3], mouth: "sadOpen", fx: { tears: 1 } },
  sob: { eye: ["squeeze", "squeeze"], brow: [-5, 3], mouth: "yell", fx: { tears: 1 } },
  sleepy: { eye: ["slit", "slit"], brow: [1, 2], mouth: "dash" },
  surprised: { eye: ["wide", "wide"], brow: [-6, -5], mouth: "o" },
  amazed: { eye: ["star", "star"], brow: [-5, -5], mouth: "grin" },
  love: { eye: ["heart", "heart"], brow: [-3, -2], mouth: "smileWide", fx: { blush: 1 } },
  disgust: { eye: ["squeeze", "lid"], brow: [4, -1], mouth: "zigzag" },
  suspicious: { eye: ["slit", "lid"], brow: [2, 0], mouth: "flat", fx: { browLR: [-2, 3] } },
  bored: { eye: ["slit", "slit"], brow: [0, 2], mouth: "flat" },
  eyeroll: { eye: ["roll", "roll"], brow: [-2, -3], mouth: "smirk" },
  embarrassed: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave", fx: { blush: 1, sweat: 1 } },
  scared: { eye: ["wide", "wide"], brow: [-6, 1], mouth: "teeth", fx: { sweat: 1 } },
  confused: { eye: ["small", "wide"], brow: [-2, 0], mouth: "pout", fx: { browLR: [-2, 4] } },
  pout: { eye: ["lid", "lid"], brow: [3, -1], mouth: "pout", fx: { blush: 0.5 } },
  cheeky: { eye: ["happy", "wide"], brow: [-2, -2], mouth: "tongue" },
  kiss: { eye: ["closed", "closed"], brow: [-2, -1], mouth: "kiss", fx: { blush: 0.8 } },
  dead: { eye: ["x", "x"], brow: [0, 0], mouth: "tongue" },
  evil: { eye: ["angry", "angry"], brow: [6, -4], mouth: "grin" },
  determined: { eye: ["angry", "angry"], brow: [4, -2], mouth: "flat" },
  proud: { eye: ["closed", "closed"], brow: [-2, -2], mouth: "smileWide" },
  neutral: { eye: ["lid", "lid"], brow: [0, -1], mouth: "dash" },
  stern: { eye: ["lid", "lid"], brow: [3, -2], mouth: "frown" },
  grin: { eye: ["happy", "happy"], brow: [-3, -3], mouth: "grin" },
  laugh: { eye: ["squeeze", "squeeze"], brow: [-4, -4], mouth: "laugh" },
  whistle: { eye: ["dash", "dash"], brow: [-2, -4], mouth: "o" },
  nervous: { eye: ["small", "small"], brow: [-3, 2], mouth: "wave" },
  shock: { eye: ["shock", "shock"], brow: [-7, -6], mouth: "O" },
  relief: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "smileWide" },
  relief_open: { eye: ["happy", "happy"], brow: [-2, 1], mouth: "grin" },
  dazed: { eye: ["spiral", "spiral"], brow: [-3, 2], mouth: "wave" },
  pained: { eye: ["squeeze", "lid"], brow: [-3, 2], mouth: "teeth" },
  smile: { eye: ["dot", "dot"], brow: [0, -1], mouth: "smirk" },
  smile_closed: { eye: ["happy", "happy"], brow: [0, -1], mouth: "smile" },
  lick: { eye: ["dot", "dot"], brow: [0, -1], mouth: "lick" },
  smug: { eye: ["lid", "lid"], brow: [1, -1], mouth: "smirk" },   // pair with face.browLR to cock one brow
};
const halfLid = (k: EyeK): EyeK => (k === "dot" || k === "small" ? "lid" : k === "lid" ? "slit" : k === "shock" ? "shockHalf" : k);
// ricks face keeps its lidded deadpan eyes: plain dot eyes (smile, lick) become lids, so talking never pops to dots
const eyeKind = (k0: EyeK, lid: number, k: EyeK = FS.ricks && k0 === "dot" ? "lid" : k0): EyeK =>
  lid >= 1 && k !== "happy" && k !== "squeeze" && k !== "spiral" ? "dash" : lid > 0 ? halfLid(k) : k;
const lidOf = (b: boolean | number | undefined) => (b === true ? 1 : Number(b) || 0);

/** face style for the character being drawn (set by bodyFront/bodySide from the outfit): line scale and small-dot eyes */
/** rl = Ricks-style light and detail layer (rim lines, clothes wrapping the torso, side seam, hair strands, nub feet,
 *  no round gloss). On with faceStyle "ricks" or on its own with lightStyle "ricks" (keeps our own face). */
const FS = { line: 1, dots: false, waltz: false, ricks: false, rl: false, td: 0, brow: "brush" as BrowStyle };   // td: turnDepth of the front view being drawn
const luma = (c: string) => { const n = parseInt(c.slice(1), 16); return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
/** apply the outfit's face style (and matte = no gloss) while one character is drawn */
const withStyle = (o: Outfit, draw: () => void) => {
  const l0 = FS.line, d0 = FS.dots, w0 = FS.waltz, r0 = FS.ricks, rl0 = FS.rl, td0 = FS.td, g0 = Pen.gloss, v0 = Pen.vol, b0 = FS.brow;
  FS.brow = o.browStyle ?? "ricks";
  FS.line = o.faceStyle === "dots" ? 0.55 : 1; FS.dots = o.faceStyle === "dots"; FS.waltz = o.faceStyle === "waltz"; FS.ricks = o.faceStyle === "ricks";
  FS.rl = FS.ricks || o.lightStyle === "ricks"; if (o.matte || FS.rl) Pen.gloss = 0;   // ricks light: no round shine, rim lines instead
  if (FS.rl && o.vol !== 0) Pen.vol = o.vol ?? 1;   // ricks cast: volume shading (round 3D read) unless the outfit opts out
  try { draw(); } finally { FS.line = l0; FS.dots = d0; FS.waltz = w0; FS.ricks = r0; FS.rl = rl0; FS.td = td0; Pen.gloss = g0; Pen.vol = v0; FS.brow = b0; }
};
const eye = (p: Pen, kind: EyeK, x: number, ey: number, u: number, side: number, look: number, skin: string) => {
  const lx = x + look * 3 * u, lw = 3.8 * u * FS.line;
  if (FS.dots && (kind === "dot" || kind === "small")) { p.ell(lx, ey, 3 * u, 3.4 * u, INK, 0); return; }   // small solid dot
  if (FS.dots && (kind === "lid" || kind === "slit")) {                                                       // sleepy: two short lines
    p.stroke([[x - 7 * u, ey - 2 * u], [x + 7 * u, ey - 2.5 * u]], lw); p.stroke([[x - 5.5 * u, ey + 1.5 * u], [x + 5.5 * u, ey + 1.2 * u]], lw); return;
  }
  // waltz: open solid oval eyes for the calm faces (their neutral is wide awake, never a half lid)
  if (FS.waltz && (kind === "dot" || kind === "small" || kind === "lid")) { p.ell(lx, ey, 4.2 * u, 5.8 * u, INK, 0); return; }
  if (FS.waltz && kind === "slit") { p.ell(lx, ey + 0.5 * u, 4.2 * u, 3.6 * u, INK, 0); return; }
  // ricks: small eyes. lid = thick flat lid line with a small half-dot hanging under it (narrower than the lid)
  if (FS.ricks && (kind === "lid" || kind === "slit")) {   // pupil about half the lid width, as tall as it is wide
    p.ell(lx, ey - 0.8 * u, 4.1 * u, kind === "lid" ? 6.4 * u : 3 * u, INK, 0, 0, 180);
    p.stroke(curve([x - 8.5 * u, ey], [x, ey - 1.6 * u], [x + 8.5 * u, ey], 6), 2.8 * u); return;   // lid: slight arch
  }
  if (FS.ricks && kind === "dot") { p.ell(lx, ey, 3.4 * u, 4.6 * u, INK, 0); return; }
  if (FS.ricks && kind === "small") { p.ell(lx, ey, 2.8 * u, 3.8 * u, INK, 0); return; }
  switch (kind) {
    case "dot": p.ell(lx, ey, 3.8 * u, 5.5 * u, INK, 0); break;
    case "small": p.ell(lx, ey, 3 * u, 4.4 * u, INK, 0); break;
    case "lid": p.ell(lx, ey - u, 7 * u, 6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey - u], [x + 9 * u, ey - u]], lw); break;
    case "slit": p.ell(lx, ey, 7 * u, 2.6 * u, INK, 0, 0, 180); p.stroke([[x - 9 * u, ey], [x + 9 * u, ey]], lw); break;
    case "happy": p.arc(x, ey + 3 * u, 8 * u, 6 * u, 200, 340, lw); break;
    case "dash": p.stroke([[x - 8.5 * u, ey], [x + 8.5 * u, ey]], lw); break;
    case "squeeze": p.stroke([[x + 6 * u * side, ey - 5 * u], [x - 6 * u * side, ey], [x + 6 * u * side, ey + 5 * u]], lw); break;
    case "angry": case "sad": {   // half pupil under a slanted lid: angry = inner end down, sad = inner end up
      const k = kind === "angry" ? 1 : -1, yi = ey + k * 2 * u, yo = ey - k * 2.5 * u;
      p.ell(lx, ey + u, 4 * u, 5.5 * u, INK, 0, 0, 180);
      p.stroke([[x - side * 8.5 * u, yi], [x + side * 8.5 * u, yo]], 3 * u); break;
    }
    case "closed": p.arc(x, ey - 3 * u, 8 * u, 5 * u, 20, 160, lw); break;
    case "wide": case "roll":
      p.ell(x, ey, 8.5 * u, 9.5 * u, WHITE, 2.4 * u);
      p.dot(kind === "roll" ? x + side * 1.5 * u : lx, kind === "roll" ? ey - 5 * u : ey + 0.5 * u, 3.4 * u); break;
    case "star": {
      const s: P2[] = []; for (let i = 0; i < 10; i++) { const r = (i % 2 ? 4.2 : 10) * u, t = rad(-90 + i * 36); s.push([x + r * Math.cos(t), ey + r * Math.sin(t)]); }
      p.poly(s, "#ffd23c", 2.2 * u); break;
    }
    case "heart": {
      const s: P2[] = []; for (let i = 0; i < 24; i++) { const t = (i / 24) * Math.PI * 2; s.push([x + 0.58 * u * 16 * Math.pow(Math.sin(t), 3), ey - 0.58 * u * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]); }
      p.poly(s, "#e8455a", 2.2 * u); break;
    }
    case "x": p.stroke([[x - 6 * u, ey - 6 * u], [x + 6 * u, ey + 6 * u]], lw); p.stroke([[x + 6 * u, ey - 6 * u], [x - 6 * u, ey + 6 * u]], lw); break;
    case "shock": case "shockHalf":
      p.ell(x, ey, 11 * u, 11 * u, WHITE, 2.6 * u); p.dot(lx - side * 1.5 * u, ey + 1.5 * u, 3 * u);
      if (kind === "shockHalf") { p.ell(x, ey, 11 * u, 11 * u, skin, 0, 180, 360); p.stroke([[x - 11 * u, ey], [x + 11 * u, ey]], 2.6 * u); }
      break;
    default: {
      const s: P2[] = [];
      for (let t = 1; t < 15; t++) s.push([x + Math.cos(t * 0.9) * t * 0.55 * u, ey + Math.sin(t * 0.9) * t * 0.55 * u]);
      p.stroke(s, 2.4 * u);
    }
  }
};

/** open "D" mouth with a white teeth band (+ tongue) */
const dmouth = (p: Pen, mx: number, y: number, rx: number, ry: number, u: number, tongue = false) => {
  p.ell(mx, y, rx, ry, MOUTH, 0, 0, 180);
  p.clip([[mx - rx, y], [mx + rx, y], [mx + rx, y + 3 * u], [mx - rx, y + 3 * u]], () => p.ell(mx, y, rx, ry, WHITE, 0, 0, 180));
  if (tongue) p.ell(mx + 2 * u, y + 0.62 * ry, 0.4 * rx, 0.28 * ry, TONGUE, 0);
  p.ell(mx, y, rx, ry, null, 3 * u, 0, 180);
};

const mouth = (p: Pen, kind: MouthK, mx: number, my: number, u: number, k = 1) => {
  const mw = 4 * u * FS.line;
  if ((FS.dots || FS.waltz) && kind === "dash") { p.ell(mx, my, 2.8 * u, 1.9 * u, INK, 0); return; }   // tiny closed mouth
  if (FS.ricks && kind === "dash") { taper(p, [mx - 4.5 * u, my + 0.6 * u], [mx + 4 * u, my - 1.2 * u], 3.6 * u, 1.4 * u); return; }   // small tilted brush comma
  switch (kind) {
    case "dash": p.stroke([[mx - 5.5 * u * k, my], [mx + 5.5 * u * k, my - 0.8 * u]], mw); break;
    case "frown": p.arc(mx, my + 3 * u, 6.5 * u * k, 3.5 * u, 200, 340, mw); break;
    case "smirk": p.arc(mx + u, my - 3 * u, 7 * u * k, 4 * u, 10, 150, mw); break;
    case "smile": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "smileWide": p.arc(mx, my - 4 * u, 11 * u * k, 6 * u, 15, 165, mw); break;
    case "grin": dmouth(p, mx, my - u, 12 * u * k, 8 * u, u); break;
    case "laugh": dmouth(p, mx, my, 16 * u * k, 11 * u, u, true); break;
    case "o": p.ell(mx + 4 * u, my, 3.5 * u, 4 * u, MOUTH, 2.8 * u); break;
    case "O": p.ell(mx, my + 2 * u, 9 * u * k, 11 * u, MOUTH, 3.2 * u); break;
    case "wave": { const s: P2[] = []; for (let i = 0; i <= 12; i++) s.push([mx - 9 * u * k + i * 1.5 * u * k, my + 1.5 * u * Math.sin(i * 1.3)]); p.stroke(s, 3 * u * FS.line); break; }
    case "teeth":
      p.poly([[mx - 12 * u * k, my - 4 * u], [mx + 12 * u * k, my - 4 * u], [mx + 11 * u * k, my + 4 * u], [mx - 11 * u * k, my + 4 * u]], WHITE, 3 * u);
      for (const j of [-1, 0, 1]) p.stroke([[mx + j * 6 * u * k, my - 4 * u], [mx + j * 6 * u * k, my + 4 * u]], 1.5 * u);
      break;
    case "lick": p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); p.ell(mx + 6 * u * k, my + 3 * u, 3.6 * u, 4.6 * u, TONGUE, 2.4 * u); break;
    case "pout": p.arc(mx, my + 2.5 * u, 4.5 * u * k, 2.6 * u, 200, 340, mw); break;
    case "flat": p.stroke([[mx - 9 * u * k, my], [mx + 9 * u * k, my]], mw); break;
    case "zigzag": { const s: P2[] = []; for (let i = 0; i <= 6; i++) s.push([mx - 10 * u * k + i * (20 / 6) * u * k, my + (i % 2 ? -2.2 : 2.2) * u]); p.stroke(s, 3.2 * u * FS.line); break; }
    case "sadOpen": p.ell(mx, my + 5 * u, 9 * u * k, 7 * u, MOUTH, 3 * u, 180, 360); p.stroke([[mx - 9 * u * k, my + 5 * u], [mx + 9 * u * k, my + 5 * u]], 3 * u); break;
    case "yell": {
      const s = ellPts(mx, my + 3 * u, 13 * u * k, 13 * u, 0, 360, 0); p.poly(s, MOUTH, 0);
      p.clip(s, () => { p.ell(mx, my - 9 * u, 13 * u * k, 6 * u, WHITE, 0); p.ell(mx, my + 15 * u, 8 * u * k, 6 * u, TONGUE, 0); });
      p.poly(s, null, 3.2 * u); break;
    }
    case "tongue": p.ell(mx + 2 * u, my + 3.5 * u, 4.2 * u, 5.5 * u, TONGUE, 2.4 * u); p.arc(mx, my - 3 * u, 8 * u * k, 4.5 * u, 20, 160, mw); break;
    case "kiss": p.arc(mx + 3 * u, my - 2.2 * u, 3 * u, 2.4 * u, -90, 90, mw * 0.8); p.arc(mx + 3 * u, my + 2.4 * u, 3 * u, 2.4 * u, -90, 90, mw * 0.8); break;
  }
};

/** face v2 (front / 3-4). u = 1 % of the head path width W. Eyes 26u apart on the centre line, brows 20u up, mouth 20u
 *  down, everything slid toward the facing side. No blush, no catchlights. */
/** talking mouth, 0 = closed line .. 1 = wide open with a teeth band (lip sync from voice loudness) */
const talkMouth = (p: Pen, mx: number, my: number, u: number, k: number) => {
  if (k < 0.08) return mouth(p, "dash", mx, my, u);
  const rx = (6 + 4 * k) * u, ry = (1.5 + 8.5 * k) * u;
  p.ell(mx, my + ry * 0.35, rx, ry, MOUTH, 3 * u);
  if (k > 0.45) p.clip(ellPts(mx, my + ry * 0.35, rx, ry, 0, 360, 0), () => p.ell(mx, my - ry * 0.55, rx, ry * 0.5, WHITE, 0));
};

const faceFront = (p: Pen, cx: number, cy: number, W: number, expr: Expr, facing: number, look: number, lid: number, brim: boolean,
  skin: string, moustache?: string, stout = false, talk = 0, fxs: FaceFx = {}, turnDepth = 0, fk = 1, bk = 1) => {
  const u = W / 100, F = FACE[expr], fx = cx + (7 + 5 * turnDepth) * u * facing, fs = Math.sign(facing), fu = u * fk;   // fu: feature size
  if (F.fx) fxs = { ...F.fx, ...fxs };   // the expression's own extras (tears, blush, vein...), the caller's win
  const ex = (F.eye[0] === "shock" ? 12 : FS.ricks ? 10.5 : 13) * u * (1 + 0.3 * (fk - 1)), ey = cy;   // ricks: eyes close together
  if (fxs.blush) for (const side of [-1, 1]) { // under the eyes, faded
    p.g.save(); p.g.globalAlpha = 0.45 * Math.min(1, fxs.blush); p.ell(fx + side * 19 * u, ey + 11 * u, 8 * u, 4.5 * u, "#f08a8a", 0); p.g.restore();
  }
  for (const side of [-1, 1]) {
    // partial turn: the far eye slides toward the centre and narrows (foreshortening)
    const far = turnDepth && fs && side !== fs ? turnDepth * Math.abs(facing) : 0;
    const x = fx + side * ex * (1 - 0.3 * far);
    const kind = fxs.wink === side ? "happy" : eyeKind(F.eye[(fs ? side === fs : side > 0) ? 1 : 0], lid);
    if (far) {
      const [px, py] = p.P(x, ey), g = p.g;
      g.save(); g.translate(px, py); g.scale(1 - 0.45 * far, 1); g.translate(-px, -py);
      eye(p, kind, x, ey, fu, side, look, skin);
      g.restore();
    } else eye(p, kind, x, ey, fu, side, look, skin);
    const [dI, dO] = F.brow, by = ey - ((brim ? 12 : 13) + 6 * (fk - 1)) * u - (fxs.brow ?? 0) * u - (fxs.browLR?.[side < 0 ? 0 : 1] ?? 0) * u;
    if (kind === "shock" || kind === "shockHalf") p.arc(x, by - 6 * fu, 9 * fu, 3 * fu, 200, 340, 4 * fu);
    else if (FS.ricks) {   // ricks-like: arched brush stroke, thick inside -> thin outside, well above the eye; one brow cocked
      // cocked look: the OTHER brow drops (raising one pushed it into the fringe, where dark brow on dark hair vanished)
      const cock = dI === 0 && dO === -1 && side !== (fs || 1) ? -2.2 : 0;
      // "ricks" brows sit low and close over the eye (lifted clear of big round eyes), shorter, with a flatter arch
      const rb = FS.brow === "ricks", big = kind === "wide" || kind === "roll" || kind === "star" || kind === "heart";
      const ry = ey - (brim ? 14 : 15) * u - cock * u - (fxs.brow ?? 0) * u - (fxs.browLR?.[side < 0 ? 0 : 1] ?? 0) * u + (rb && !big ? (kind === "dash" || kind === "slit" ? 1.5 : 3.5) * u : 0);   // flat eyes: a little more gap so it never reads as "="
      const bl = rb ? 7 : 7.5, arch = rb ? 1.6 : 1.8;
      const a: P2 = [x - side * bl * fu, ry + 1.2 * dI * fu], b: P2 = [x + side * bl * fu, ry + 1.2 * dO * fu], m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - arch * fu];
      const hw = 2.4 * fu;   // skin halo: a brow that meets the hairline (head tilt, squash, talk nods) still reads
      // brow shape: [inner, middle, outer] widths in fu along a -> m -> b (m can be replaced by a sharp kink)
      const st = FS.brow, W3: [number, number, number] = st === "bold" ? [5.6, 5.4, 4.4] : st === "thin" ? [2.2, 2, 1.1] : st === "bushy" ? [6.5, 5.5, 2.4] : st === "ricks" ? [1.5, 2.7, 1.3] : [4, 3, 1.5];   // ricks: thin even arc, thickest mid-way, both ends tapered
      const mm: P2 = st === "angular" ? [a[0] + (b[0] - a[0]) * 0.38, a[1] + (b[1] - a[1]) * 0.38 - 3.2 * fu] : m;
      if (st === "bean") {   // short soft dash in the middle of the brow line, tilted with it
        const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, cxb = (a[0] + b[0]) / 2, cyb = (a[1] + b[1]) / 2 - 0.6 * fu;
        p.ell(cxb, cyb, 6.2 * fu * bk + hw, 2.8 * fu * bk + hw, skin, 0, 0, 360, ang); p.ell(cxb, cyb, 6.2 * fu * bk, 2.8 * fu * bk, INK, 0, 0, 360, ang);
      } else {
        const [w0, w1, w2] = W3.map((w) => w * fu * bk);
        taper(p, a, mm, w0 + hw, w1 + hw, skin); taper(p, mm, b, w1 + hw, w2 + hw, skin);
        taper(p, a, mm, w0, w1); taper(p, mm, b, w1, w2);
        if (st === "bushy") for (const t of [0.15, 0.4, 0.65]) {   // a few hairs sticking up off the top edge
          const q: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 2.2 * fu];
          taper(p, q, [q[0] + side * 2.2 * fu, q[1] - 2.6 * fu], 1.6 * fu, 0.5 * fu);
        }
      }
    } else taper(p, [x - side * 7.5 * fu, by + dI * fu], [x + side * 8 * fu, by + (dO - 1) * fu], 3.6 * fu * bk, 1.2 * fu * bk);   // thin tapered brows, apart
  }
  const mx = cx + 8 * u * facing, my = cy + (20 + 5 * (fk - 1)) * u;
  if (talk > 0) talkMouth(p, mx, my, fu, Math.min(1, talk)); else mouth(p, F.mouth, mx, my, fu);
  if (moustache) for (const s of [-1, 1])
    taper(p, [mx + s * 1.5 * u, cy + 12.5 * u], [mx + s * (stout ? 19 : 15) * u, cy + (stout ? 10.5 : 15) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(cx + 40 * u * (facing || 1), cy - 22 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
  if (fxs.tears) for (const side of [-1, 1]) {   // tear streams from the outer eye corners down the cheeks
    const x = fx + side * (FS.ricks ? 10.5 : 13) * u + side * 4 * u, k = Math.min(1, fxs.tears), y0 = ey + 4 * u, y1 = ey + (6 + 18 * k) * u;
    p.g.save(); p.g.globalAlpha = 0.85;
    p.stroke(curve([x, y0], [x + side * 3 * u, (y0 + y1) / 2], [x + side * 2 * u, y1], 6), 5 * u, "#7cc4f2");
    p.ell(x + side * 2 * u, y1 + 2 * u, 3.4 * u, 4 * u, "#7cc4f2", 0); p.g.restore();
  }
  if (fxs.sweat) { // a drop sliding down the temple
    const s = -(fs || 1), k = Math.min(1, fxs.sweat), sx = cx + s * 42 * u, sy = cy - 26 * u + 14 * u * k;
    p.poly([[sx, sy - 9 * u], [sx + 4.5 * u, sy], [sx, sy + 4.5 * u], [sx - 4.5 * u, sy]], "#9fd4ff", 2 * u);
  }
  if (fxs.vein) { // anger mark on the forehead corner
    const k = 0.7 + 0.3 * Math.min(1, fxs.vein), vx = cx + (fs || 1) * 30 * u, vy = cy - 6 * u, r = 8 * u * k; // cheek-temple, below the hat brim
    for (const [a, b] of [[45, 0], [135, 90], [225, 180], [315, 270]]) p.arc(vx + r * Math.cos(rad(a)), vy + r * Math.sin(rad(a)), r * 0.8, r * 0.8, b + 90, b + 180, 2.6 * u, "#d23a3a");
  }
};

/** profile face (facing screen-right): one eye, brow, nose tick, mouth near the front edge; no skin bump nose, no ear */
const faceSide = (p: Pen, hx: number, hy: number, W: number, expr: Expr, lid: number, brim: boolean, skin: string, moustache?: string, stout = false, fk = 1, bk = 1) => {
  const u = W / 100, F = FACE[expr], ex = hx + 27 * u, ey = hy, fu = u * fk;
  const kind = eyeKind(F.eye[1], lid);
  eye(p, kind, ex, ey, fu, 1, 0.6, skin);
  const by = ey - ((brim ? 17 : 20) + 9 * (fk - 1)) * u, [dI, dO] = F.brow;
  if (kind === "shock" || kind === "shockHalf") p.arc(ex, by - 6 * fu, 9 * fu, 3 * fu, 200, 340, 4 * fu);
  else taper(p, [ex + 8 * fu, by + dI * fu], [ex - 7 * fu, by - 2 * fu + dO * fu], 3.6 * fu * bk, 1.2 * fu * bk);
  if (!FS.rl) p.stroke([[hx + 44 * u, hy + 4 * u], [hx + 47.5 * u, hy + 9 * u], [hx + 43 * u, hy + 10 * u]], 3 * u);   // our new cast has no nose
  mouth(p, F.mouth, hx + 33 * u, hy + (21 + 5 * (fk - 1)) * u, fu, 0.62);
  if (moustache) taper(p, [hx + 41 * u, hy + 13.5 * u], [hx + 25 * u, hy + (stout ? 11.5 : 16) * u], stout ? 5.5 * u : 4.5 * u, 1.6 * u, moustache);
  if (expr === "nervous") p.ell(hx - 30 * u, hy - 24 * u, 3 * u, 5 * u, "#9fd4ff", 2 * u);
};

// ---------------- hats ----------------
const BONNET = "#e9cf8f", BONNET_BRIM = "#d6b46a";
/** parts of a hat that sit behind the head (bonnet) */
const hatBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, thick: number, ow: number, side: boolean) => {
  if (o.hat === "hair" && o.hairStyle) hairBehind(p, o, H, cx, hc, light, ow, side);
  if (o.hat !== "bonnet") return;
  const bb = blobPts(cx - (side ? 12 : 0) * (H.a / 50), hc - 0.07 * 2 * H.b, { ...H, a: H.a * 1.17, b: H.b * 1.13, asym: 0, egg: 0.04, seed: H.seed + 3 });
  p.shadedFill(bb, BONNET, mul(BONNET, SH_CLOTH), light, H.a * 1.17);
  p.inkRing(bb, ow * 0.85, thick);
};

const hatOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, seed: number, facing: number, side: boolean, lag = 0) => {
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100, crown = hc - H.b, ow = 0.85 * 5 * u * Math.min(1, o.inkK ?? 1);
  const a = H.rot + rad(4 * (rnd(seed, 20) - 0.5) + lag); // tilt with the head, +-2 deg extra, + lag (secondary motion)
  const R = (pts: P2[]) => rotPts(pts, a, cx, hc);
  const sag = (yb: number, wb: number): P2[] => {
    const base: P2[] = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12; base.push([cx + wb * (2 * t - 1), yb + 3 * u * (1 - (2 * t - 1) ** 2)]); }
    return base;
  };
  if (o.hat === "shako" || o.hat === "shako_tall") {
    const tall = o.hat === "shako_tall", yb = crown + 0.25 * HH, ht = (tall ? 0.66 : 0.56) * HH, wb = 46 * u, wt = 52 * u;
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, "#3a3d47", "#24262d", light, wt, 0.4);
    if (tall) p.clip(body, () => p.band(R([[cx - wt - 5 * u, yb - ht + 0.07 * HH], [cx + wt + 5 * u, yb - ht + 0.07 * HH]]), "#e8c45a", 0.06 * HH, 1.5 * u));
    p.poly(body, null, ow);
    const deg = (a * 180) / Math.PI;
    if (side) {
      p.poly(R([[cx + 36 * u, yb - 1 * u], [cx + 60 * u, yb + 8 * u], [cx + 34 * u, yb + 6 * u]]), "#16171b", 2.5 * u);
      const [tx, ty] = R([[cx + 24 * u, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u);
    } else {
      const [px, py] = R([[cx + 3 * u * facing, yb + 3 * u]])[0];
      p.ell(px, py, 34 * u, 0.045 * HH, "#16171b", 2.5 * u, 0, 180, deg); // peak
      const [bx, by] = R([[cx, yb - 0.45 * ht]])[0];
      p.ell(bx, by, 7 * u, 6 * u, tall ? "#e8c45a" : "#c9ccd2", 2 * u, 0, 360, deg); // badge plate
      p.arc(bx, by, 3.5 * u, 2.8 * u, 200, 500, 1.6 * u);
      const [tx, ty] = R([[cx, yb - ht - 6 * u]])[0];
      p.ell(tx, ty, 7 * u, 7 * u, "#2b7a4b", 2.5 * u); // green tuft
    }
  } else if (o.hat === "cap" || o.hat === "hair") {
    if (o.hat === "hair" && o.hairStyle && o.hairStyle !== "classic") { hairOn(p, o, hp, H, cx, hc, light, facing, side); return; }
    const cut = crown + (o.hat === "cap" ? 0.3 : FS.ricks ? 0.27 : 0.42) * HH;   // ricks brows sit high: the fringe stops above them
    const keep = (x: number, y: number) => y < cut || (side && o.hat === "hair" && x < cx - 6 * u && y < hc + 0.42 * H.b);
    // start the arc at the first kept point after a dropped one, so the kept run is contiguous and the cut closes it
    const n = hp.length, startIdx = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(startIdx), ...hp.slice(0, startIdx)].filter(([x, y]) => keep(x, y))
      .map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
    if (arc.length < 3) return;
    if (o.hat === "hair") { // scalloped lower edge (ricks: one smooth soft curve)
      const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0];
      for (let i = 1; i < 6; i++) arc.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (FS.rl ? 2.5 * u * Math.sin((Math.PI * i) / 6) : i % 2 ? 4 * u : 0)]);
    }
    const col = o.hat === "cap" ? o.cap! : o.hair!;
    p.shadedFill(arc, col, mul(col, SH_FELT), light, H.a, 0.35);
    if (FS.rl && o.hat === "hair") hairTex(p, arc, col, light, u, cx + (side ? -1 : facing || 1) * 0.12 * H.a);
    p.poly(arc, null, ow);
    if (o.hat === "hair") {
      const s = side ? -1 : facing || 1;
      p.stroke([[cx + s * 10 * u, cut - 30 * u], [cx + s * 2 * u, cut - 12 * u]], 1.2 * u);
    }
    if (o.hat === "cap") {
      const deg = (a * 180) / Math.PI;
      if (side) p.poly(R([[cx + 40 * u, cut - 2 * u], [cx + 74 * u, cut + 4 * u], [cx + 40 * u, cut + 6 * u]]), shade(col, 0.8), ow);
      else {
        const s = facing || (rnd(seed, 21) < 0.5 ? -1 : 1), [px, py] = R([[cx + s * 4 * u, cut + 1.5 * u]])[0];
        p.ell(px, py, 32 * u, 0.06 * HH, shade(col, 0.8), ow, 0, 180, deg);
      }
    }
  } else if (o.hat === "tophat") {
    const yb = crown + 0.22 * HH, ht = 0.8 * HH, wb = 0.31 * W, wt = 0.33 * W, col = "#2e2a36";
    const body = R([...sag(yb, wb).reverse(), [cx - wt, yb - ht], [cx + wt, yb - ht]]);
    p.shadedFill(body, col, mul(col, SH_FELT), light, wt, 0.4);
    p.clip(body, () => p.band(R([[cx - wt - 4 * u, yb - 0.13 * HH], [cx + wt + 4 * u, yb - 0.13 * HH]]), shade(o.jacket, 0.9), 0.14 * HH, 0.8 * u));
    p.poly(body, null, ow);
    const [bx, by] = R([[cx, yb + 1 * u]])[0];
    p.ell(bx, by, 0.45 * W, 0.05 * HH, "#1d1b22", ow, 0, 360, (a * 180) / Math.PI);
  } else if (o.hat === "bonnet") {
    const [bx, by] = R([[cx + (side ? 6 * u : 0), crown + 0.16 * HH]])[0];
    p.arc(bx, by, 0.5 * W, 0.2 * HH, 200, 340, 7 * u, BONNET_BRIM);
    p.arc(bx, by, 0.5 * W + 3.5 * u, 0.2 * HH + 3.5 * u, 200, 340, 1.2 * u);
    const cy = hc + H.b * 0.98;
    p.stroke([[cx - 14 * u, cy - 4 * u], [cx, cy + 2 * u], [cx + 14 * u, cy - 4 * u]], 2 * u, BONNET_BRIM);
  }
};

/** scarf (opt-in Outfit.scarf): a wrap round the neck and a tail hanging on the side away from the facing */
const scarfFront = (p: Pen, col: string, tcx: number, chin: number, ta: number, HH: number, u: number, facing: number) => {
  const s = facing > 0.05 ? -1 : 1, sy = chin + 0.05 * HH, tx = tcx + s * 0.32 * ta, dark = shade(col, 0.8);
  p.poly([[tx - 8 * u, sy], [tx + 8 * u, sy], [tx + 10 * u + s * 3 * u, sy + 0.56 * HH], [tx - 7 * u + s * 3 * u, sy + 0.53 * HH]], dark, 2.2 * u);
  p.stroke([[tx - 7 * u + s * 2.5 * u, sy + 0.42 * HH], [tx + 9 * u + s * 2.5 * u, sy + 0.44 * HH]], 3.5 * u, "#f3ead8");
  p.ell(tcx + 2 * u * facing, sy, 0.74 * ta, 0.09 * HH, col, 2.4 * u);
  p.stroke([[tcx - 0.5 * ta, sy + 0.01 * HH], [tcx + 0.5 * ta, sy + 0.03 * HH]], 1.6 * u, dark);
};
const scarfSide = (p: Pen, col: string, tcx: number, chin: number, ta: number, HH: number, u: number, phase: number) => {
  const sy = chin + 0.05 * HH, fl = Math.sin(phase * Math.PI * 4), x0 = tcx - 0.55 * ta, dark = shade(col, 0.8);   // the tail flutters back
  p.poly([[x0, sy - 6 * u], [x0, sy + 8 * u], [x0 - 0.42 * HH, sy + (0.2 + 0.05 * fl) * HH], [x0 - 0.4 * HH, sy + (0.08 + 0.05 * fl) * HH]], dark, 2.2 * u);
  p.ell(tcx + 0.1 * ta, sy, 0.8 * ta, 0.09 * HH, col, 2.4 * u);
};

// ---------------- character kit: hair styles, clothing tops, face extras (all opt-in) ----------------
/** bumpy outline: ink pass (base outline + discs a little bigger), then fill pass, so the bumps merge into one shape */
const cloud = (p: Pen, discs: [number, number, number][], col: string, ow: number, base?: P2[]) => {
  if (base) p.poly(base, null, ow);
  for (const [x, y, r] of discs) p.ell(x, y, r + ow * 0.5, r + ow * 0.5, INK, 0);
  if (base) p.poly(base, col, 0);
  for (const [x, y, r] of discs) p.ell(x, y, r, r, col, 0);
};
/** teardrop (ponytail / pigtail): round end at (x, y), tip `len` away at angle `ang` (deg, canvas) */
const tear = (x: number, y: number, r: number, len: number, ang: number): P2[] => {
  const a = rad(ang), pts: P2[] = [];
  for (let i = 0; i <= 20; i++) { const t = rad(90 + (180 * i) / 20); pts.push([x + r * Math.cos(t + a), y + r * Math.sin(t + a)]); }
  pts.push([x + len * Math.cos(a), y + len * Math.sin(a)]);
  return pts;
};
/** hair that sits behind the head (drawn before the head) */
const hairBehind = (p: Pen, o: Outfit, H: Blob, cx: number, hc: number, light: number, ow: number, side: boolean) => {
  const st = o.hairStyle!, col = o.hair ?? "#2a2230", dark = mul(col, SH_FELT), a = H.a, b = H.b, u = (2 * a) / 100;
  const R = (pts: P2[]) => rotPts(pts, H.rot, cx, hc), bx = cx - (side ? 0.14 * a : 0);
  const fill = (pts: P2[]) => { p.shadedFill(pts, col, dark, light, a * 1.1, 0.35); p.poly(pts, null, ow); };
  const hood = (wk: number, down: number, wave = 0): P2[] => {   // top arc + sides down to hc + down*b
    const top = ellPts(bx, hc - 0.02 * b, wk * a, 1.06 * b, 180, 360);
    const r: P2[] = [], l: P2[] = [];
    for (let i = 1; i <= 6; i++) { const y = hc + (down * b * i) / 6, w = wave * Math.sin(i * 1.7) * u * 4; r.push([bx + wk * a * (1 + 0.04 * i / 6) + w, y]); l.unshift([bx - wk * a * (1 + 0.04 * i / 6) - w, y]); }
    return R([...top, ...r, [bx + wk * a * 0.6, hc + down * b + 6 * u], [bx - wk * a * 0.6, hc + down * b + 6 * u], ...l]);   // l runs bottom -> top
  };
  if (st === "bob") fill(hood(1.12, 0.62));
  else if (st === "long") fill(hood(1.08, 1.3, 0.6));
  else if (st === "wavy") fill(hood(1.12, 0.9, 1));
  else if (st === "afro") {
    const ds: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) { const t = rad(160 + (220 * i) / 12); ds.push([bx + 1.12 * a * Math.cos(t), hc - 0.12 * b + 1.05 * b * Math.sin(t), 24 * u]); }
    cloud(p, ds.map(([x, y, r]) => { const [q] = R([[x, y]]); return [q[0], q[1], r]; }), col, ow, R(ellPts(bx, hc - 0.1 * b, 1.1 * a, 1.0 * b)));
  } else if (st === "ponytail") {
    const [q] = R([side ? [cx - 0.95 * a, hc - 0.35 * b] : [cx + 0.82 * a, hc - 0.62 * b]]);
    fill(tear(q[0], q[1], 0.3 * a, 0.95 * b, side ? 130 : 60)); p.ell(q[0], q[1], 7 * u, 7 * u, o.topCol ?? "#e0453c", 1.6 * u);
  } else if (st === "bun") {
    const [q] = R([side ? [cx - 0.55 * a, hc - 0.92 * b] : [cx, hc - 1.12 * b]]);
    p.ell(q[0], q[1], 0.36 * a, 0.33 * b, col, ow);
  } else if (st === "pigtails") {
    for (const s of side ? [-1] : [-1, 1]) { const [q] = R([[cx + s * 1.0 * a, hc - 0.05 * b]]); fill(tear(q[0], q[1], 0.26 * a, 1.0 * b, s < 0 ? 105 : 75)); p.ell(q[0], q[1], 6 * u, 6 * u, o.topCol ?? "#e0453c", 1.6 * u); }
  }
};
/** draw() softened by a blur of `r` design units, at alpha `al` (soft gloss bands; blur follows the canvas scale) */
const glow = (p: Pen, r: number, draw: () => void, al = 1) => {
  const g = p.g, k = Math.hypot(g.getTransform().a, g.getTransform().b) || 1;
  g.save(); g.globalAlpha *= al; g.filter = `blur(${(r * k).toFixed(2)}px)`; draw(); g.restore();
};
/** matte hair texture (ricks light): a faint sheen, thin strands a shade lighter than the hair flowing from the part
 *  out to the hairline, and a darker band along the lower edge so the hair reads as a layer sitting on the head */
const hairTex = (p: Pen, pts: P2[], c: string, light: number, u: number, px: number) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = x1 - x0, h = y1 - y0, g = p.g, L = (light * 180) / Math.PI;
  p.clip(pts, () => {
    glow(p, h * 0.08, () => p.arc((x0 + x1) / 2, y0 + 0.62 * h, 0.34 * w, 0.46 * h, L - 50, L + 30, 0.18 * h, mix(c, "#ffffff", 0.3)), 0.35);   // faint sheen
    const [, ga] = p.P(0, y1 - 0.38 * h), [, gb] = p.P(0, y1), eg = g.createLinearGradient(0, ga, 0, gb), d = shade(c, 0.55);
    eg.addColorStop(0, d + "00"); eg.addColorStop(1, d + "b0"); g.fillStyle = eg; p.path(pts, true); g.fill();   // darker toward the hairline
    const sc = mix(c, "#ffffff", 0.17);
    for (const [t, end] of [[0.18, 0.3], [0.4, 0.12], [0.66, 0.24], [0.86, 0.38]]) {   // a few strands fanning from the part, uneven lengths
      const x = x0 + t * w, side = Math.sign(x - px) || 1;
      p.stroke(curve([px + (x - px) * 0.25, y0 + 0.08 * h], [px + (x - px) * 0.8 + side * 0.03 * w, y0 + 0.34 * h], [x, y1 - end * h], 10), 1.2 * u, sc);
    }
  });
};
/** hair on the head (replaces the classic hair cap) */
const hairOn = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, facing: number, side: boolean) => {
  const st = o.hairStyle!, col = o.hair ?? "#2a2230", dark = mul(col, SH_FELT), a = H.a, b = H.b, W = 2 * a, HH = 2 * b, u = W / 100, crown = hc - b, ow = 0.85 * 5 * u * Math.min(1, o.inkK ?? 1);
  const R = (pts: P2[]) => rotPts(pts, H.rot, cx, hc), s = side ? -1 : facing || 1;
  /** the head outline above `cutK` head-heights from the crown (side view: also down the back of the head), grown a bit */
  const cap = (cutK: number, grow = 1.03): P2[] => {
    const cut = crown + (side ? Math.min(cutK, 0.34) : (o.hairLines ? 1.0 : 0.82) * cutK * (FS.ricks ? 0.8 : 1)) * HH,
      rs = side && FS.rl, cutR = crown + 0.24 * HH,   // ricks side view: high hairline, hair only down the back to ear level
      keep = rs ? (x: number, y: number) => y < cutR || (x < cx - 0.3 * a && y < hc + 0.15 * b)
        : (x: number, y: number) => y < cut || (side && x < cx - 6 * u && y < hc + 0.42 * b);   // side view: fringe stays above the eye
    const n = hp.length, i0 = Math.max(0, hp.findIndex(([x, y], i) => keep(x, y) && !keep(hp[(i + n - 1) % n][0], hp[(i + n - 1) % n][1])));
    const arc = [...hp.slice(i0), ...hp.slice(0, i0)].filter(([x, y]) => keep(x, y)).map(([x, y]) => [cx + (x - cx) * grow, hc + (y - hc) * grow] as P2);
    if (rs && arc.length > 2) arc.push([cx - 0.3 * a, cutR + 0.04 * b]);   // hairline corner above the ear: no diagonal edge across the face
    return arc;
  };
  /** close the cap with an edge from its last point back to its first; dy(t) shapes it (t 0 -> 1) */
  const edge = (arc: P2[], dy: (t: number) => number, n = 10): P2[] => {
    const [x0, y0] = arc[arc.length - 1], [x1, y1] = arc[0], out = [...arc];
    for (let i = 1; i < n; i++) { const t = i / n; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + (side ? Math.min(dy(t), 4 * u) : dy(t))]); }
    return out;
  };
  const fill = (pts: P2[], c = col, w = ow) => {
    if (pts.length < 3) return; p.shadedFill(pts, c, mul(c, SH_FELT), light, a, 0.35);
    if (FS.rl) hairTex(p, pts, c, light, u, cx + s * 0.12 * a);
    p.poly(pts, null, w);
  };
  const part = (x0: number) => p.stroke(R([[x0, crown + 0.04 * HH], [x0 + s * 3 * u, crown + 0.2 * HH]]), 1.4 * u);
  // ricks 3/4 turn: hair wraps down the back of the head as a strip along the turned-away edge (wider the further
  // the turn, tapering to nothing at ear level); drawn first so the cap's edge sits over its top
  // sideHair: thin strips down both sides in the front view too (narrower; the turned-away one widens with the turn)
  const turned = FS.rl && facing && FS.td > 0.2, sides = !FS.rl || side || st === "bald" || st === "buzz" ? [] : o.sideHair ? (turned ? [-Math.sign(facing), Math.sign(facing)] : [-1, 1]) : turned ? [-Math.sign(facing)] : [];
  for (const bk of sides) {
    const away = turned && bk === -Math.sign(facing), y0 = hc - 0.75 * b, y1 = hc + (away ? 0.2 : 0.05) * b;
    const wS = (away ? 0.1 + 0.14 * FS.td : turned ? 0.06 : 0.09) * a;
    const edgePts = hp.filter(([x, y]) => bk * (x - cx) > 0.3 * a && y > y0 && y < y1).sort((m, n) => m[1] - n[1]);
    if (edgePts.length > 2) {
      const out = edgePts.map(([x, y]) => [cx + (x - cx) * 1.03, hc + (y - hc) * 1.03] as P2);
      const inn = edgePts.map(([x, y]) => { const t = (y - y0) / (y1 - y0); return [x - bk * wS * (1 - t * t), y] as P2; }).reverse();
      fill([...out, ...inn]);
    }
  }
  switch (st) {
    case "buzz": fill(cap(0.32, 1.0), mix(col, o.skin ?? SKIN, 0.3), ow * 0.6); break;
    case "side": { const c = cap(0.31); if (c.length < 3) break; fill(edge(c, (t) => (s > 0 ? t : 1 - t) * 10 * u)); part(cx - s * 18 * u); break; }
    case "spiky": {
      const c = cap(0.3), out: P2[] = [], step = Math.max(3, Math.round(c.length / 9));
      c.forEach((q, i) => { out.push(q); if (i % step === Math.floor(step / 2) && i > 1 && i < c.length - 2) out.push([cx + (q[0] - cx) * 1.28, hc + (q[1] - hc) * 1.28]); });
      if (out.length > 3) fill(edge(out, (t) => 1 * u + 2.5 * u * Math.sin(Math.PI * t))); break;
    }
    case "curly": case "afro": {
      const c = cap(st === "afro" ? 0.3 : 0.31, 1.0); if (c.length < 3) break;
      const ds: [number, number, number][] = [], step = Math.max(2, Math.round(c.length / 11)), r = (st === "afro" ? 13 : 11) * u;
      c.forEach((q, i) => { if (i % step === 0) ds.push([cx + (q[0] - cx) * 1.03, hc + (q[1] - hc) * 1.03, r]); });
      const [x0, y0] = c[c.length - 1], [x1, y1] = c[0];
      for (let i = 1; i < 6; i++) ds.push([x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6 + (FS.ricks ? -4 : 3) * u, r * (FS.ricks ? 0.7 : 0.85)]);   // ricks: curls stay above the brows
      cloud(p, ds, col, ow, c);
      if (FS.rl) {   // a small light curl on each lit, upper bump
        const lc = mix(col, "#ffffff", 0.6), lx = Math.cos(light), ly = Math.sin(light);
        for (const [x, y, rr] of ds) if (y < hc && (x - cx) * lx + (y - hc) * ly > -0.2 * a) p.arc(x + lx * 0.3 * rr, y + ly * 0.3 * rr, 0.45 * rr, 0.4 * rr, 190, 290, 1.2 * u, lc);
      }
      for (let i = 0; i < 3; i++) { const q = c[Math.floor(((i + 1) * c.length) / 4)]; p.arc(cx + (q[0] - cx) * 0.9, hc + (q[1] - hc) * 0.9, 5 * u, 4 * u, 200, 340, 1.4 * u, dark); }
      break;
    }
    case "bob": { const c = cap(0.3); if (c.length > 2) fill(edge(c, () => 0)); break; }                       // straight fringe
    case "bowl": { const c = cap(0.42, 1.07); if (c.length > 2) fill(edge(c, () => 0)); break; }                // low, full, straight-cut fringe
    case "quiff": {   // swept up and forward over the forehead into a rounded crest
      const c = cap(0.28); if (c.length < 3) break;
      const out = c.map(([x, y]) => { const up = Math.max(0, (hc - y) / b), fw = 0.5 + 0.5 * Math.max(-1, Math.min(1, (s * (x - cx)) / a));
        const k = 1 + 0.6 * up * up * fw; return [cx + (x - cx) * (1 + 0.08 * up), hc + (y - hc) * k] as P2; });
      fill(edge(out, (t) => -2 * u * Math.sin(Math.PI * t)));
      if (FS.rl) p.arc(cx + s * 0.15 * a, crown - 0.02 * HH, 0.32 * a, 0.1 * HH, s > 0 ? 200 : 250, s > 0 ? 290 : 340, 1.4 * u, dark);
      break;
    }
    case "middle": {   // curtains: parted in the middle, the fringe falls to both sides
      const c = cap(0.62); if (c.length < 3) break;
      fill(edge(c, (t) => -26 * u * Math.pow(1 - Math.abs(2 * t - 1), 1.6))); if (!side) part(cx);   // peak only at the part
      break;
    }
    case "slick": {   // slicked back: high hairline, comb lines running back
      const c = cap(0.24); if (c.length < 3) break;
      fill(edge(c, (t) => 1.5 * u * Math.sin(Math.PI * t)));
      if (!side) for (const dx of [-0.35, -0.12, 0.12, 0.35]) p.stroke(R([[cx + dx * a, crown + 0.2 * HH], [cx + dx * 0.8 * a, crown + 0.03 * HH]]), 1.2 * u, dark);
      break;
    }
    case "long": case "wavy": { const c = cap(0.31); if (c.length > 2) fill(edge(c, st === "wavy" ? (t) => 4 * u * Math.sin(t * Math.PI * 3) : (t) => (s > 0 ? t : 1 - t) * 14 * u)); break; }
    case "ponytail": case "bun": case "pigtails": {
      const c = cap(0.3); if (c.length < 3) break;
      fill(edge(c, (t) => 1 * u + 2.5 * u * Math.sin(Math.PI * t))); if (!side) part(cx); break;   // smooth hairline + part
    }
    case "mohawk": {
      fill(cap(0.32, 1.0), mix(col, o.skin ?? SKIN, 0.55), ow * 0.5);
      if (side) {
        const c = cap(0.34, 1.0).filter(([, y]) => y < hc - 0.45 * b), out: P2[] = [];
        c.forEach((q, i) => out.push([cx + (q[0] - cx) * (i % 3 === 1 ? 1.32 : 1.14), hc + (q[1] - hc) * (i % 3 === 1 ? 1.32 : 1.14)]));
        if (c.length > 2) fill([...c, ...out.reverse()]);
      } else fill(R([[cx - 9 * u, crown + 0.16 * HH], [cx - 12 * u, crown - 0.08 * HH], [cx - 5 * u, crown - 0.26 * HH], [cx, crown - 0.14 * HH],
        [cx + 5 * u, crown - 0.32 * HH], [cx + 12 * u, crown - 0.06 * HH], [cx + 9 * u, crown + 0.16 * HH]]));
      break;
    }
    case "bald": {
      for (const sd of side ? [-1] : [-1, 1]) {
        const [q] = R([[cx + sd * 0.96 * a, hc - 0.18 * b]]);
        cloud(p, [[q[0], q[1] - 6 * u, 8 * u], [q[0] + sd * 3 * u, q[1] + 5 * u, 8 * u], [q[0] - sd * 2 * u, q[1] + 14 * u, 6 * u]], col, ow * 0.8);
      }
      const [g0] = R([[cx - s * 0.25 * a, hc - 0.72 * b]]); p.arc(g0[0], g0[1], 12 * u, 6 * u, 200, 300, 3 * u, "rgba(255,255,255,0.55)");
      break;
    }
  }
  if (o.hairLines && !side && st !== "buzz" && st !== "bald" && st !== "afro" && st !== "curly") {   // comb lines fanning from the crown
    const c = cap(0.3); if (c.length < 3) return;
    const lc = mix(col, "#ffffff", 0.42);   // thin light strands, many, fanning from the top
    p.clip(c, () => { for (const k of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) p.stroke(R([[cx + k * 0.5 * a, crown + 0.03 * HH], [cx + k * 0.72 * a, crown + 0.18 * HH], [cx + k * 0.82 * a, crown + 0.42 * HH]]), 1.0 * u, lc); });   // near-parallel strands
  }
};
/** beard, freckles, rosy cheeks (drawn clipped to the head, before its ink ring) */
const faceSkin = (p: Pen, o: Outfit, cx: number, hc: number, H: Blob, facing: number, side: boolean) => {
  const u = (2 * H.a) / 100, fx = side ? cx + 22 * u : cx + 7 * u * facing;
  if (o.cheeks) { p.g.save(); p.g.globalAlpha = 0.35; for (const sd of side ? [1] : [-1, 1]) p.ell(fx + sd * 19 * u, hc + 11 * u, 8 * u, 4.5 * u, "#f08a8a", 0); p.g.restore(); }
  if (o.freckles) for (const sd of side ? [1] : [-1, 1]) for (let j = 0; j < 3; j++) p.dot(fx + sd * (14 + 5 * j) * u, hc + (8 + (j % 2) * 3) * u, 2.3 * u, "#8a4a32");
  if (o.beard) {
    const by = hc + 0.78 * H.b;
    p.ell(side ? cx + 0.3 * H.a : fx, by, (side ? 0.62 : 0.86) * H.a, 0.52 * H.b, o.beard, 0);
    p.ell(side ? cx + 28 * u : fx + facing * u, hc + 22 * u, 10 * u, 5 * u, mix(o.skin ?? SKIN, o.beard, 0.15), 0);   // lip gap so the mouth reads
  }
};
const glassesFront = (p: Pen, kind: "round" | "square" | "shades", cx: number, cy: number, W: number, facing: number, turnDepth: number, fk: number) => {
  const u = W / 100, fu = u * fk, fx = cx + (7 + 5 * turnDepth) * u * facing, ex = 13 * u * (1 + 0.3 * (fk - 1)), rx = 10 * fu, ry = (kind === "round" ? 9.5 : 8) * fu, lw = 2.6 * u;
  const fill = kind === "shades" ? "rgba(30,24,32,0.88)" : null;
  for (const sd of [-1, 1]) {
    const x = fx + sd * ex;
    if (kind === "round") p.ell(x, cy, rx, ry, fill, lw);
    else p.poly([[x - rx, cy - ry], [x + rx, cy - ry], [x + rx * 0.9, cy + ry], [x - rx * 0.9, cy + ry]], fill, lw);
    if (kind === "shades") p.stroke([[x - rx * 0.5, cy - ry * 0.4], [x - rx * 0.1, cy - ry * 0.75]], 1.6 * u, "rgba(255,255,255,0.6)");
  }
  p.arc(fx, cy - 1 * u, ex - rx, 3 * u, 200, 340, lw);
  for (const sd of [-1, 1]) if (sd * facing < 0.5) p.stroke([[fx + sd * (ex + rx), cy - ry * 0.4], [fx + sd * (ex + rx + 9 * u), cy - ry * 0.7]], lw);
};
const glassesSide = (p: Pen, kind: "round" | "square" | "shades", hx: number, hy: number, W: number, fk: number) => {
  const u = W / 100, fu = u * fk, ex = hx + 27 * u, rx = 7 * fu, ry = (kind === "round" ? 9.5 : 8) * fu, lw = 2.6 * u;
  const fill = kind === "shades" ? "rgba(30,24,32,0.88)" : null;
  if (kind === "round") p.ell(ex, hy, rx, ry, fill, lw); else p.poly([[ex - rx, hy - ry], [ex + rx, hy - ry], [ex + rx, hy + ry], [ex - rx, hy + ry]], fill, lw);
  p.stroke([[ex - rx, hy - ry * 0.5], [hx + 2 * u, hy - 4 * u]], lw);
};
/** clown mask over the whole head (front view): orange tufts, white face, blue diamond eyes, red nose, big red grin */
const clownMask = (p: Pen, hp: P2[], cx: number, cy: number, W: number, H: Blob, facing: number, light: number, ow: number, thick: number) => {
  const a = H.a, b = H.b, fx = cx + 9 * (W / 100) * facing, ORANGE = "#f08a24", u = (W / 100) * 1.4;   // u: painted features, big
  const star = (x: number, y: number, r: number, rot: number): P2[] =>                                 // 7-point tuft, soft points
    Array.from({ length: 56 }, (_, i) => { const k = i / 56, rr = r * (0.62 + 0.38 * Math.pow(Math.abs(Math.cos(Math.PI * 7 * k)), 3)), t = rot + 2 * Math.PI * k; return [x + rr * Math.cos(t), y + rr * Math.sin(t)] as P2; });
  for (const sd of [-1, 1]) {                                                                         // tufts stick out past the face
    const x = cx + sd * 1.1 * a, y = cy - 0.3 * b;
    p.poly(star(x, y, 0.4 * a, sd * 0.3), ORANGE, ow * 0.8);
    p.poly(star(x + sd * 0.04 * a, y, 0.17 * a, sd * 0.3 + 0.2), mul(ORANGE, [0.85, 0.75, 0.7]), 0);   // darker core
  }
  p.shadedFill(hp, "#fbfaf6", mul("#fbfaf6", SH_SKIN), light, a);
  p.inkRing(hp, ow, thick);
  for (const sd of [-1, 1]) {
    const ex = fx + sd * 14 * u, ey = cy - 7 * u;
    p.poly([[ex, ey - 15 * u], [ex + 7 * u, ey], [ex, ey + 15 * u], [ex - 7 * u, ey]], "#3f6fd8", 0);  // diamond paint
    p.ell(ex, ey, 6.5 * u, 6.5 * u, "#ffffff", 2.2 * u); p.dot(ex + 1.5 * u * facing, ey, 3.2 * u);
    p.arc(ex, ey - 12 * u, 7 * u, 3 * u, 200, 340, 2.6 * u);                                          // painted brow
  }
  const my = cy + 9 * u;
  p.poly([[fx - 27 * u, my - 4 * u], [fx - 13 * u, my + 6 * u], [fx, my + 9 * u], [fx + 13 * u, my + 6 * u], [fx + 27 * u, my - 4 * u],
    [fx + 14 * u, my + 15 * u], [fx, my + 19 * u], [fx - 14 * u, my + 15 * u]], "#d8262a", 2.6 * u);          // grin
  p.stroke([[fx - 22 * u, my + 2 * u], [fx, my + 11 * u], [fx + 22 * u, my + 2 * u]], 2 * u);
  p.ell(fx, cy + 1 * u, 7 * u, 6.5 * u, "#e3302a", 2.4 * u); p.ell(fx - 2.5 * u, cy - 1.5 * u, 2.2 * u, 1.6 * u, "#ffb0a0", 0);   // nose
};
/** clothing on a cylinder: a point at angle asin((x - cx) / R) round the torso turns by phi (details slide toward the
 *  facing side and squeeze at the far edge); horizontal seams sag as seen from a little above */
const wrapWarp = (cx: number, R: number, phi: number, sag: number) => (x: number, y: number): P2 => {
  const s = Math.max(-1, Math.min(1, (x - cx) / R)), th = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Math.asin(s) + phi));
  return [cx + R * Math.sin(th) + (x - cx - R * s), y + sag * Math.cos(th)];
};
/** ricks light/detail: stitching, fabric creases and pockets on top of topFront (inside the clip, wrap on).
 *  Thin dashed seams ~1u, creases in the cloth shadow colour, all slid toward the facing side by the wrap. */
const ricksDetail = (p: Pen, o: Outfit, tcx: number, chin: number, bot: number, Ta: number, HH: number, u: number, facing: number) => {
  const j = o.jacket, st = shade(j, 0.62), cr = shade(j, 0.74), g = p.g, f = facing;
  const dash = (pts: P2[], col = st, w = 1 * u) => { g.setLineDash([2.6 * u, 2 * u]); p.stroke(pts, w, col); g.setLineDash([]); };
  // hem: a stitched band edge near the bottom (sags round the bean through the wrap)
  if (o.top !== "sweater" && o.top !== "hoodie" && o.top !== "apron") dash([[tcx - 1.3 * Ta, bot - 0.1 * HH], [tcx + 1.3 * Ta, bot - 0.1 * HH]]);
  // creases: armpit pulls and waist folds, on both sides (the far side ones squeeze into the edge)
  for (const sd of [-1, 1]) {
    p.stroke(curve([tcx + sd * 0.82 * Ta, chin + 0.14 * HH], [tcx + sd * 0.62 * Ta, chin + 0.2 * HH], [tcx + sd * 0.5 * Ta, chin + 0.3 * HH], 6), 1.2 * u, cr);
    p.stroke(curve([tcx + sd * 0.9 * Ta, bot - 0.42 * HH], [tcx + sd * 0.7 * Ta, bot - 0.36 * HH], [tcx + sd * 0.6 * Ta, bot - 0.26 * HH], 6), 1.2 * u, cr);
    p.stroke(curve([tcx + sd * 0.95 * Ta, bot - 0.3 * HH], [tcx + sd * 0.8 * Ta, bot - 0.25 * HH], [tcx + sd * 0.74 * Ta, bot - 0.18 * HH], 6), 1 * u, cr);
  }
  switch (o.top) {
    case "suit": {   // breast welt pocket + stitched lapel edge + flap pockets
      const px = tcx + 0.5 * Ta + 2 * u * f, py = chin + 0.3 * HH;
      p.stroke([[px - 9 * u, py], [px + 9 * u, py - 1 * u]], 2.2 * u, shade(j, 0.55));
      for (const sd of [-1, 1]) { const qx = tcx + sd * 0.55 * Ta + 2 * u * f, qy = bot - 0.38 * HH; p.poly([[qx - 11 * u, qy], [qx + 11 * u, qy], [qx + 10 * u, qy + 6 * u], [qx - 10 * u, qy + 6 * u]], shade(j, 0.85), 1.4 * u); }
      for (const sd of [-1, 1]) dash([[tcx + sd * 16 * u, chin - 2 * u], [tcx + sd * 25 * u, chin + 0.1 * HH], [tcx + sd * 15 * u, chin + 0.17 * HH]], shade(j, 1.25));
      break;
    }
    case "shirt": {   // placket stitching both sides of the buttons + chest pocket
      for (const sd of [-1, 1]) dash([[tcx + 2 * u * f + sd * 4.5 * u, chin + 0.1 * HH], [tcx + 2 * u * f + sd * 4.5 * u, bot]], st, 0.9 * u);
      const px = tcx - 0.45 * Ta + 2 * u * f, py = chin + 0.3 * HH;
      p.poly([[px - 9 * u, py], [px + 9 * u, py], [px + 8 * u, py + 13 * u], [px, py + 15 * u], [px - 8 * u, py + 13 * u]], shade(j, 0.93), 1.3 * u);
      dash([[px - 8 * u, py + 3 * u], [px + 8 * u, py + 3 * u]], st, 0.8 * u);
      break;
    }
    case "hoodie":   // stitched kangaroo pocket edge + cuff seam
      dash([[tcx - 27 * u, bot - 0.38 * HH], [tcx + 27 * u, bot - 0.38 * HH], [tcx + 35 * u, bot - 0.1 * HH]], st, 0.9 * u);
      dash([[tcx - 27 * u, bot - 0.38 * HH], [tcx - 35 * u, bot - 0.1 * HH]], st, 0.9 * u);
      break;
    case "doctor": case "tee": case "sweater": {   // centre seam / side seams
      if (o.top === "doctor") dash([[tcx + 2 * u * f + 3 * u, chin + 0.45 * HH], [tcx + 2 * u * f + 3 * u, bot]], st, 0.9 * u);
      if (o.top === "tee") for (const sd of [-1, 1]) p.stroke(curve([tcx + sd * 0.95 * Ta, chin + 0.02 * HH], [tcx + sd * 0.8 * Ta, chin + 0.15 * HH], [tcx + sd * 0.9 * Ta, chin + 0.3 * HH], 6), 1.2 * u, cr);
      break;
    }
  }
};
/** back view, inside the torso clip: collar band, shoulder yoke / centre seam / vent per top, creases, stitched hem */
const backDetail = (p: Pen, o: Outfit, tcx: number, chin: number, bot: number, Ta: number, HH: number, u: number) => {
  const j = o.jacket, st = shade(j, 0.62), cr = shade(j, 0.74), g = p.g, t = o.top;
  const dash = (pts: P2[], col = st, w = 1 * u) => { g.setLineDash([2.6 * u, 2 * u]); p.stroke(pts, w, col); g.setLineDash([]); };
  // collar: a band round the back of the neck (shirt / suit / doctor / school), a rib for knits
  if (t === "suit" || t === "shirt" || t === "doctor" || t === "school") p.arc(tcx, chin - 0.06 * HH, 0.42 * Ta, 0.14 * HH, 20, 160, 5 * u, shade(j, t === "suit" ? 0.8 : 0.92));
  else p.arc(tcx, chin - 0.05 * HH, 0.4 * Ta, 0.12 * HH, 25, 155, 2 * u, cr);
  if (t === "shirt" || t === "school") p.stroke(curve([tcx - 0.95 * Ta, chin + 0.2 * HH], [tcx, chin + 0.26 * HH], [tcx + 0.95 * Ta, chin + 0.2 * HH], 8), 1.2 * u, st);   // yoke seam
  if (t === "suit") {   // centre back seam into a vent
    p.stroke([[tcx, chin + 0.08 * HH], [tcx, bot - 0.3 * HH]], 1.3 * u, st);
    p.stroke([[tcx, bot - 0.3 * HH], [tcx + 2 * u, bot]], 1.8 * u, shade(j, 0.55));
  }
  if (t === "doctor") { const y = bot - 0.5 * HH; p.band([[tcx - 0.45 * Ta, y], [tcx + 0.45 * Ta, y]], shade(j, 0.93), 6 * u, 1.2 * u); p.dot(tcx - 0.38 * Ta, y, 1.6 * u, st); p.dot(tcx + 0.38 * Ta, y, 1.6 * u, st); }   // half belt
  for (const sd of [-1, 1]) {   // shoulder-blade pulls + waist folds
    p.stroke(curve([tcx + sd * 0.85 * Ta, chin + 0.18 * HH], [tcx + sd * 0.55 * Ta, chin + 0.32 * HH], [tcx + sd * 0.35 * Ta, chin + 0.36 * HH], 6), 1.2 * u, cr);
    p.stroke(curve([tcx + sd * 0.9 * Ta, bot - 0.4 * HH], [tcx + sd * 0.72 * Ta, bot - 0.34 * HH], [tcx + sd * 0.62 * Ta, bot - 0.24 * HH], 6), 1.1 * u, cr);
  }
  if (t !== "sweater" && t !== "hoodie" && t !== "apron") dash([[tcx - 1.3 * Ta, bot - 0.1 * HH], [tcx + 1.3 * Ta, bot - 0.1 * HH]]);
  else p.band([[tcx - 1.3 * Ta, bot - 0.08 * HH], [tcx + 1.3 * Ta, bot - 0.08 * HH]], shade(j, 0.9), 0.08 * HH, 0);   // ribbed waistband
};
/** back view: the hood lying on the upper back, opening up toward the neck */
const hoodBack = (p: Pen, o: Outfit, tcx: number, chin: number, Ta: number, HH: number, u: number, light: number, ow: number, thick: number) => {
  const hb = blobPts(tcx, chin + 0.13 * HH, { a: 0.72 * Ta, b: 0.22 * HH, nTop: 2.2, nBot: 2.0, egg: -0.25, asym: 0, rot: 0, noise: 0.004, seed: 11 });
  p.gradFill(hb, shade(o.jacket, 1.04), mul(o.jacket, SH_CLOTH), light); p.inkRing(hb, ow * 0.8, thick);
  p.arc(tcx, chin + 0.02 * HH, 0.42 * Ta, 0.1 * HH, 15, 165, 1.4 * u, shade(o.jacket, 0.6));   // opening edge
  p.stroke(curve([tcx, chin + 0.12 * HH], [tcx + 0.04 * Ta, chin + 0.22 * HH], [tcx, chin + 0.32 * HH], 6), 1.2 * u, shade(o.jacket, 0.7));   // centre seam
};
/** back of the head: hair down to the nape (curved edge), gloss band, a few strands; bald heads stay bare */
const hairBack = (p: Pen, o: Outfit, hp: P2[], H: Blob, cx: number, hc: number, light: number, u: number) => {
  const st = o.hairStyle, col = shade(o.hair ?? "#2a2230", 0.88);   // a touch darker than the front: the whole head is hair, it must not read as skin
  if (!o.hairStyle || st === "bald" || (o.hat && o.hat !== "hair")) return;
  const a = H.a, b = H.b, nape = hc + (st === "buzz" ? 0.62 : 0.8) * b, L = (light * 180) / Math.PI;
  // nape low (only a sliver of neck shows: a high edge read as a grin), nearly flat with a soft point at the centre
  const edgeN = curve([cx + 0.9 * a, nape - 0.2 * b], [cx, nape + 0.06 * b], [cx - 0.9 * a, nape - 0.2 * b], 10);
  const cut: P2[] = [[cx - 1.3 * a, hc - 1.3 * b], [cx + 1.3 * a, hc - 1.3 * b], [cx + 1.3 * a, nape - 0.3 * b], ...edgeN, [cx - 1.3 * a, nape - 0.3 * b]];
  p.clip(hp, () => {
    p.shadedFill(cut, col, mul(col, SH_FELT), light, a, 0.35);
    const sc = mix(col, "#ffffff", 0.7);
    glow(p, 0.08 * b, () => p.arc(cx, hc - 0.05 * b, 0.62 * a, 0.7 * b, L - 50, L + 30, 0.28 * b, mix(col, "#ffffff", 0.5)), 0.8);
    p.arc(cx, hc, 0.72 * a, 0.8 * b, L - 30, L + 10, 1.5 * u, sc); p.arc(cx, hc, 0.5 * a, 0.6 * b, L - 18, L + 4, 1.1 * u, sc);
    if (st !== "buzz") p.stroke(curve([cx, hc - b], [cx - 0.08 * a, hc - 0.55 * b], [cx + 0.05 * a, hc - 0.2 * b], 6), 1.2 * u, mul(col, SH_FELT));   // crown whorl
    // strands fanning from the whorl down to the nape: without them light hair under a warm key reads as a bald head
    const dk = shade(col, 0.6);
    [-0.7, -0.35, 0.05, 0.42, 0.75].forEach((k, i) => {   // staggered starts so they don't meet in one point (onion look)
      const ex = cx + k * 0.95 * a, ey = nape - 0.16 * b + 0.1 * b * (1 - Math.abs(k)), sy = hc - (0.2 + 0.18 * (i % 2)) * b;
      p.stroke(curve([cx + k * 0.3 * a, sy], [cx + k * 0.85 * a, hc + 0.15 * b], [ex, ey], 8), 1.5 * u, dk);
    });
    p.stroke(edgeN, 2.2 * u, shade(col, 0.6));   // nape edge
  });
};
/** clothing details on the torso (front view, inside the torso clip) */
const topFront =(p: Pen, o: Outfit, tcx: number, chin: number, bot: number, Ta: number, HH: number, u: number, facing: number) => {
  const j = o.jacket, acc = o.topCol, f = facing, lw = 1.8 * u, dk = shade(j, 0.8);
  const vee = (w: number, d: number, col: string) => p.poly([[tcx - w, chin - 4 * u], [tcx + w, chin - 4 * u], [tcx + 2 * u * f, chin + d * HH]], col, lw);
  const lapels = (col: string, d: number) => { for (const sd of [-1, 1]) p.poly([[tcx + sd * 14 * u, chin - 4 * u], [tcx + sd * 28 * u, chin + 0.1 * HH], [tcx + sd * 17 * u, chin + 0.17 * HH], [tcx + 2 * u * f, chin + d * HH]], col, lw); };
  const btns = (ys: number[], col = shade(j, 0.6)) => ys.forEach((y) => { p.dot(tcx + 2 * u * f, chin + y * HH, 3 * u, INK); p.dot(tcx + 2 * u * f, chin + y * HH, 2.2 * u, col); });
  const pc = o.patternCol ?? "#f2c230";
  if (o.pattern === "stripes") for (let y = 0.12; y < 1.6; y += 0.16) p.band([[tcx - 1.4 * Ta, chin + y * HH], [tcx + 1.4 * Ta, chin + y * HH]], pc, 0.07 * HH, 0);
  if (o.pattern === "dots") for (let r = 0; r < 12; r++) for (let q = -3; q <= 3; q++) {   // little flowers in a staggered grid
    const x = tcx + (q + (r % 2) * 0.5) * 0.36 * Ta + 2 * u * f, y = chin + (0.08 + r * 0.13) * HH;
    for (let i = 0; i < 5; i++) { const t = (2 * Math.PI * i) / 5; p.dot(x + 2.6 * u * Math.cos(t), y + 2.6 * u * Math.sin(t), 2 * u, pc); }
    p.dot(x, y, 1.4 * u, shade(pc, 0.7));
  }
  switch (o.top!) {
    case "sabai": {   // Thai shoulder sash: a wide band from one shoulder across to the other hip, fringe at the hem
      const sc = acc ?? "#e0607a", x0 = tcx + 0.9 * Ta, x1 = tcx - 1.2 * Ta;
      p.poly([[x0 - 22 * u, chin - 4 * u], [x0 + 6 * u, chin - 4 * u], [x1 + 18 * u, chin + 0.62 * HH], [x1 - 6 * u, chin + 0.46 * HH]], sc, lw);
      p.stroke([[x0 - 8 * u, chin - 2 * u], [x1 + 6 * u, chin + 0.54 * HH]], 1.4 * u, shade(sc, 0.75));
      break;
    }
    case "shirt":
      p.stroke([[tcx + 2 * u * f, chin + 0.1 * HH], [tcx + 2 * u * f, bot]], 1.4 * u, dk); btns([0.28, 0.5, 0.72], "#f4f1ea");
      for (const sd of [-1, 1]) p.poly([[tcx + sd * 2 * u, chin + 1 * u], [tcx + sd * 22 * u, chin - 3 * u], [tcx + sd * 14 * u, chin + 0.15 * HH]], mix(j, "#ffffff", 0.45), lw);
      break;
    case "tee":
      p.ell(tcx + 2 * u * f, chin + 0.01 * HH, 19 * u, 7 * u, dk, 1.4 * u, 0, 180);
      if (acc && !o.pattern) { p.ell(tcx + 18 * u + 4 * u * f, chin + 0.42 * HH, 9 * u, 9 * u, acc, lw); p.ell(tcx + 18 * u + 4 * u * f, chin + 0.42 * HH, 3.5 * u, 3.5 * u, j, 0); }
      break;
    case "hoodie":
      p.poly([[tcx - 30 * u, bot - 0.4 * HH], [tcx + 30 * u, bot - 0.4 * HH], [tcx + 38 * u, bot - 0.08 * HH], [tcx - 38 * u, bot - 0.08 * HH]], shade(j, 0.9), lw);
      p.stroke([[tcx - 12 * u, bot - 0.4 * HH], [tcx - 12 * u, bot - 0.08 * HH]], 1.2 * u, dk);
      for (const sd of [-1, 1]) { const x = tcx + sd * 8 * u + 2 * u * f; p.stroke([[x, chin + 0.04 * HH], [x + sd * u, chin + 0.34 * HH]], 2.4 * u, acc ?? "#f3ead8"); p.dot(x + sd * u, chin + 0.35 * HH, 2.6 * u, acc ?? "#f3ead8"); }
      p.band([[tcx - 1.3 * Ta, bot - 0.05 * HH], [tcx + 1.3 * Ta, bot - 0.05 * HH]], shade(j, 0.85), 0.07 * HH, 1.2 * u);
      break;
    case "suit": {
      vee(14 * u, 0.44, "#f4f1ea");
      if (o.tie) {   // knot + long blade inside the vee
        const x = tcx + 2 * u * f;
        p.poly([[x - 5 * u, chin - 3 * u], [x + 5 * u, chin - 3 * u], [x + 3.5 * u, chin + 0.07 * HH], [x - 3.5 * u, chin + 0.07 * HH]], o.tie, lw);
        const blade: P2[] = [[x - 3.5 * u, chin + 0.07 * HH], [x + 3.5 * u, chin + 0.07 * HH], [x + 7 * u, chin + 0.36 * HH], [x, chin + 0.43 * HH], [x - 7 * u, chin + 0.36 * HH]];
        p.poly(blade, o.tie, lw);
        if (FS.rl) {   // diagonal stripes on the blade + a dimple under the knot
          p.clip(blade, () => { for (let k = 0; k < 6; k++) { const y = chin + (0.08 + k * 0.065) * HH; p.stroke([[x - 9 * u, y + 4 * u], [x + 9 * u, y - 4 * u]], 1.6 * u, shade(o.tie!, 0.7)); } });
          p.poly(blade, null, lw);
          p.stroke([[x, chin + 0.075 * HH], [x, chin + 0.12 * HH]], 1 * u, shade(o.tie, 0.65));
        }
      }
      lapels(shade(j, 0.78), 0.46); btns([0.56, 0.72]);
      if (o.square) {   // pocket square peeking out of the chest pocket (screen-left), zigzag top
        const px = tcx - 27 * u + 2 * u * f, py = chin + 0.26 * HH, s = 1.6 * u;
        p.poly([[px - 8 * s, py], [px - 6 * s, py - 5 * s], [px - 3 * s, py - 1.5 * s], [px, py - 6 * s], [px + 3 * s, py - 1.5 * s], [px + 6 * s, py - 5 * s], [px + 8 * s, py]], o.square, 1.6 * u);
        p.stroke([[px - 10 * s, py], [px + 10 * s, py]], 1.8 * u, shade(j, 0.6));
      }
      break;
    }
    case "sweater":
      p.ell(tcx + 2 * u * f, chin + 0.01 * HH, 19 * u, 7 * u, dk, 1.4 * u, 0, 180);
      for (const y of [0.3, 0.42]) p.band([[tcx - 1.3 * Ta, chin + y * HH], [tcx + 1.3 * Ta, chin + y * HH]], acc ?? "#f3ead8", 0.05 * HH, 1 * u);
      p.band([[tcx - 1.3 * Ta, bot - 0.06 * HH], [tcx + 1.3 * Ta, bot - 0.06 * HH]], dk, 0.1 * HH, 1.2 * u);
      for (let x = -1.2; x <= 1.2; x += 0.12) p.stroke([[tcx + x * Ta, bot - 0.11 * HH], [tcx + x * Ta, bot]], 1 * u, shade(j, 0.7));
      break;
    case "apron": {
      const ac = acc ?? "#f3ead8";
      for (const sd of [-1, 1]) p.stroke([[tcx + sd * 0.4 * Ta, chin + 0.2 * HH], [tcx + sd * 0.25 * Ta, chin - 2 * u]], 2.6 * u, shade(ac, 0.8));
      p.poly([[tcx - 0.45 * Ta, chin + 0.18 * HH], [tcx + 0.45 * Ta, chin + 0.18 * HH], [tcx + 0.62 * Ta, bot + 0.1 * HH], [tcx - 0.62 * Ta, bot + 0.1 * HH]], ac, lw);
      p.band([[tcx - 1.3 * Ta, chin + 0.55 * HH], [tcx + 1.3 * Ta, chin + 0.55 * HH]], shade(ac, 0.85), 0.05 * HH, 1 * u);
      p.poly([[tcx - 14 * u, chin + 0.68 * HH], [tcx + 14 * u, chin + 0.68 * HH], [tcx + 13 * u, chin + 0.86 * HH], [tcx - 13 * u, chin + 0.86 * HH]], shade(ac, 0.92), 1.4 * u);
      break;
    }
    case "school": {
      const nc = acc ?? "#2b3f7a";
      vee(12 * u, 0.32, j);
      p.poly([[tcx - 0.85 * Ta, chin - 3 * u], [tcx - 12 * u, chin - 3 * u], [tcx + 2 * u * f, chin + 0.32 * HH], [tcx - 0.62 * Ta, chin + 0.26 * HH]], nc, lw);
      p.poly([[tcx + 0.85 * Ta, chin - 3 * u], [tcx + 12 * u, chin - 3 * u], [tcx + 2 * u * f, chin + 0.32 * HH], [tcx + 0.62 * Ta, chin + 0.26 * HH]], nc, lw);
      for (const sd of [-1, 1]) p.stroke([[tcx + sd * 0.74 * Ta, chin + 1 * u], [tcx + sd * 0.56 * Ta, chin + 0.22 * HH]], 1.6 * u, "#f4f1ea");
      const kx = tcx + 2 * u * f, ky = chin + 0.33 * HH;
      p.poly([[kx - 7 * u, ky - 4 * u], [kx + 7 * u, ky - 4 * u], [kx, ky + 6 * u]], "#d23a3a", 1.4 * u);
      for (const sd of [-1, 1]) p.poly([[kx, ky + 2 * u], [kx + sd * 9 * u, ky + 0.16 * HH], [kx + sd * 3 * u, ky + 0.17 * HH]], "#d23a3a", 1.4 * u);
      break;
    }
    case "doctor": {
      vee(14 * u, 0.42, acc ?? "#7fb0d8"); lapels(shade(j, 0.9), 0.44); btns([0.56, 0.74], shade(j, 0.75));
      const px = tcx - 0.5 * Ta + 4 * u * f, py = chin + 0.36 * HH;
      p.stroke([[px - 3 * u, py - 8 * u], [px - 3 * u, py + 2 * u]], 3 * u, "#3a6fb0"); p.stroke([[px + 4 * u, py - 6 * u], [px + 4 * u, py + 2 * u]], 3 * u, "#d23a3a");
      p.poly([[px - 10 * u, py], [px + 10 * u, py], [px + 9 * u, py + 14 * u], [px - 9 * u, py + 14 * u]], shade(j, 0.93), 1.4 * u);
      break;
    }
  }
};
/** parts that sit over the torso outline: hoodie hood round the neck, doctor's stethoscope, collars in the side view */
const topOver = (p: Pen, o: Outfit, tcx: number, chin: number, Ta: number, HH: number, u: number, facing: number, side: boolean) => {
  const j = o.jacket;
  if (o.top === "hoodie") {
    if (side) p.ell(tcx - 0.62 * Ta, chin + 0.04 * HH, 0.42 * Ta, 0.15 * HH, shade(j, 0.85), 2 * u);
    else if (!FS.rl) {   // hood round the neck (old look). ricks: the hood hangs at the back, so it only shows in the side view
      const w = p.warp; p.warp = null;
      p.ell(tcx + 1 * u * facing, chin + 0.03 * HH, 0.62 * Ta, 0.11 * HH, shade(j, 0.85), 2 * u);
      p.warp = w;
    }
  }
  if (o.top === "doctor") {
    const sx = side ? tcx + 0.2 * Ta : tcx + 2 * u * facing;
    p.arc(sx, chin + 0.04 * HH, side ? 0.5 * Ta : 0.46 * Ta, 0.16 * HH, 10, 170, 2.6 * u, "#5a5f6a");
    const ex = sx + (side ? 0.5 : 0.46) * Ta * Math.cos(rad(10)), ey = chin + 0.04 * HH + 0.16 * HH * Math.sin(rad(10));
    p.stroke([[ex, ey], [ex - 2 * u, chin + 0.45 * HH]], 2.6 * u, "#5a5f6a"); p.ell(ex - 2 * u, chin + 0.5 * HH, 5 * u, 5 * u, "#c9ccd2", 1.6 * u);
  }
  if (side && (o.top === "shirt" || o.top === "suit" || o.top === "doctor" || o.top === "school"))
    p.poly([[tcx + 0.3 * Ta, chin - 3 * u], [tcx + 0.85 * Ta, chin + 1 * u], [tcx + 0.4 * Ta, chin + 0.14 * HH]], o.top === "school" ? (o.topCol ?? "#2b3f7a") : mix(j, "#ffffff", 0.45), 1.8 * u);
};
/** side-view clothing details inside the torso clip */
const topSideIn = (p: Pen, o: Outfit, tcx: number, chin: number, bot: number, Ta: number, HH: number, u: number) => {
  const j = o.jacket, acc = o.topCol;
  if (o.top === "apron") p.poly([[tcx + 0.2 * Ta, chin + 0.18 * HH], [tcx + 1.4 * Ta, chin + 0.18 * HH], [tcx + 1.4 * Ta, bot + 0.1 * HH], [tcx + 0.3 * Ta, bot + 0.1 * HH]], acc ?? "#f3ead8", 1.8 * u);
  if (o.top === "sweater") { for (const y of [0.3, 0.42]) p.band([[tcx - 1.3 * Ta, chin + y * HH], [tcx + 1.3 * Ta, chin + y * HH]], acc ?? "#f3ead8", 0.05 * HH, 1 * u); p.band([[tcx - 1.3 * Ta, bot - 0.06 * HH], [tcx + 1.3 * Ta, bot - 0.06 * HH]], shade(j, 0.8), 0.1 * HH, 1.2 * u); }
  if (o.top === "hoodie") p.band([[tcx - 1.3 * Ta, bot - 0.05 * HH], [tcx + 1.3 * Ta, bot - 0.05 * HH]], shade(j, 0.85), 0.07 * HH, 1.2 * u);
  if (o.top === "suit" || o.top === "doctor") p.poly([[tcx + 0.55 * Ta, chin], [tcx + 1.1 * Ta, chin + 0.1 * HH], [tcx + 0.7 * Ta, chin + 0.5 * HH]], shade(j, o.top === "suit" ? 0.78 : 0.9), 1.8 * u);
};

// ---------------- bodies ----------------
export type Arms = [P2[], P2[]];
/** limb stroke: plain (default) or an inked tube with a lighter core (Outfit.limbs) */
const limb = (p: Pen, pts: P2[], w: number, col: string, core?: string) => {
  if (!core) { p.stroke(pts, w, col); return; }
  p.stroke(pts, w, INK); p.stroke(pts, w * 0.58, core);                      // dark tube: ink rim, slightly lighter core
  if (Pen.gloss > 0) p.stroke(pts.map(([x, y]): P2 => [x - 0.14 * w, y - 0.1 * w]), w * 0.16, `rgba(255,240,235,${(0.35 * Pen.gloss).toFixed(3)})`);   // sheen line
};
/** hand: ink dot (default), or with tube limbs a round dark ball with a thin rim and a specular dot (side unused) */
const handAt = (p: Pen, x: number, y: number, u: number, mitt: boolean, _side = 1) => {
  if (!mitt) { p.dot(x, y, 5.5 * u); return; }
  p.dot(x, y, 6.2 * u, INK); p.dot(x - 0.4 * u, y - 0.4 * u, 4.6 * u, "#3a2b30");
  if (Pen.gloss > 0) { p.dot(x - 2.2 * u, y - 2.4 * u, 1.6 * u, `rgba(255,245,240,${(0.85 * Pen.gloss).toFixed(3)})`); p.dot(x - 1.6 * u, y - 1.8 * u, 3 * u, `rgba(255,245,240,${(0.18 * Pen.gloss).toFixed(3)})`); }
};
/** feet: with tube limbs a small dark nub like the legs (no coloured boots), else the outfit's boots */
const footOf = (o: Outfit, u: number): [string, number, number] => (o.limbs ? [o.limbs.leg, 6.5 * u, 0.55] : [o.boots, 7.5 * u, 1]);
const buildOf = (o: Outfit) => ({ ...BUILD[o.build ?? "adult"], ...(o.body ?? {}) });
/** held prop; for the hammer the number is the strike 0 (raised) .. 1 (struck) */
export type Prop = null | "icecream" | "shako" | ["hammer", number];

const BUILD: Record<Build, { a: number; torso: number; legs: number; tw: number }> = {
  adult: { a: 118, torso: 1.1, legs: 1.4, tw: 0.8 },
  stout: { a: 118, torso: 1.15, legs: 1.32, tw: 0.92 },
  kid: { a: 112, torso: 0.85, legs: 1.0, tw: 0.72 },
};

export type FrontOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "sit" | "fall"; look?: number; blink?: boolean | number; lift?: number;
  prop?: Prop; tilt?: number; headTilt?: number; wave?: number;
  /** canvas angle the key light comes FROM (painted crescent + thick outline side) */
  /** -1..1, continuous: face and body slide toward that side (0 = straight at the lens) */
  light?: number; facing?: number; seed?: number;
  /** head squash/stretch about the chin: +0.2 = 20 % taller and narrower, -0.2 = flatter and wider (volume kept) */
  squash?: number;
  /** head/face turn when it differs from the body's `facing` (head leads, body follows) */
  headFacing?: number;
  /** lip sync 0 (closed) .. 1 (wide open); overrides the expression's mouth when > 0 */
  talk?: number;
  /** extra hat rotation in degrees (lags behind head moves) */
  hatLag?: number;
  /** hand targets for gestures (screen-left L / screen-right R); the arm bends to reach them (2-bone IK) */
  hands?: { L?: Hand; R?: Hand };
  /** face extras on top of the expression */
  face?: FaceFx;
  /** 0..1: how much a partial turn foreshortens (far eye narrows, far shoulder tucks in); 0 keeps the classic look */
  turnDepth?: number;
  /** ricks light style, standing: idle pose variant (1 hand on hip, 2 hand at the chest, 3 hand raised out, 0 off); default from the outfit */
  idle?: number;
  /** seen from behind: no face, hair covers the head, back-of-clothes details (seams, vent, hood) */
  back?: boolean;
};
/** hand target: x in u (1 % of head width) from the body centre line, y in head-heights from the chin (+ = down).
 *  over = drawn in front of the head (face palm, scratch); front = in front of the torso */
export type Hand = { x: number; y: number; over?: boolean; front?: boolean };
/** brow: raise in u; blush/sweat/vein 0..1 */
export type FaceFx = { brow?: number; blush?: number; sweat?: number; vein?: number; /** streams down both cheeks */ tears?: number;
  /** shut one eye: -1 = screen-left eye, 1 = screen-right eye */ wink?: number;
  /** extra raise per brow in u [screen-left, screen-right] (cocked brow) */ browLR?: [number, number] };
/** where a front character's hand target lands in design units (stand pose, before body tilt), for props held in the hand */
export const handPoint = (o: Outfit, h: Hand, seed = 1, facing = 0): [number, number] => {
  const Bd = buildOf(o), H = headBlob(seed, Bd.a, facing), HH = 2 * H.b, u = (2 * H.a) / 100;
  const chin = 975 - Bd.legs * HH - Bd.torso * HH;
  return [300 + h.x * u, chin + h.y * HH];
};
/** two-bone arm from shoulder S to hand H, segment length L; the elbow bends out and down from the body */
const ikArm = (S: P2, H: P2, L: number, side: number): [P2, P2, P2] => {
  const dx = H[0] - S[0], dy = H[1] - S[1], len = Math.hypot(dx, dy) || 1, d = clamp(len, 1, 2 * L - 0.01);
  const a = Math.acos(d / (2 * L)), b = Math.atan2(dy, dx);
  const e = [b + a, b - a].map((k): P2 => [S[0] + L * Math.cos(k), S[1] + L * Math.sin(k)]);
  const score = (q: P2) => side * (q[0] - S[0]) + 0.4 * (q[1] - S[1]);
  return [S, score(e[0]) >= score(e[1]) ? e[0] : e[1], [S[0] + (dx / len) * d, S[1] + (dy / len) * d]]; // out of reach: arm straight toward it
};
/** scale the head about its chin point (final canvas coords), keeping its area */
const squashHead = (p: Pen, s: number, cx: number, cy: number, draw: () => void) => {
  if (!s) return draw();
  const g = p.g, sy = 1 + s;
  g.save(); g.translate(cx, cy); g.scale(1 / Math.sqrt(sy), sy); g.translate(-cx, -cy);
  draw();
  g.restore();
};

const footStroke = (p: Pen, a: P2, b0: P2, w: number, col: string, k = 1) => {
  const b: P2 = [a[0] + (b0[0] - a[0]) * k, a[1] + (b0[1] - a[1]) * k];   // k < 1: a short nub
  if (col !== INK) p.stroke([a, b], w + 3, INK);
  p.stroke([a, b], w, col);
};

export const bodyFront = (p: Pen, o: Outfit, opts: FrontOpts) => withStyle(o, () => bodyFrontImpl(p, o, opts));
/** ricks idle: nobody stands square. Unless the shot sets hands / prop / wave / tilt, a standing character gets one
 *  busy hand (on the hip, at the chest, or raised out mid-explanation), a 3 deg body lean and a head tilt.
 *  `idle` picks the variant (1 hip, 2 chest, 3 raised; 0 = off); default comes from the outfit so a cast varies. */
const ricksIdle = (o: Outfit, opts: FrontOpts): FrontOpts => {
  if ((opts.mode ?? "march") !== "stand" || opts.hands || opts.prop || opts.wave !== undefined || o.rifle || opts.idle === 0) return opts;
  const n = parseInt((o.jacket ?? "#000000").slice(1), 16) + (opts.seed ?? 1) * 7;
  const v = opts.idle ?? (n % 3) + 1, side = opts.facing ? Math.sign(opts.facing) : (n >> 4) % 2 ? 1 : -1;
  const hand: Hand = v === 1 ? { x: side * 31, y: 0.7 } : v === 2 ? { x: side * 14, y: 0.36, front: true } : { x: side * 50, y: 0.18 };   // 3: hand raised out to the side, mid-explanation
  return { ...opts, hands: side > 0 ? { R: hand } : { L: hand }, tilt: opts.tilt ?? -side * 3, headTilt: opts.headTilt ?? side * (v === 3 ? 7 : 3) };
};
const bodyFrontImpl = (p: Pen, o: Outfit, opts: FrontOpts) => {
  const back = !!opts.back;
  if (FS.rl && !back) opts = ricksIdle(o, opts);
  FS.td = opts.turnDepth ?? 0;
  const { phase = 0, expr = "neutral", mode = "march", look = 0, blink = false, lift = 60, prop = null, tilt = 0, headTilt = 0, wave,
    light = DEF_LIGHT, facing = 0, seed = 1, squash = 0, talk = 0, hatLag = 0, hands, face, turnDepth = 0 } = opts;
  const hf = opts.headFacing ?? facing;
  const Bd = buildOf(o), skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H0 = headBlob(seed, Bd.a, hf), W = 2 * H0.a, HH = 2 * H0.b, u = W / 100, H = tallHead(H0, o);   // body sized by the base head
  const tall = (1 + Bd.torso + Bd.legs) * HH, sole = 975;
  // body bob 5 % (march) / 3 % (stroll) of the height, lowest at contact (phase 0 and 0.5)
  const bob = mode === "march" ? 0.025 * tall * Math.cos(2 * two * phase) : mode === "stroll" ? 0.015 * tall * Math.cos(2 * two * phase) : 0;
  const torsoBot = mode === "sit" ? sole - 0.2 * HH : sole - Bd.legs * HH + bob;
  const chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hipY = torsoBot - 0.12 * HH;
  const thick = thickAngle(light), ow = 5 * u * (o.inkK ?? 1);
  const legCol = mix(o.pants, INK, 0.55), armCol = o.arms ?? mix(o.jacket, INK, 0.5), [footCol, footW, footK] = footOf(o, u);
  const legW = (o.legW ?? 5.8) * u, armW = (o.armW ?? 5.2) * u;
  // ---- legs + feet (not rotated) ----
  p.rot = null;
  if (mode === "sit") {
    for (const side of [-1, 1]) {
      const h: P2 = [300 + side * 15 * u, hipY], k: P2 = [300 + side * 36 * u, hipY + 0.2 * HH], f: P2 = [300 + side * 44 * u, sole - 8 * u];
      limb(p, curve(h, k, f), legW, legCol, o.limbs?.leg);
      footStroke(p, [f[0] - side * 2 * u, f[1]], [f[0] + side * 12 * u, f[1] - 5 * u], footW, footCol, footK);
    }
  } else if (mode === "fall") {
    const legs: [P2, P2, P2][] = [
      [[300 - 15 * u, hipY], [300 - 46 * u, hipY + 0.5 * HH], [300 - 70 * u, hipY + 0.72 * HH]],
      [[300 + 15 * u, hipY], [300 + 50 * u, hipY + 0.45 * HH], [300 + 76 * u, hipY + 0.22 * HH]],
    ];
    legs.forEach(([h, k, f], i) => {
      limb(p, curve(h, k, f), legW, legCol, o.limbs?.leg);
      footStroke(p, f, [f[0] + (i ? 14 : -14) * u, f[1] + (i ? -6 : 4) * u], footW, footCol, footK);
    });
  } else if (o.dress) {
    for (const side of [-1, 1]) {
      const fx = 300 + side * 12 * u, fy = sole - 4 * u;
      p.stroke([[fx, sole - 0.4 * HH], [fx + side * u, fy]], legW, legCol);
      footStroke(p, [fx - side * 3 * u, fy], [fx + side * 12 * u, fy + u], footW, footCol, footK);
    }
  } else {
    const L = mode === "march" ? lift * 1.25 : mode === "stroll" ? lift * 0.55 : 0;
    // ricks: legs follow the turned torso and stand closer, a soft bow; feet are tiny dark nubs (leg colour) that
    // point the way the body faces (outward only when square to camera)
    const rk = FS.rl, fs =Math.sign(facing), td = rk && fs ? Math.max(0.35, turnDepth) : 0, shx = rk ? (3 + 6 * turnDepth) * u * facing : 0;
    for (const [side, ph] of [[-1, 0], [1, 0.5]] as const) {
      const up = Math.max(0, Math.sin(two * (phase + ph))) * L;
      const hx = 300 + shx + side * (rk ? 12 : 15) * u, fx = 300 + shx + side * (rk ? 19 - 7 * td : 22) * u, fy = sole - 4 * u - up;
      const k: P2 = [(hx + fx) / 2 + side * ((rk ? 2.5 : 1.5) * u + up * 0.16), (hipY + fy) / 2 - up * 0.08];
      limb(p, curve([hx, hipY], k, [fx, fy]), legW, legCol, o.limbs?.leg);
      if (rk) { const d = fs || side; p.stroke([[fx - d * u, fy + 0.6 * u], [fx + d * (fs ? 9 : 7) * u, fy + 1.2 * u]], legW * 1.7, legCol); }
      else footStroke(p, [fx - side * 3 * u, fy], [fx + side * 13 * u, fy + 0.5 * u], footW, footCol, footK);
    }
  }
  // ---- upper body: rotates about the hips (tilt + a small weight-shift sway on every step) ----
  const sway = mode === "march" ? 1.6 * Math.sin(two * phase) : mode === "stroll" ? 1.0 * Math.sin(two * phase) : 0;
  const A = tilt + sway;
  p.rot = A ? [rad(A), 300, hipY] : null;
  const dress = !!o.dress && mode !== "sit" && mode !== "fall";
  const T: Blob = { a: ((Bd.tw / 2) * W) / 1.06, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.6, egg: o.body?.egg ?? (o.build === "stout" ? 0.17 : 0.12),
    asym: 0.04 * facing, rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + (3 + 6 * turnDepth) * u * facing, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  // partial turn: the far shoulder tucks in and up a little, the near one swings out
  const shK = (side: number) => 1 + turnDepth * Math.abs(facing) * (side * Math.sign(facing) > 0 ? 0.08 : -0.3);
  const sh = (side: number): P2 => [tcx + side * 0.85 * T.a * shK(side), chin + (0.12 - (shK(side) < 1 ? 0.03 * turnDepth * Math.abs(facing) : 0)) * HH];
  const hang = (side: number, fwd: number): [P2, P2, P2] => {
    const S = sh(side), ex = tcx + side * (1.12 * T.a + (o.armOut ?? 4) * u);
    const hx = ex + side * 3 * u - side * 6 * u * Math.max(0, fwd) + side * 4 * u * Math.max(0, -fwd);
    return [S, [ex, S[1] + 0.48 * HH], [hx, chin + 1.04 * HH - Math.abs(fwd) * 9 * u]];
  };
  const sw = mode === "march" || mode === "stroll" ? Math.sin(two * phase) : 0;
  // rifle at the order: butt by the right hip, held by the hanging right hand, muzzle past the crown
  const R0: P2 = [300 + 47 * u, torsoBot + 0.12 * HH], R1: P2 = [300 + 64 * u, crown - 0.32 * HH];
  const rifle = !!o.rifle && !hands?.R && (mode === "march" || mode === "stand" || mode === "stroll");
  type Arm = { pts: [P2, P2, P2]; front: boolean; over?: boolean; ik?: boolean };
  const arms: Arm[] = [];
  if (mode === "sit") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.1 * T.a + 6 * u), sh(side)[1] + 0.4 * HH], [tcx + side * (1.2 * T.a + 10 * u), torsoBot + 0.04 * HH]], front: false });
  else if (mode === "fall") for (const side of [-1, 1]) arms.push({ pts: [sh(side), [tcx + side * (1.15 * T.a + 12 * u), sh(side)[1] - 0.25 * HH], [tcx + side * (1.3 * T.a + 24 * u), sh(side)[1] - 0.68 * HH]], front: false });
  else {
    arms.push({ pts: prop === "shako" ? hang(-1, 0) : hang(-1, -sw), front: false });
    if (rifle) {
      const G = lerp2(R0, R1, 0.1);
      arms.push({ pts: [sh(1), [tcx + 1.12 * T.a + 5 * u, sh(1)[1] + 0.45 * HH], G], front: false });
    } else if (wave !== undefined) {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.1 * T.a + 10 * u + 3 * u * wave, S[1] - 0.22 * HH], [tcx + 1.18 * T.a + 16 * u + 12 * u * wave, S[1] - 0.6 * HH]], front: false });
    } else if (prop === "icecream") {
      const S = sh(1);
      arms.push({ pts: [S, [tcx + 1.05 * T.a + 4 * u, S[1] + 0.45 * HH], [tcx + 0.5 * T.a, S[1] + 0.4 * HH]], front: true });
    } else if (Array.isArray(prop)) {
      const S = sh(1), k = clamp(prop[1], 0, 1);
      const E = lerp2([tcx + 1.1 * T.a + 10 * u, S[1] - 0.15 * HH], [tcx + 1.2 * T.a + 10 * u, S[1] + 0.3 * HH], k);
      const Hd = lerp2([tcx + 1.15 * T.a + 14 * u, S[1] - 0.55 * HH], [tcx + 1.45 * T.a + 22 * u, S[1] + 0.35 * HH], k);
      arms.push({ pts: [S, E, Hd], front: true });
    } else arms.push({ pts: hang(1, sw), front: false });
  }
  if (hands && mode !== "sit" && mode !== "fall") ([["L", -1, 0], ["R", 1, 1]] as const).forEach(([k, side, i]) => {
    const h = hands[k];
    if (!h) return;
    const S = sh(side), Hd: P2 = [300 + h.x * u, chin + h.y * HH];
    // ricks: a hand held in front keeps the elbow down by the body (no chicken wings); rubber-hose, lengths may stretch
    if (FS.rl && h.front && Hd[1] > S[1]) arms[i] = { pts: [S, [S[0] + side * 0.24 * T.a, Math.max(S[1] + 0.42 * HH, Hd[1] + 0.08 * HH)], Hd], front: true, ik: true };
    else arms[i] = { pts: ikArm(S, Hd, 0.56 * HH, side), front: !!h.front, over: !!h.over, ik: true };
  });
  // IK arms bend at a real elbow (a smooth curve through a far elbow bulged into a hoop); other arms keep the soft curve
  const elbow = ([S, E, Hd]: [P2, P2, P2]): P2[] => [S, ...curve(lerp2(S, E, 0.78), E, lerp2(E, Hd, 0.22), 6), Hd];
  const drawArm = (a: Arm) => { limb(p, a.ik ? elbow(a.pts) : curve(a.pts[0], a.pts[1], a.pts[2]), armW, armCol, o.limbs?.arm); handAt(p, a.pts[2][0], a.pts[2][1], u, !!o.limbs, a.pts[2][0] >= 300 ? -1 : 1); };
  // behind the body: rifle, sword, arms
  if (rifle) {
    p.band([R0, R1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(R0, R1, 0.6), R1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  if (o.sword && mode !== "sit") {
    const s0: P2 = [tcx - 0.75 * T.a, torsoBot - 0.2 * HH];
    p.band([s0, [s0[0] - Math.sin(rad(25)) * 0.8 * HH, s0[1] + Math.cos(rad(25)) * 0.8 * HH]], "#c9ccd2", 3 * u, 1.2 * u, "round");
  }
  for (const a of arms) if (back ? !a.over : !a.front && !a.over) drawArm(a);   // from behind, hands held in front are hidden by the body
  // torso / dress: shaded fill -> clothing clipped to it -> thick-thin ink ring
  if (dress) {
    const D: Blob = { a: 0.5 * W * 0.98, b: 0.5 * ((sole - 0.35 * HH) - (chin - 0.2 * HH)), nTop: 2.0, nBot: 3.0, egg: 0.35, asym: 0.03 * facing, rot: 0, noise: 0.006, seed: seed + 9 };
    const dp = blobPts(300, sole - 0.35 * HH - D.b, D);
    p.gradFill(dp, o.dress!, mul(o.dress!, SH_CLOTH), light);
    p.inkRing(dp, ow, thick);
    const Sw: Blob = { a: 0.37 * W, b: 0.3 * HH, nTop: 2.2, nBot: 2.4, egg: 0.1, asym: 0, rot: 0, noise: 0.006, seed: seed + 8 };
    const sp = blobPts(300, chin + 0.12 * HH, Sw);
    p.gradFill(sp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    p.inkRing(sp, ow * 0.9, thick);
  } else {
    p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
    // ricks: clothes wrap round the body (turning slides the front details toward the facing side)
    const wrap = FS.rl ? wrapWarp(tcx, 1.08 * T.a, (facing || 0) * (0.22 + 0.6 * turnDepth), 0.05 * T.a) : null;
    p.clip(tp, () => {
      p.warp = wrap;
      if (wrap && facing) {   // side seam + a soft shade band on the far side, showing the body's side
        const sx = tcx - Math.sign(facing) * 0.97 * 1.08 * T.a;
        p.stroke([[sx, chin - 0.1 * HH], [sx, torsoBot + 0.1 * HH]], 1.4 * u, shade(o.jacket, 0.66));
      }
      if (o.belt) {
        for (const s of [-1, 1]) p.band([[tcx - s * 0.75 * T.a, chin - 0.05 * HH], [tcx + s * 0.8 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
        const xc = tcx + 0.025 * T.a, yc = chin - 0.05 * HH + (torsoBot - 0.1 * HH - (chin - 0.05 * HH)) * (0.75 / 1.55);
        p.poly([[xc - 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc - 3.5 * u], [xc + 3.5 * u, yc + 3.5 * u], [xc - 3.5 * u, yc + 3.5 * u]], "#d9dde0", 1.5 * u);
      }
      if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
      if (back) backDetail(p, o, tcx, chin, torsoBot, T.a, HH, u);
      else if (o.top) topFront(p, o, tcx, chin, torsoBot, T.a, HH, u, facing);
      if (FS.rl && (o.top === "suit" || o.shiny)) {   // satin / pressed suit: a broad soft sheen down the lit side
        const lx = tcx + Math.sign(Math.cos(light) || 1) * 0.5 * T.a;
        glow(p, 0.07 * T.a, () => p.stroke([[lx, chin + 0.12 * HH], [lx + 0.04 * T.a, torsoBot - 0.18 * HH]], 0.2 * T.a, mix(o.jacket, "#ffffff", 0.4)), 0.5);
      }
      if (back) { /* back details drawn above */ }
      else if (FS.rl) ricksDetail(p, o, tcx, chin, torsoBot, T.a, HH, u, facing);
      else for (let i = 0; i < 4; i++) {
        const y = chin + 0.12 * HH + i * 0.2 * HH;
        if (o.sash && Math.abs(y - (torsoBot - 0.32 * HH)) < 0.08 * HH) continue;
        p.dot(tcx + 2 * u * facing, y, 2.2 * u + 0.8 * u, INK); p.dot(tcx + 2 * u * facing, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7));
      }
      if (o.pocket && !back) { const px = tcx - 0.5 * T.a + 4 * u * facing, py = chin + 0.4 * HH; p.poly([[px - 10 * u, py], [px + 10 * u, py], [px + 9 * u, py + 15 * u], [px - 9 * u, py + 15 * u]], shade(o.jacket, 0.9), 1.8 * u); p.stroke([[px + 4 * u, py - 7 * u], [px + 4 * u, py + 2 * u]], 3 * u, "#3a6fb0"); }
      if (Pen.vol > 0) {   // the head's soft cast shadow on the chest (offset away from the light) = contact / AO
        const sx = tcx - Math.cos(light) * 0.12 * T.a;
        glow(p, 0.1 * T.a, () => p.arc(sx, chin - 0.04 * HH, 0.9 * T.a, 0.2 * HH, 0, 180, 0.2 * HH, `rgba(25,12,35,${0.5 * Pen.vol})`), 1);
      }
      p.warp = null;
    });
    if (o.sash) { const s = facing || 1; p.poly([[tcx + s * 0.55 * T.a, torsoBot - 0.3 * HH], [tcx + s * 0.75 * T.a, torsoBot + 0.05 * HH], [tcx + s * 0.45 * T.a, torsoBot + 0.02 * HH]], o.sash, 1.6 * u); }
    if (FS.rl) p.rimLine(tp, mix(o.jacket, "#ffffff", 0.5), 1.8 * u, ow, thick, light);
    p.inkRing(tp, ow, thick);
    if (o.skirt && mode !== "sit" && mode !== "fall") {   // sarong: waist to mid-shin over the legs, the top stays visible
      const y0 = torsoBot - 0.28 * HH, y1 = sole - 0.32 * HH, w0 = 0.98 * T.a, w1 = 0.8 * T.a;
      const sk: P2[] = [[tcx - w0, y0], [tcx + w0, y0], [tcx + w1 + 2 * u, y1 - 3 * u], [tcx + w1 - 4 * u, y1], [tcx - w1 + 4 * u, y1], [tcx - w1 - 2 * u, y1 - 3 * u]];
      p.gradFill(sk, o.skirt, mul(o.skirt, SH_CLOTH), light); p.poly(sk, null, ow * 0.8);
      p.stroke([[tcx + 0.3 * T.a, y0 + 2 * u], [tcx + 0.22 * T.a, y1 - 2 * u]], 1.6 * u, shade(o.skirt, 0.72));   // wrap fold
      p.band([[tcx - w0, y0 + 3 * u], [tcx + w0, y0 + 3 * u]], shade(o.skirt, 0.8), 3 * u, 0);
    }
    p.warp = wrap;
    if (o.top && !back) topOver(p, o, tcx, chin, T.a, HH, u, facing, false);
    if (back && o.top === "hoodie") hoodBack(p, o, tcx, chin, T.a, HH, u, light, ow, thick);
    if (o.scarf && !back) scarfFront(p, o.scarf, tcx, chin, T.a, HH, u, facing);
    p.warp = null;
  }
  // in front of the body: hands holding props
  for (const a of arms) if (a.front && !a.over && !back) {
    drawArm(a);
    const [hx, hy] = a.pts[2];
    if (prop === "icecream") {
      p.poly([[hx - 8 * u, hy - 12 * u], [hx + 8 * u, hy - 12 * u], [hx, hy + 7 * u]], "#e0a35a", 1.8 * u);
      p.ell(hx, hy - 19 * u, 11 * u, 10 * u, "#f7c6d9", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    } else if (Array.isArray(prop)) {
      const ang = rad(-70 + 105 * clamp(prop[1], 0, 1));
      const Rh = (pts: P2[]) => rotPts(pts, ang, hx, hy);
      p.band(Rh([[hx, hy + 12 * u], [hx, hy - 44 * u]]), "#8a5a34", 5 * u, 1.5 * u, "round");
      p.poly(Rh([[hx - 12 * u, hy - 58 * u], [hx + 20 * u, hy - 58 * u], [hx + 20 * u, hy - 42 * u], [hx - 12 * u, hy - 42 * u]]), "#7d848c", 2.2 * u);
      p.dot(hx, hy, 5.5 * u);
    }
  }
  if (prop === "shako") { // carried by the left hand
    const [hx, hy] = arms[0].pts[2];
    p.poly([[hx - 14 * u, hy + 3 * u], [hx + 14 * u, hy + 3 * u], [hx + 16 * u, hy + 30 * u], [hx - 16 * u, hy + 30 * u]], "#3a3d47", 2.2 * u);
    p.ell(hx, hy + 31 * u, 3.5 * u, 3.5 * u, "#2b7a4b", 1.5 * u);
    p.dot(hx, hy, 5.5 * u);
  }
  // ---- head: rotates with the body, plus its own tilt about the chin ----
  const Ah = A + headTilt, [cpx, cpy] = rotAbout([300, chin], rad(A), [300, hipY]);
  p.rot = Ah ? [rad(Ah), 300, chin, cpx - 300, cpy - chin] : null;
  squashHead(p, squash, cpx, cpy, () => {
    if (!back) hatBehind(p, o, H, 300, hc, light, thick, ow, false);
    const hp = blobPts(300, hc, H);
    p.shadedFill(hp, skin, mul(skin, FS.rl && luma(skin) > 0.82 ? SH_WHITE : SH_SKIN), light, H.a);
    if (o.beard || o.freckles || o.cheeks) p.clip(hp, () => faceSkin(p, o, 300, hc, H, hf, false));
    if (back) {   // back of the head: hair over it, long hair falls over the shoulders in front of the body
      if (FS.rl) p.rimLine(hp, mix(skin, "#ffffff", 0.85), 1.8 * u, ow, thick, light);
      hairBack(p, o, hp, H, 300, hc, light, u);
      p.inkRing(hp, ow, thick);
      hatBehind(p, o, H, 300, hc, light, thick, ow, false);   // long hair mass: in front of the head from behind
      if (o.hat && o.hat !== "hair") hatOn(p, o, hp, H, 300, hc, light, seed, 0, false, hatLag);
      return;
    }
    if (FS.rl) p.rimLine(hp, mix(skin, "#ffffff", 0.85), 1.8 * u, ow, thick, light);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, 300, hc, light, seed, hf, false, hatLag);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceFront(p, 300, hc, W, expr, hf, look, lid, brim, skin, o.moustache, o.build === "stout", talk, face, turnDepth, o.faceK ?? 1, o.browK ?? 1);
    if (o.glasses) glassesFront(p, o.glasses, 300, hc, W, hf, turnDepth, o.faceK ?? 1);
    if (o.mask === "clown") clownMask(p, hp, 300, hc, W, H, hf, light, ow, thick);
  });
  // arms in front of the face (face palm, scratching the head) ride the body rotation
  p.rot = A ? [rad(A), 300, hipY] : null;
  for (const a of arms) if (a.over) drawArm(a);
  p.rot = null;
};

export type SideOpts = {
  phase?: number; expr?: Expr; mode?: "march" | "stroll" | "stand" | "swing" | "push"; blink?: boolean | number; stomp?: number; pose?: number;
  /** step length as a multiple of 0.8 m (370 units): matches 1.6 m/s at 2 steps/s; scale by the view's foreshortening */
  stride?: number; light?: number; seed?: number; squash?: number; hatLag?: number;
  /** push mode: where the hands land at pose 1, in final canvas units (e.g. the swing kid's back) */
  hand?: [number, number];
  /** push mode: 0 = feet planted, 1 = walking the load forward on `phase` (move pushStride(o, seed) units per cycle) */
  walk?: number;
};

/** two-bone leg, knee bending forward (+x) */
const ik = (hip: P2, ank: P2, l1: number, l2: number): P2 => {
  const dx = ank[0] - hip[0], dy = ank[1] - hip[1], d = clamp(Math.hypot(dx, dy), 1, l1 + l2 - 0.01);
  const A = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.atan2(dy, dx) - A;
  return [hip[0] + l1 * Math.cos(k), hip[1] + l1 * Math.sin(k)];
};

/** hip height of the seated kid in `swing` mode (design units); swingKid seats the torso bottom on the plank */
const SWING_HIP = 733;

const PUSH_FRONT = 0.22, PUSH_BACK = 0.32, PUSH_STANCE = 0.6;   // short, heavy steps under load
/** push-walk ground speed in design units per phase cycle (move the character this far per cycle so planted feet don't slide) */
export const pushStride = (o: Outfit, seed = 1) => {
  const Bd = buildOf(o), H0 = headBlob(seed, Bd.a, 1), HH = 2 * H0.b, u = (2 * H0.a) / 100;
  return ((PUSH_FRONT + PUSH_BACK) * ((Bd.legs + 0.12) * HH - 4 * u)) / PUSH_STANCE;
};
/** side view facing screen-right; march footfalls land at phase 0 (near foot) and 0.5 (far foot), like the front view.
 *  The stance foot is planted: it slides back at exactly the walking speed while the hip rises and falls over it. */
export const bodySide = (p: Pen, o: Outfit, opts: SideOpts) => withStyle(o, () => bodySideImpl(p, o, opts));
const bodySideImpl = (p: Pen, o: Outfit, opts: SideOpts) => {
  const { phase = 0, mode = "march", blink = false, stomp = 1, pose = 0, stride = 1, light = DEF_LIGHT, seed = 1, squash = 0, hatLag = 0 } = opts;
  const walkM = mode === "march" || mode === "stroll", easy = mode === "stroll", armSw = rad(easy ? 16 : 30);
  // ricks push: effort shows on the face once the push is on (unless the shot sets an expression)
  const strain = FS.rl && mode === "push" ? pose : 0, expr: Expr = opts.expr ?? (strain > 0.35 ? "pained" : "neutral");
  const Bd = buildOf(o), skin = o.skin ?? SKIN, two = Math.PI * 2, lid = lidOf(blink);
  const H0: Blob = { ...headBlob(seed, Bd.a, 1), asym: 0.12, rot: rad(3 + 3 * (rnd(seed, 7) - 0.5)) };
  const W = 2 * H0.a, HH = 2 * H0.b, u = W / 100, sole = 975, ankY = sole - 4 * u, H = tallHead(H0, o);
  const thick = thickAngle(light), ow = 5 * u * (o.inkK ?? 1);
  const legLen = (Bd.legs + 0.12) * HH - 4 * u, l1 = legLen / 2, l2 = legLen / 2;
  const nearCol = mix(o.pants, INK, 0.55), farCol = mix(o.pants, INK, 0.75), [footCol, footW, footK] = footOf(o, u);
  type LegS = { ank: P2; pitch: number; near: boolean };
  const legs: LegS[] = [];
  let hipY = ankY - legLen * 0.995, lean = 0, nearFwd = 0;
  if (walkM) {
    // stroll: the everyday walk (low foot lift, upright, small arm swing); march: the soldier step
    const S = 370 * stride, liftH = easy ? 16 : Math.max(22, 40 + 70 * (stomp - 1));
    const st = (ph: number) => {
      const c = (((phase + ph) % 1) + 1) % 1;
      if (c < 0.5) { const s = c / 0.5; return { x: S / 2 - S * s, h: 0, stance: true, s }; }
      const s = (c - 0.5) / 0.5; // swing: cycloid in world space, so the foot leaves and lands at zero ground speed
      return { x: -S / 2 + S * s - (S / Math.PI) * Math.sin(2 * Math.PI * s), h: liftH * Math.sin(Math.PI * s), stance: false, s };
    };
    const nL = st(0), fL = st(0.5), stance = nL.stance ? nL : fL;
    const Leff = legLen * (1 - 0.035 * Math.sin(Math.PI * stance.s));
    hipY = ankY - Math.sqrt(Math.max(1, Leff * Leff - stance.x * stance.x));
    for (const [L, near] of [[fL, false], [nL, true]] as const)
      legs.push({ ank: [300 + L.x, ankY - L.h], pitch: L.stance ? 0 : rad((easy ? 22 : 35) * Math.sin(Math.PI * L.s) * (1 - 1.6 * L.s)), near });
    lean = easy ? 2 + 1.2 * Math.cos(2 * two * phase) : 4 + 3 * Math.cos(2 * two * phase); // march: 7 deg at contact, 1 deg at passing
    nearFwd = nL.x / (S / 2);
  } else if (mode === "push") {
    // ricks: hips sink, the back leg drives from the toes (heel up), the body leans harder
    hipY = ankY - (0.87 - 0.07 * strain) * legLen;
    const still: LegS[] = [{ ank: [300 - (0.5 + 0.12 * strain) * legLen, ankY - 3 * u * strain], pitch: rad(-8 - 30 * strain), near: false }, { ank: [300 + 0.32 * legLen, ankY], pitch: 0, near: true }];
    const wk = clamp(opts.walk ?? 0, 0, 1);
    if (wk > 0) {   // walking the load forward: each foot plants in front, is driven back under the body (heel rising), then a short low step
      const F = 300 + PUSH_FRONT * legLen, Bk = 300 - PUSH_BACK * legLen;
      for (const [ph, near] of [[0.5, false], [0, true]] as const) {
        const c = (((phase + ph) % 1) + 1) % 1, st = still[near ? 1 : 0];
        let x: number, h: number, pitch: number;
        if (c < PUSH_STANCE) { const s = c / PUSH_STANCE; x = F - (F - Bk) * s; h = 3 * u * strain * s; pitch = rad(-(8 + 30 * strain) * s); }
        else { const s = (c - PUSH_STANCE) / (1 - PUSH_STANCE), e = s * s * (3 - 2 * s); x = Bk + (F - Bk) * e; h = 24 * u * Math.sin(Math.PI * s); pitch = rad(-20 * (1 - s)); }
        legs.push({ ank: [st.ank[0] + (x - st.ank[0]) * wk, st.ank[1] + (ankY - h - st.ank[1]) * wk], pitch: st.pitch + (pitch - st.pitch) * wk, near });
      }
      hipY += 4 * u * wk * Math.abs(Math.sin(2 * two * phase));   // a small dip on every step
    } else legs.push(...still);
    lean = (14 + 8 * strain) * pose;
  } else if (mode === "swing") {
    hipY = SWING_HIP;
    const a = rad(60 * pose);
    for (const [dx, near] of [[-6, false], [0, true]] as const) {
      const knee: P2 = [300 + l1 * 0.98 + dx * u, hipY + 6 * u];
      legs.push({ ank: [knee[0] + l2 * Math.sin(a), knee[1] + l2 * Math.cos(a)], pitch: -a * 0.5, near });
    }
  } else {
    legs.push({ ank: [300 - 4 * u, ankY], pitch: 0, near: false }, { ank: [300 + 4 * u, ankY], pitch: 0, near: true });
  }
  const torsoBot = hipY + 0.12 * HH, chin = torsoBot - Bd.torso * HH, hc = chin - H.b, crown = hc - H.b, hip: P2 = [300, hipY];
  p.rot = null;
  for (const L of legs) {
    const knee = mode === "swing" ? ([300 + l1 * 0.98 + (L.near ? 0 : -6 * u), hipY + 6 * u] as P2) : ik(hip, L.ank, l1, l2);
    const hp0: P2 = [300 + (L.near ? 0 : -5 * u), hipY];
    limb(p, [hp0, knee, L.ank], 5.8 * u, L.near ? nearCol : farCol, o.limbs ? (L.near ? o.limbs.leg : shade(o.limbs.leg, 0.78)) : undefined);
    const c = Math.cos(L.pitch), s = Math.sin(L.pitch);
    footStroke(p, [L.ank[0] - 3 * u * c, L.ank[1] - 3 * u * s], [L.ank[0] + 13 * u * c, L.ank[1] + 13 * u * s + 0.5 * u],
      footW, L.near ? footCol : footCol === INK ? INK : shade(footCol, 0.82), footK);
  }
  // ---- upper body leans about the hip ----
  p.rot = lean ? [rad(lean), 300, hipY] : null;
  const T: Blob = { a: (o.build === "stout" ? 0.36 : 0.31) * W, b: 0.5 * (torsoBot - (chin - 0.25 * HH)), nTop: 2.2, nBot: 2.5, egg: o.body?.egg ?? 0.1, asym: 0.06,
    rot: 0, noise: 0.006, seed: seed + 7 };
  const tcx = 300 + 2 * u, tcy = torsoBot - T.b, tp = blobPts(tcx, tcy, T);
  const armCol = o.arms ?? mix(o.jacket, INK, 0.5), farArm = o.arms ? mix(o.arms, "#000000", 0.3) : mix(o.jacket, INK, 0.68), armW = (o.armW ?? 5.2) * u;
  const S: P2 = [tcx + 0.05 * T.a, chin + 0.14 * HH], aLen = 0.95 * HH;
  const swingArm = (ang: number): [P2, P2, P2] => {
    const e: P2 = [S[0] + Math.sin(ang) * aLen * 0.5, S[1] + Math.cos(ang) * aLen * 0.5], a2 = ang + rad(16) * Math.sign(ang || 1);
    return [S, e, [e[0] + Math.sin(a2) * aLen * 0.5, e[1] + Math.cos(a2) * aLen * 0.5]];
  };
  const rifle = !!o.rifle && (mode === "march" || mode === "stand");
  const B0: P2 = [tcx + 0.72 * T.a, chin + 0.58 * HH], B1: P2 = [tcx - 0.95 * T.a - 22 * u, crown - 0.4 * HH];
  let near: [P2, P2, P2], far: [P2, P2, P2] | null;
  if (mode === "swing") { near = [S, [S[0] + 12 * u, S[1] - 0.16 * HH], [300 + 6 * u, chin - 0.3 * HH]]; far = [S, [S[0] + 8 * u, S[1] - 0.18 * HH], [300 + 2 * u, chin - 0.36 * HH]]; }
  else if (mode === "push") {
    const reach = 0.55 * HH + 0.45 * HH * pose;
    let hN: P2 = [S[0] + reach, S[1] + 0.06 * HH];
    if (opts.hand) {
      // target is in final canvas units; the arm is drawn inside the lean rotation, so undo it
      const th = -rad(lean), dx = opts.hand[0] - 300, dy = opts.hand[1] - hipY;
      const tg: P2 = [300 + dx * Math.cos(th) - dy * Math.sin(th), hipY + dx * Math.sin(th) + dy * Math.cos(th)];
      hN = [hN[0] + (tg[0] - hN[0]) * pose, hN[1] + (tg[1] - hN[1]) * pose];
    }
    // ricks: elbows bent and dropped under load (not two straight parallel rods); far hand a little higher
    const bend = 0.06 + 0.1 * strain;
    near = [S, [(S[0] + hN[0]) / 2 - 3 * u * strain, (S[1] + hN[1]) / 2 + bend * HH], hN];
    far = [S, [(S[0] + hN[0]) / 2 - (4 + 3 * strain) * u, (S[1] + hN[1]) / 2 + (bend - 0.08) * HH], [hN[0] - 6 * u, hN[1] - (0.08 + 0.04 * strain) * HH]];
  } else if (rifle) { near = [S, [S[0] - 4 * u, S[1] + 0.42 * HH], B0]; far = walkM ? swingArm(armSw * nearFwd) : swingArm(0); }
  else { near = swingArm(-armSw * nearFwd); far = walkM ? swingArm(armSw * nearFwd) : null; }
  if (far) { limb(p, curve(far[0], far[1], far[2]), armW, farArm, o.limbs ? shade(o.limbs.arm, 0.78) : undefined); handAt(p, far[2][0], far[2][1], u, !!o.limbs, 1); }
  p.gradFill(tp, o.jacket, mul(o.jacket, SH_CLOTH), light);
  p.clip(tp, () => {
    if (o.belt) p.band([[tcx - 0.65 * T.a, chin - 0.05 * HH], [tcx + 0.75 * T.a, torsoBot - 0.1 * HH]], o.belt!, 5.5 * u, 1.8 * u);
    if (o.sash) p.band([[tcx - 1.3 * T.a, torsoBot - 0.32 * HH], [tcx + 1.3 * T.a, torsoBot - 0.32 * HH]], o.sash, 0.13 * HH, 1.8 * u);
    if (o.top) topSideIn(p, o, tcx, chin, torsoBot, T.a, HH, u);
    else if (!o.dress) for (let i = 0; i < 3; i++) { const y = chin + 0.16 * HH + i * 0.24 * HH; p.dot(tcx + 0.8 * T.a, y, 3 * u, INK); p.dot(tcx + 0.8 * T.a, y, 2.2 * u, o.buttons ?? shade(o.jacket, 0.7)); }
  });
  if (FS.rl) p.rimLine(tp, mix(o.jacket, "#ffffff", 0.5), 1.8 * u, ow, thick, light);
  p.inkRing(tp, ow, thick);
  if (o.top) topOver(p, o, tcx, chin, T.a, HH, u, 1, true);
  if (o.scarf) scarfSide(p, o.scarf, tcx, chin, T.a, HH, u, walkM ? phase : 0);
  if (rifle) {
    p.band([B0, B1], "#7a4b2a", 5 * u, 1.5 * u, "round");
    p.band([lerp2(B0, B1, 0.6), B1], "#8d949c", 2.4 * u, 1.2 * u, "round");
  }
  limb(p, curve(near[0], near[1], near[2]), armW, armCol, o.limbs?.arm); handAt(p, near[2][0], near[2][1], u, !!o.limbs, 1);
  // ---- head ----
  const hx = 300 + 4 * u, [scx, scy] = p.P(hx, chin);
  squashHead(p, squash, scx, scy, () => {
    hatBehind(p, o, H, hx, hc, light, thick, ow, true);
    const hp = blobPts(hx, hc, H);
    p.shadedFill(hp, skin, mul(skin, FS.rl && luma(skin) > 0.82 ? SH_WHITE : SH_SKIN), light, H.a);
    if (o.beard || o.freckles || o.cheeks) p.clip(hp, () => faceSkin(p, o, hx, hc, H, 1, true));
    if (FS.rl) p.rimLine(hp, mix(skin, "#ffffff", 0.85), 1.8 * u, ow, thick, light);
    p.inkRing(hp, ow, thick);
    hatOn(p, o, hp, H, hx, hc, light, seed, 1, true, hatLag);
    const brim = !!o.hat && o.hat !== "hair" && o.hat !== "bonnet" && o.hat !== "cap";
    faceSide(p, hx, hc, W, expr, lid, brim, skin, o.moustache, o.build === "stout", o.faceK ?? 1, o.browK ?? 1);
    if (strain > 0.6) {   // sweat drop flying off the back of the head + two strain ticks
      const sx = hx - 0.95 * H.a, sy = hc - 0.3 * H.b;
      p.poly([[sx, sy - 7 * u], [sx + 3.5 * u, sy], [sx, sy + 3.5 * u], [sx - 3.5 * u, sy]], "#9fd4ff", 1.8 * u);
      for (const k of [-1, 1]) p.stroke([[hx - 1.05 * H.a, hc - (0.65 + 0.12 * k) * H.b], [hx - 1.25 * H.a, hc - (0.75 + 0.2 * k) * H.b]], 2.2 * u);
    }
    if (o.glasses) glassesSide(p, o.glasses, hx, hc, W, o.faceK ?? 1);
  });
  p.rot = null;
};

/** rope + seat + seated kid on a 700 x 2300 canvas; the pivot is design (350, 20); kid drawn at 0.92 scale */
export const swingKid = (p: Pen, o: Outfit, kick: number, expr: Expr, light = DEF_LIGHT, blink: number = 0) => {
  const rope = 1830, k = 1.1, HH = 2 * headBlob(5, BUILD[o.build ?? "adult"].a, 1).b;
  // two ropes from the pivot to the ends of a wide plank, the kid framed between them: a single rope behind the kid
  // ended at the cap and read as a hanging. Far rope behind the kid, near rope drawn over (clear of the face).
  const seat = rope + 18, x0 = 150, x1 = 550;
  p.line([[350, 20], [x0 + 16, seat + 4]], "#a07a4c", 10);
  p.poly(rrect(x0, seat, x1, seat + 36, 10), "#b5653f", 9);
  const g = p.g;
  g.save();
  g.translate(350 - 300 * k, rope + 18 - (SWING_HIP + 0.12 * HH) * k);
  g.scale(k, k);
  bodySide(new Pen(g), o, { expr, mode: "swing", pose: kick, light, seed: 5, blink });
  g.restore();
  p.line([[350, 20], [x1 - 16, seat + 4]], "#a07a4c", 10);
};

// ---------------- effects ----------------
export const fxNote = (p: Pen, kind: number, col = "#1f2a44") => {
  p.ell(70, 200, 46, 34, col, 8, 0, 360, -20);
  p.stroke([[110, 190], [110, 40]], 14);
  if (kind === 0) p.poly([[110, 40], [170, 70], [170, 110], [110, 82]], col, 8);
  else {
    p.ell(150, 170, 40, 30, col, 8, 0, 360, -20);
    p.stroke([[186, 160], [186, 20]], 14);
    p.poly([[110, 40], [186, 20], [186, 50], [110, 70]], col, 8);
  }
};

/** spark / impact star on a 500 x 500 canvas; t in 0..1 */
export const fxBurst = (p: Pen, t: number, col = "#fff3b0", rays = 10, r0 = 40, r1 = 230) => {
  const c = 250, e = 1 - (1 - t) ** 3;
  for (let i = 0; i < rays; i++) {
    const a = rad((i * 360) / rays + 7 * (i % 2)), ra = r0 + (r1 - r0) * e * (0.75 + 0.25 * (i % 2));
    p.poly([[c + r0 * 0.5 * Math.cos(a + 0.18), c + r0 * 0.5 * Math.sin(a + 0.18)], [c + ra * Math.cos(a), c + ra * Math.sin(a)],
      [c + r0 * 0.5 * Math.cos(a - 0.18), c + r0 * 0.5 * Math.sin(a - 0.18)]], col, Math.max(3, 8 * (1 - t)));
  }
  if (t < 0.5) p.ell(c, c, r0 * (1.4 - t), r0 * (1.4 - t), WHITE, 8);
};

/** water splash crown on an 800 x 800 canvas; t in 0..1 */
export const fxSplash = (p: Pen, t: number) => {
  const c = 400, size = 800, rise = Math.sin(Math.min(1, t * 1.3) * Math.PI);
  const blue = "#bfe8ff", deep = "#6cc0f0";
  if (rise > 0.02) {
    const pts: P2[] = [];
    for (let i = 0; i < 19; i++) {
      const h = (i % 2 ? 260 : 130) * rise * (0.7 + 0.3 * Math.sin(i * 1.7));
      pts.push([c - 330 + (660 * i) / 18, size - 120 - h]);
    }
    p.poly([...pts, [c + 330, size - 90], [c - 330, size - 90]], blue, 10);
    p.ell(c, size - 100, 360, 46, deep, 10);
  }
  for (let i = 0; i < 8; i++) {
    const a = rad(200 + i * 18), d = 120 + 380 * t, y = size - 160 + d * Math.sin(a) + 520 * t * t, r = 26 * (1 - t) + 6;
    if (t > 0.08 && y < size - 40) p.ell(c + d * Math.cos(a), y, r, r * 1.25, blue, 7);
  }
};

/** dust puff on a 300 x 300 canvas; t in 0..1 */
export const fxPuff = (p: Pen, t: number) => {
  for (let i = 0; i < 5; i++) {
    const a = rad(160 + i * 55), d = 40 + 70 * t, r = (34 + 20 * (i % 2)) * (1 - 0.6 * t);
    p.ell(150 + d * Math.cos(a), 180 + d * 0.45 * Math.sin(a), r, r * 0.8, `rgba(238,225,205,${(1 - t).toFixed(3)})`, 0);
  }
};

/** circling stars on a 420 x 210 canvas */
export const fxStars = (p: Pen, t: number) => {
  for (let i = 0; i < 4; i++) {
    const a = t * Math.PI * 2 + (i * Math.PI) / 2, x = 210 + 150 * Math.cos(a), y = 110 + 40 * Math.sin(a), pts: P2[] = [];
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 14 : 34, b = rad(k * 36 - 90); pts.push([x + r * Math.cos(b), y + r * Math.sin(b)]); }
    p.poly(pts, "#ffd84a", 6);
  }
};

/** three jittering strain ticks on a 300 x 300 canvas */
export const fxCreak = (p: Pen, t: number) => {
  const j = 6 * Math.sin(t * 40);
  for (const a of [-30, 0, 30]) {
    const b = rad(a - 90);
    p.stroke([[150 + 70 * Math.cos(b) + j, 230 + 70 * Math.sin(b)], [150 + 100 * Math.cos(b) + 10 + j, 230 + 100 * Math.sin(b)],
      [150 + 130 * Math.cos(b) + j, 230 + 130 * Math.sin(b)]], 10);
  }
};

/** flat water ring (drawn top-down) on a 600 x 600 canvas; t in 0..1 */
export const fxRing = (p: Pen, t: number) => {
  // thin light water rings (white crest, pale blue trailing rings), thinning as they spread
  const g = p.g;
  for (let k = 0; k < 3; k++) {
    const u = t - k * 0.22;
    if (u <= 0 || u >= 1) continue;
    g.beginPath(); g.ellipse(300, 300, 60 + 230 * u, 60 + 230 * u, 0, 0, Math.PI * 2);
    g.strokeStyle = k === 0 ? "#f6fcff" : "#cfe8fa"; g.lineWidth = 9 * (1 - u) + 3; g.stroke();
  }
};

/** text-free sign on a 700 x 520 canvas: "no marching in step on the bridge". A bridge (deck + arch + piers), four
 *  identical pairs of marching legs in the same stride (in step), a bold red X over all of it. */
export const fxSign = (p: Pen) => {
  const g = p.g, RED = "#d42f2f";
  p.poly(rrect(14, 14, 686, 506, 40), "#f6ecd2", 0);
  p.poly(rrect(14, 14, 686, 506, 40), null, 14);
  // bridge: deck, stone arch underneath, two piers
  p.poly(rrect(70, 352, 630, 384, 8), "#8a5a3a", 9);
  g.beginPath(); g.moveTo(112, 470); g.quadraticCurveTo(350, 300, 588, 470);
  g.strokeStyle = INK; g.lineWidth = 16; g.lineCap = "round"; g.stroke();
  for (const x of [88, 612]) p.poly(rrect(x - 16, 384, x + 16, 470, 4), "#8a5a3a", 9);
  // four identical soldiers' legs mid-stride: same leg forward on every one = in step
  for (const x of [150, 278, 406, 534]) {
    p.poly(rrect(x - 30, 150, x + 30, 214, 14), "#357650", 9);                  // coat hem
    p.stroke([[x - 8, 210], [x + 34, 262], [x + 46, 338]], 15, INK);           // front leg
    p.stroke([[x + 6, 210], [x - 12, 274], [x - 36, 336]], 15, INK);           // back leg
    p.poly(rrect(x + 30, 330, x + 74, 350, 9), INK, 0);                          // boots point forward
    p.poly(rrect(x - 52, 328, x - 8, 348, 9), INK, 0);
  }
  // big red X
  for (const [a, b] of [[[96, 70], [604, 452]], [[604, 70], [96, 452]]] as [[number, number], [number, number]][]) {
    p.stroke([a, b], 58, "#ffffff");
    p.stroke([a, b], 42, RED);
  }
};

/** soft cartoon cloud on a 600 x 300 canvas */
export const fxCloud = (p: Pen, seed: number) => {
  const blobs: [number, number, number][] = [[150, 190, 80], [250, 150, 105], [360, 160, 95], [450, 195, 70], [300, 210, 90]];
  for (const [x, y, r] of blobs) p.ell(x + ((seed * 37) % 20) - 10, y, r, r * 0.8, "#ffffff", 0);
  p.ell(300, 235, 230, 40, "#ffffff", 0);
};

/** cast shadow on a 128 x 256 canvas: dark soft contact pool at the feet (y 205) and a softer tail that runs up the
 *  canvas = away from the sun, fading with distance; multiply colour (sRGB-encoded linear ratio), white = no change */
export const fxShadow = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 256);
  g.save(); g.filter = "blur(9px)";
  const lg = g.createLinearGradient(0, 205, 0, 22);
  lg.addColorStop(0, mix(col, WHITE, 0.08)); lg.addColorStop(0.55, mix(col, WHITE, 0.3)); lg.addColorStop(1, mix(col, WHITE, 0.85));
  g.fillStyle = lg;
  g.beginPath(); g.moveTo(40, 205); g.bezierCurveTo(36, 120, 46, 50, 64, 30); g.bezierCurveTo(82, 50, 92, 120, 88, 205); g.closePath(); g.fill();
  g.fillStyle = col; g.beginPath(); g.ellipse(64, 205, 30, 17, 0, 0, Math.PI * 2); g.fill();
  g.restore();
};

/** tight contact shadow right under the feet on a 128 x 128 canvas: dark core, short fall-off (multiply colour) */
export const fxContact = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.32, 0.02], [0.5, 0.22], [0.66, 0.58], [0.82, 0.88], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};

/** floating wooden plank, side-on, on a 320 x 110 canvas */
export const fxPlank = (p: Pen) => {
  p.poly(rrect(14, 30, 306, 78, 10), "#a8744a", 9);
  p.line([[40, 46], [150, 44], [270, 50]], "#7d5234", 4);
  p.line([[60, 62], [200, 64], [284, 60]], "#7d5234", 4);
  p.dot(36, 54, 5, INK); p.dot(284, 54, 5, INK);
};

/** floating marching drum (no text) on a 260 x 240 canvas: white shell, red hoops, ink zig-zag cord */
export const fxDrum = (p: Pen) => {
  p.poly(rrect(40, 70, 220, 190, 16), "#f1ece0", 9);
  p.poly(rrect(32, 58, 228, 86, 12), "#c9373a", 8);
  p.poly(rrect(32, 176, 228, 204, 12), "#c9373a", 8);
  p.line([[52, 88], [82, 172], [112, 88], [142, 172], [172, 88], [202, 172]], INK, 6);
  p.ell(130, 58, 98, 18, "#f7f3ea", 8);
};

/** soft ground contact blob on a 128 x 128 canvas, multiply colour (sRGB-encoded linear ratio) in the centre */
export const fxBlob = (p: Pen, col: string) => {
  const g = p.g;
  g.fillStyle = WHITE; g.fillRect(0, 0, 128, 128);
  // soft contact shadow: flat core, then a long smooth (roughly gaussian) fall-off to white = no change
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, k] of [[0, 0], [0.5, 0.04], [0.64, 0.18], [0.76, 0.42], [0.87, 0.72], [0.95, 0.92], [1, 1]] as const) gr.addColorStop(r, mix(col, WHITE, k));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
};
