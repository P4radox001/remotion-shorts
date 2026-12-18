// Rick-style 2D character (engine piece): a flat, outlined drawing with painted 2-3 tone shading, put on a camera-facing
// card that stands in a lit 3D set (research P066: flat contour-drawn figures in shaded 3D-looking sets; P146: figures are
// flat-filled and not relit by the set). Proportions, face and colours from D:\Ricks Clips\study\anatomy_report.md,
// timing from motion_report.md. Turning is drawn (features slide round the head, far eye smaller), never a 3D rotation.
import * as THREE from "three";

export const INK = "#271722";
export type P = [number, number];
export type Face = "deadpan" | "smug" | "dots" | "shock" | "worried" | "closed" | "happy" | "grin" | "gritted" | "frown" | "talk" | "angry";
export const FACES: Face[] = ["deadpan", "smug", "dots", "shock", "worried", "closed", "happy", "grin", "gritted", "frown", "talk", "angry"];
export type Look = {
  top: string; topStyle?: "zip" | "vest" | "shirt" | "stripes" | "plain"; accent?: string; buttons?: number; badge?: string;
  hair?: string; hairStyle?: "short" | "side" | "bun" | "bob" | "bald"; glasses?: "cat" | "round"; skin?: string;
  seed?: number;   // shapes the lopsided head and the hair tufts, so every character's head is its own
};
export type Pose = {
  turn?: number;        // -1 faces screen-left, 0 the lens, 1 screen-right (drawn turn, features slide)
  face?: Face; blink?: number; look?: number;   // look: pupils -1..1
  headTilt?: number;    // degrees, + = clockwise
  headBack?: number;    // startle: head thrown back (0..1)
  lean?: number;        // body lean, degrees, + = toward screen-right
  bob?: number;         // body drop in units (+ = down)
  handL?: P | null; handR?: P | null;   // hand targets in units from the sole centre (y up is negative); null = rest
  footL?: P; footR?: P; // foot positions [x, lift]
  sweat?: boolean;
};

// ---- measured proportions (units: HH = head height = 300) ----
const HH = 300, W = HH / 0.95, RX = W / 2, RY = HH / 2;
const HEAD_CY = -963 + RY;                  // head top at -963 (3.2 HH tall, sole at 0)
const CHIN = HEAD_CY + RY;                  // -663
const T_TOP = CHIN - 40, T_BOT = CHIN + 0.96 * HH, T_MAX = 0.69 * W / 2;   // torso: chin to -375, max half-width 109
const HIP_Y = T_BOT - 30, HIP_X = 0.29 * W / 2;
const SH_Y = CHIN + 30, SH_X = 0.29 * W;
const ARM = HH * 1.0, LEG = -HIP_Y;
const LW = 0.07 * W, AW = 0.065 * W, HAND = 0.068 * W;   // limbs 6-8 % W (P061, line_shape_report.md)
// outline measured on 60 reference heads: 5.0 % W on the lit side, 6.8 % on the shade side (line_shape_report.md)
const OUT_THIN = 0.096 * W, OUT_SHADE = 0.062 * W;   // stroke (half outside = 0.048 W) + ink copy offset toward the shade
const LIGHT: P = [-0.6, -0.8];   // painted key from the upper left
const SHADE: P = [-LIGHT[0], -LIGHT[1]];

const hex = (c: string) => new THREE.Color(c);
const mul = (c: string, k: number) => "#" + hex(c).multiplyScalar(k).getHexString();
const mix = (a: string, b: string, t: number) => "#" + hex(a).lerp(hex(b), t).getHexString();
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const DEG = Math.PI / 180;

/** two-bone joint between A and B (lengths L1, L2): of the two possible bends, the one with the higher score */
const joint = (A: P, B: P, L1: number, L2: number, score: (j: P) => number): P => {
  const dx = B[0] - A[0], dy = B[1] - A[1], n = Math.hypot(dx, dy) || 1e-6, d = clamp(n, 1, L1 + L2 - 0.5);
  const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const ux = dx / n, uy = dy / n;
  const j1: P = [A[0] + ux * a - uy * h, A[1] + uy * a + ux * h], j2: P = [A[0] + ux * a + uy * h, A[1] + uy * a - ux * h];
  return score(j1) >= score(j2) ? j1 : j2;
};
/** clamp a target to reach */
const reachTo = (A: P, B: P, L: number): P => {
  const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
  return d <= L - 1 ? B : [A[0] + (dx / d) * (L - 1), A[1] + (dy / d) * (L - 1)];
};

/** fill a path with the house outline: ink offset toward the shade side, the fill, then a thin ink stroke */
const inked = (g: CanvasRenderingContext2D, path: Path2D, fill: string | CanvasGradient, thin = OUT_THIN, off = OUT_SHADE) => {
  g.save(); g.translate(SHADE[0] * off, SHADE[1] * off); g.fillStyle = INK; g.fill(path); g.restore();
  g.lineWidth = thin; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(path);
  g.fillStyle = fill; g.fill(path);
};
/** a limb: ink tube with a thin lighter rim stripe on the lit side (the reference's 3D rim light) */
const limb = (g: CanvasRenderingContext2D, pts: P[], w: number) => {
  // rubber hose: a cubic whose handles run 85 % of the way to the joint, so the bend is a smooth round corner
  const path = () => { g.beginPath(); g.moveTo(...pts[0]); if (pts.length === 3) { const [a, e, b] = pts, k = 0.85; g.bezierCurveTo(a[0] + (e[0] - a[0]) * k, a[1] + (e[1] - a[1]) * k, b[0] + (e[0] - b[0]) * k, b[1] + (e[1] - b[1]) * k, b[0], b[1]); } else pts.slice(1).forEach((p) => g.lineTo(...p)); };
  g.lineCap = "round"; g.lineJoin = "round";
  path(); g.strokeStyle = INK; g.lineWidth = w; g.stroke();
  g.save(); g.translate(LIGHT[0] * w * 0.22, LIGHT[1] * w * 0.22); path(); g.strokeStyle = "rgba(160,140,158,0.35)"; g.lineWidth = w * 0.26; g.stroke(); g.restore();
};

// ---------------- torso ----------------
const torsoHalf = (s: number) => {   // s 0 (top, inside the head) .. 1 (round bottom)
  const c = 0.62;
  return s < c ? T_MAX * (0.8 + 0.2 * Math.sin((s / c) * Math.PI / 2)) : T_MAX * Math.sqrt(Math.max(0, 1 - ((s - c) / (1 - c)) ** 2));
};
const torsoPath = () => {
  const p = new Path2D(), N = 80, H = T_BOT - T_TOP;
  const sAt = (i: number) => 1 - (1 - i / N) ** 1.6;   // samples bunch up at the round bottom (no point)
  for (let i = 0; i <= N; i++) { const s = sAt(i); const x = -torsoHalf(s), y = T_TOP + s * H; i ? p.lineTo(x, y) : p.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const s = sAt(i); p.lineTo(torsoHalf(s), T_TOP + s * H); }
  p.closePath(); return p;
};
const drawTorso = (g: CanvasRenderingContext2D, lk: Look, turn: number) => {
  const path = torsoPath(), top = lk.top;
  // two tones: lit left, shade right (lit/shade ~ 1.6), soft terminator a little right of centre
  const gr = g.createLinearGradient(-T_MAX, 0, T_MAX, 0);
  gr.addColorStop(0, mix(top, "#ffffff", 0.1)); gr.addColorStop(0.45, top); gr.addColorStop(0.72, mul(top, 0.78)); gr.addColorStop(1, mul(top, 0.6));
  inked(g, path, gr);
  g.save(); g.clip(path);
  const wrapX = (y: number, u: number) => { const s = (y - T_TOP) / (T_BOT - T_TOP); return torsoHalf(clamp(s, 0, 1)) * Math.sin(clamp(u + turn * 0.9, -1.4, 1.4)); };
  const H = T_BOT - T_TOP, acc = lk.accent ?? "#f3ead8";
  const seam = (u: number, w: number, col: string) => { g.beginPath(); for (let i = 0; i <= 20; i++) { const y = T_TOP + (i / 20) * H; i ? g.lineTo(wrapX(y, u), y) : g.moveTo(wrapX(y, u), y); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  if (lk.topStyle === "stripes") { g.fillStyle = mul(acc, 1); for (let y = CHIN + 20; y < T_BOT; y += 46) g.fillRect(-T_MAX, y, 2 * T_MAX, 16); }
  const SW = 0.026 * W;   // seam / collar ink
  if (lk.topStyle === "vest") {   // open vest over a light shirt: shirt band down the middle
    g.beginPath(); for (let i = 0; i <= 20; i++) { const y = T_TOP + (i / 20) * H; g.lineTo(wrapX(y, -0.32), y); } for (let i = 20; i >= 0; i--) { const y = T_TOP + (i / 20) * H; g.lineTo(wrapX(y, 0.32), y); }
    g.fillStyle = acc; g.fill(); seam(-0.32, SW, INK); seam(0.32, SW, INK);
  }
  if (lk.topStyle === "zip") seam(0, SW, INK);
  if (lk.topStyle === "shirt" || lk.topStyle === "vest") {   // collar V
    const cx = wrapX(CHIN, 0); g.beginPath(); g.moveTo(cx - 34, CHIN - 6); g.lineTo(cx, CHIN + 42); g.lineTo(cx + 34, CHIN - 6); g.fillStyle = "#f6f2ea"; g.fill(); g.lineWidth = SW; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke();
  }
  const nb = lk.buttons ?? 0;
  for (let i = 0; i < nb; i++) { const y = CHIN + 60 + i * 46, x = wrapX(y, lk.topStyle === "vest" ? 0.42 : 0.06); g.beginPath(); g.arc(x, y, 0.022 * W, 0, 7); g.fillStyle = "#f4f1ea"; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); }
  if (lk.badge) { const y = CHIN + 70, x = wrapX(y, 0.5); g.fillStyle = lk.badge; g.fillRect(x - 26, y - 13, 52, 26); g.lineWidth = 6; g.strokeStyle = INK; g.strokeRect(x - 26, y - 13, 52, 26); }
  // head shadow under the chin, glossy streak on the lit flank, rim on the shade edge
  const hs = g.createRadialGradient(0, CHIN - 30, 10, 0, CHIN - 30, RX * 0.9); hs.addColorStop(0, "rgba(30,15,35,0.32)"); hs.addColorStop(1, "rgba(30,15,35,0)");
  g.fillStyle = hs; g.fillRect(-T_MAX, T_TOP, 2 * T_MAX, RX + 20);
  const sp = g.createLinearGradient(-T_MAX * 0.85, 0, -T_MAX * 0.4, 0); sp.addColorStop(0, "rgba(255,255,255,0)"); sp.addColorStop(0.5, "rgba(255,255,255,0.22)"); sp.addColorStop(1, "rgba(255,255,255,0)");
  g.filter = "blur(7px)"; g.fillStyle = sp; g.beginPath(); g.ellipse(-0.62 * T_MAX, (CHIN + T_BOT) / 2 + 10, 0.3 * T_MAX, (T_BOT - CHIN) * 0.36, 0, 0, Math.PI * 2); g.fill(); g.filter = "none";
  g.save(); g.translate(-7, -4); g.lineWidth = 6; g.strokeStyle = "rgba(255,240,250,0.16)"; g.stroke(path); g.restore();
  g.restore();
};

// ---------------- head, hair, face ----------------
// heads are lopsided potatoes, not ellipses: reference edge-vs-ellipse rms 5.6 % (ours was 3 %). Harmonics 3-5 with
// per-character phases give a flatter cheek, a squarish jaw and an off-centre chin; the hair cap follows the same shape.
const rnd = (s: number, k: number) => { const x = Math.sin(s * 91.7 + k * 47.3 + 3.1) * 43758.5453; return x - Math.floor(x); };
const headR = (th: number, sd: number) => 1
  + 0.022 * Math.cos(3 * th + 6.28 * rnd(sd, 1)) + 0.018 * Math.cos(4 * th + 0.4 * rnd(sd, 2)) + 0.01 * Math.cos(5 * th + 6.28 * rnd(sd, 3))
  - 0.02 * Math.max(0, Math.sin(th)) * Math.cos(2 * th);   // flatter, wider jaw
const headPt = (th: number, sd: number, grow = 0): P => { const r = headR(th, sd); return [(RX * r + grow) * Math.cos(th), (RY * r + grow) * Math.sin(th)]; };
const headPath = (sd: number) => {
  const p = new Path2D();
  for (let i = 0; i <= 140; i++) { const [x, y] = headPt((i / 140) * Math.PI * 2, sd); i ? p.lineTo(x, y) : p.moveTo(x, y); }
  p.closePath(); return p;
};
const headFill = (g: CanvasRenderingContext2D, skin?: string) => {
  const gr = g.createRadialGradient(-0.32 * RX, -0.38 * RY, 0, -0.1 * RX, -0.1 * RY, 1.32 * RX);
  const s = skin ?? "#fffefa";
  gr.addColorStop(0, s); gr.addColorStop(0.55, mix(s, "#ede0e7", 0.2)); gr.addColorStop(0.8, mix(s, "#ede0e7", 0.85)); gr.addColorStop(1, mix(s, "#c9bfcd", 1));
  return gr;
};
/** angle on the head outline at height y (left or right side) */
const angAt = (y: number, side: number, grow: number) => { const s = Math.asin(clamp(y / (RY + grow), -1, 1)); return side < 0 ? Math.PI - s : s; };
const hairPath = (style: string, turn: number, sd: number) => {
  const p = new Path2D(), grow = 0.025 * W;
  const fr = -RY + 0.24 * HH, side = -RY + 0.42 * HH, back = -RY + 0.66 * HH;
  const bob = style === "bob";
  const yl = bob ? RY * 0.45 : side + Math.max(0, turn) * (back - side);    // far side shows the back of the head
  const yr = bob ? RY * 0.45 : side + Math.max(0, -turn) * (back - side);
  const sx = turn * 0.2 * W;   // the parting/fringe slides with the face
  // the cap: the head shape grown a little, with a rough edge (small brushy bumps) and two or three tufts
  const a0 = angAt(yl, -1, grow), a1 = angAt(yr, 1, grow) + Math.PI * 2, N = 120;
  const tufts = [Math.PI * (1.5 + 0.12 * (rnd(sd, 5) - 0.5)) - turn * 0.25, Math.PI * (1.18 + 0.05 * rnd(sd, 6)), Math.PI * (1.8 + 0.05 * rnd(sd, 7))];
  for (let i = 0; i <= N; i++) {
    const th = a0 + (a1 - a0) * (i / N);
    let bump = 0.004 * W * Math.sin(11 * th + 6 * rnd(sd, 8)) + 0.0025 * W * Math.sin(19 * th + 6 * rnd(sd, 9));
    tufts.forEach((t, k) => { const d = Math.atan2(Math.sin(th - t), Math.cos(th - t)); bump += (k ? 0.012 : 0.026) * W * Math.exp(-((d / 0.06) ** 2)); });
    const [x, y] = headPt(th, sd, grow + bump); i ? p.lineTo(x, y) : p.moveTo(x, y);
  }
  const [xr] = headPt(a1, sd, grow), [xl] = headPt(a0, sd, grow);
  // sideburn point, then the fringe: one swept curve, slightly uneven, with a notch where the parting meets it
  p.lineTo(xr - 6, yr + 18); p.lineTo(xr - 16, yr + 2);
  if (bob) { p.quadraticCurveTo(xr - 30, fr, sx + 40, fr - 6); p.quadraticCurveTo(sx - 60, fr + 10, xl + 18, yl); p.closePath(); return p; }
  const sw = style === "side" ? -1 : 1, px = sx - sw * 0.2 * W;
  const B = (u: number): P => {   // the fringe bezier from right to left
    const c1: P = [xr * 0.62 + sx * 0.3, fr + (sw > 0 ? -22 : -60)], c2: P = [xl * 0.5 + sx * 0.3, fr + (sw > 0 ? -60 : -22)], a: P = [xr - 16, yr + 2], b: P = [xl + 16, yl + 2];
    const v = 1 - u; return [v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * b[0], v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * b[1]];
  };
  for (let i = 1; i <= 60; i++) {
    const u = i / 60; let [x, y] = B(u);
    y += 0.009 * W * Math.sin(u * 17 + 5 * rnd(sd, 10));                       // uneven edge
    y -= 0.045 * W * Math.exp(-(((x - px) / 10) ** 2));                         // notch at the parting
    p.lineTo(x, y);
  }
  p.lineTo(xl + 6, yl + 18); p.lineTo(xl, yl);
  p.closePath(); return p;
};
const drawHair = (g: CanvasRenderingContext2D, lk: Look, turn: number) => {
  const style = lk.hairStyle ?? "short"; if (style === "bald") return;
  const sd = lk.seed ?? 1, col = lk.hair ?? "#7c4821", path = hairPath(style, turn, sd);
  const gr = g.createLinearGradient(-RX * 0.6, -RY, RX * 0.7, RY * 0.2);
  gr.addColorStop(0, mix(col, "#ffffff", 0.12)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.62));
  inked(g, path, gr);
  g.save(); g.clip(path);
  // brushy texture: long darker strand strokes and broad lighter bands that follow the cap's curve, uneven widths
  const sw = style === "side" ? -1 : 1, px = turn * 0.2 * W - sw * 0.2 * W, fr = -RY + 0.24 * HH;
  g.lineCap = "round";
  for (let k = 0; k < 9; k++) {
    const r = 0.55 + 0.42 * (k / 8), a0 = Math.PI * (1.06 + 0.1 * rnd(sd, 20 + k)), a1 = Math.PI * (1.6 + 0.3 * rnd(sd, 30 + k));
    g.strokeStyle = mul(col, 0.58); g.globalAlpha = 0.5 + 0.3 * rnd(sd, 40 + k); g.lineWidth = 2.5 + 3 * rnd(sd, 50 + k);
    g.beginPath(); g.ellipse(turn * 0.06 * W, 0, RX * r, RY * r, 0, a0, a1); g.stroke();
  }
  g.strokeStyle = mix(col, "#fff2e0", 0.5);
  for (const [a0, a1, r, w, al] of [[1.1, 1.3, 0.84, 13, 0.45], [1.32, 1.47, 0.9, 10, 0.4], [1.16, 1.24, 0.66, 7, 0.3], [1.5, 1.62, 0.8, 6, 0.22]]) {
    g.globalAlpha = al; g.lineWidth = w; g.beginPath(); g.ellipse(turn * 0.06 * W, 0, RX * r, RY * r, 0, Math.PI * a0, Math.PI * a1); g.stroke();
  }
  g.globalAlpha = 1;
  // the parting: a heavy ink line from the crown down to the notch in the fringe
  g.strokeStyle = INK; g.lineWidth = 0.022 * W;
  g.beginPath(); g.moveTo(px - 10, -RY - 20); g.quadraticCurveTo(px - 2, (fr - RY) / 2, px, fr - 0.03 * W); g.stroke();
  g.restore();
};const drawBun = (g: CanvasRenderingContext2D, lk: Look, turn: number) => {
  if (lk.hairStyle !== "bun") return;
  const col = lk.hair ?? "#7c4821", p = new Path2D(); p.ellipse(-turn * 0.18 * W, -RY - 34, 52, 46, 0, 0, Math.PI * 2);
  const gr = g.createRadialGradient(-turn * 0.18 * W - 15, -RY - 50, 4, -turn * 0.18 * W, -RY - 34, 60); gr.addColorStop(0, mix(col, "#ffffff", 0.15)); gr.addColorStop(1, mul(col, 0.7));
  inked(g, p, gr);
};

// face marks are heavy (reference lid line ~3.5 % W, brows ~5 % W thick): FL is the face line weight
const FL = 0.034 * W;
const eyeBlink = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { g.beginPath(); g.moveTo(x - 26 * s, y); g.lineTo(x + 26 * s, y); g.lineWidth = FL; g.stroke(); };
/** brow: a thick slanted bar with blunt ends, inner end thicker (0.056 W -> 0.036 W), 0.19 W long, a slight arch;
 *  a > 0 drops the inner end (angry), a < 0 lifts it */
const brow = (g: CanvasRenderingContext2D, x: number, y: number, s: number, side: number, a: number) => {
  const L = (0.19 * W * s) / 2, dy = L * Math.tan(a * DEG), ti = 0.028 * W, to = 0.018 * W;
  const ix = x - side * L, iy = y + dy, ox = x + side * L, oy = y - dy, mx = x, my = y - 7;
  g.beginPath(); g.moveTo(ix, iy - ti); g.quadraticCurveTo(mx, my - (ti + to) / 2, ox, oy - to); g.lineTo(ox, oy + to);
  g.quadraticCurveTo(mx, my + (ti + to) / 2, ix, iy + ti); g.closePath();
  g.lineJoin = "round"; g.lineWidth = 4; g.fill(); g.stroke();
};const drawFace = (g: CanvasRenderingContext2D, lk: Look, po: Pose) => {
  const turn = po.turn ?? 0, face = po.face ?? "deadpan", shut = (po.blink ?? 0) > 0.5;
  const sx = turn * 0.2 * W, dx = 0.135 * W * (1 - 0.22 * Math.abs(turn));
  const EY = -RY + 0.5 * HH, BY = -RY + 0.335 * HH, MY = -RY + 0.72 * HH;
  const far = (side: number) => (side * turn < 0 ? 1 - 0.15 * Math.abs(turn) : 1);   // the eye on the far side wraps smaller
  const lk2 = (po.look ?? 0) * 6 + turn * 4;
  g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
  for (const side of [-1, 1]) {
    const x = sx + side * dx, s = far(side);
    if (shut || face === "closed") { eyeBlink(g, x, EY, s * (face === "closed" ? 1 : 0.9)); continue; }
    switch (face) {
      case "deadpan": case "talk": {   // half-lid: lid line + half disc below it
        g.beginPath(); g.ellipse(x + lk2, EY - 2, 0.058 * W * s, 0.052 * W, 0, 0, Math.PI); g.fill();
        g.beginPath(); g.moveTo(x - 0.1 * W * s, EY - 3); g.lineTo(x + 0.1 * W * s, EY - 3); g.lineWidth = FL; g.stroke(); break;
      }
      case "smug": {
        g.beginPath(); g.ellipse(x + lk2, EY - 2, 0.078 * W * s, 0.054 * W, 0, 0, Math.PI); g.fill();
        g.beginPath(); g.moveTo(x - 0.1 * W * s, EY - 3 + side * 2); g.lineTo(x + 0.1 * W * s, EY - 3 - side * 2); g.lineWidth = FL; g.stroke(); break;
      }
      case "shock": {
        g.beginPath(); g.arc(x, EY - 4, 0.115 * W * s, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = 0.03 * W; g.stroke(); g.fillStyle = INK;
        g.beginPath(); g.arc(x + lk2 * 0.6 - side * 5, EY + 4, 0.025 * W * s, 0, Math.PI * 2); g.fill(); break;
      }
      case "happy": case "grin": {
        g.beginPath(); g.moveTo(x - 25 * s, EY + 7); g.quadraticCurveTo(x, EY - 22, x + 25 * s, EY + 7); g.lineWidth = FL; g.stroke(); break;
      }
      default: { g.beginPath(); g.ellipse(x + lk2, EY, 0.047 * W * s, 0.064 * W, 0, 0, Math.PI * 2); g.fill(); }
    }
  }
  // brows
  const bAng: Partial<Record<Face, [number, number]>> = { shock: [-14, -14], worried: [-18, -18], angry: [22, 22], gritted: [20, 20], frown: [12, 12], smug: [0, -10], talk: [6, -4], deadpan: [0, 0] };
  const bRaise: Partial<Record<Face, [number, number]>> = { shock: [-10, -10], worried: [-6, -6], smug: [6, -10], dots: [-4, -4], happy: [-6, -6], grin: [-8, -8] };
  for (const side of [-1, 1]) {
    const i = side < 0 ? 0 : 1, s = far(side), a = (bAng[face] ?? [0, 0])[i], r = (bRaise[face] ?? [0, 0])[i];
    brow(g, sx + side * dx * 1.02, BY + r, s, side, a);
  }
  // mouth
  const mx = sx * 1.05, mw = (k: number) => k * W;
  g.lineWidth = FL;
  switch (face) {
    case "deadpan": case "dots": case "closed": g.beginPath(); g.moveTo(mx - mw(0.06), MY); g.lineTo(mx + mw(0.06), MY); g.stroke(); break;
    case "smug": g.beginPath(); g.moveTo(mx - mw(0.04), MY + 2); g.quadraticCurveTo(mx + mw(0.04), MY + 12, mx + mw(0.1), MY - 6); g.stroke(); break;
    case "happy": g.beginPath(); g.moveTo(mx - mw(0.09), MY - 6); g.quadraticCurveTo(mx, MY + 20, mx + mw(0.09), MY - 6); g.stroke(); break;
    case "shock": case "worried": {
      const w2 = face === "shock" ? mw(0.145) : mw(0.08); g.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, x = mx - w2 + 2 * w2 * u, y = MY + 6 * Math.sin(u * Math.PI * 4); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.lineWidth = FL * 0.9; g.stroke(); break;
    }
    case "frown": g.beginPath(); g.moveTo(mx - mw(0.075), MY + 8); g.quadraticCurveTo(mx, MY - 16, mx + mw(0.075), MY + 8); g.stroke(); break;
    case "angry": g.beginPath(); g.moveTo(mx - mw(0.07), MY + 6); g.quadraticCurveTo(mx, MY - 6, mx + mw(0.07), MY + 6); g.stroke(); break;
    case "talk": case "grin": {
      const w2 = face === "grin" ? mw(0.215) : mw(0.15), h2 = face === "grin" ? 0.13 * W : 0.08 * W;
      const p = new Path2D(); p.moveTo(mx - w2, MY - 8); p.lineTo(mx + w2, MY - 8); p.quadraticCurveTo(mx + w2, MY - 8 + h2 * 1.3, mx, MY - 8 + h2 * 1.3); p.quadraticCurveTo(mx - w2, MY - 8 + h2 * 1.3, mx - w2, MY - 8); p.closePath();
      g.fillStyle = "#6b1f2c"; g.fill(p);
      g.save(); g.clip(p);
      if (face === "grin") { g.fillStyle = "#ffffff"; g.fillRect(mx - w2, MY - 8, 2 * w2, h2 * 0.42); g.strokeStyle = INK; g.lineWidth = 4.5; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(mx + k * w2 / 4, MY - 8); g.lineTo(mx + k * w2 / 4, MY - 8 + h2 * 0.42); g.stroke(); } }
      else { g.fillStyle = "#e0707e"; g.beginPath(); g.ellipse(mx, MY - 8 + h2 * 1.3, w2 * 0.6, h2 * 0.5, 0, 0, Math.PI * 2); g.fill(); }
      g.restore(); g.lineWidth = FL; g.strokeStyle = INK; g.stroke(p); g.fillStyle = INK; break;
    }
    case "gritted": {
      const w2 = mw(0.15), h2 = 0.1 * W; g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(mx - w2, MY - h2 / 2, 2 * w2, h2, 10); g.fill(); g.lineWidth = FL; g.stroke();
      g.lineWidth = 4.5; g.beginPath(); g.moveTo(mx - w2, MY); g.lineTo(mx + w2, MY); for (let k = -3; k <= 3; k++) { g.moveTo(mx + k * w2 / 4, MY - h2 / 2); g.lineTo(mx + k * w2 / 4, MY + h2 / 2); } g.stroke(); g.fillStyle = INK; break;
    }
  }
  if (po.sweat || face === "shock" || face === "worried") {   // blue sweat drop on the shade side of the brow
    const x = sx + 0.36 * W, y = BY - 4; g.beginPath(); g.moveTo(x, y - 26); g.quadraticCurveTo(x + 16, y, x, y + 10); g.quadraticCurveTo(x - 16, y, x, y - 26);
    g.fillStyle = "#8fc8f0"; g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = INK;
  }
  if (lk.glasses) {
    g.lineWidth = 0.034 * W;
    for (const side of [-1, 1]) {
      const x = sx + side * dx, s = far(side); g.beginPath();
      if (lk.glasses === "round") g.ellipse(x, EY - 2, 0.09 * W * s, 0.085 * W, 0, 0, Math.PI * 2);
      else { const o = side; g.moveTo(x - o * 0.085 * W * s, EY - 0.05 * W); g.lineTo(x + o * 0.13 * W * s, EY - 0.1 * W); g.lineTo(x + o * 0.1 * W * s, EY + 0.03 * W); g.quadraticCurveTo(x, EY + 0.08 * W, x - o * 0.08 * W * s, EY + 0.04 * W); g.closePath(); }
      g.fillStyle = "rgba(255,255,255,0.15)"; g.fill(); g.stroke();
    }
    g.beginPath(); g.moveTo(sx - dx + 0.08 * W, EY - 12); g.lineTo(sx + dx - 0.08 * W, EY - 12); g.lineWidth = 6; g.stroke(); g.fillStyle = INK;
  }
};

// ---------------- the whole figure ----------------
export const restHand = (side: number, turn = 0): P => [side * (0.4 * W) * (1 - 0.25 * Math.abs(turn)) + turn * 14, T_BOT + 22];
export const shoulder = (side: number, turn = 0): P => [side * SH_X * (1 - 0.35 * Math.abs(turn)) + turn * 0.06 * W, SH_Y];
/** named hand targets (units from the sole centre); side -1 = screen-left hand */
export const GEST = {
  hip: (s: number): P => [s * 0.3 * W, -480],
  point: (s: number): P => [s * 1.0 * W, -650],
  raise: (s: number): P => [s * 0.62 * W, -700],
  chin: (s: number): P => [s * 0.1 * W, CHIN + 8],
  shrug: (s: number): P => [s * 0.6 * W, -610],
  present: (s: number): P => [s * 0.85 * W, -560],
  holdUp: (s: number): P => [s * 0.62 * W, -930],
  behindHead: (s: number): P => [s * 0.42 * W, -880],
};
export const H_HEIGHT = HH;

/** draw one figure with the sole centre at (0,0) */
export const drawRick = (g: CanvasRenderingContext2D, lk: Look, po: Pose) => {
  const turn = clamp(po.turn ?? 0, -1, 1), bob = po.bob ?? 0, lean = (po.lean ?? 0) * DEG;
  // legs first (behind the torso), hips ride the bob; the far leg is drawn first
  const hip = (s: number): P => [s * HIP_X * (1 - 0.45 * Math.abs(turn)), HIP_Y + bob];
  const footDef = (s: number): P => [s * (Math.abs(turn) > 0.5 ? 0.06 : 0.15) * W + turn * 10, 0];
  const legs: [number, P][] = [[-1, po.footL ?? [footDef(-1)[0], 0]], [1, po.footR ?? [footDef(1)[0], 0]]];
  const order = turn > 0 ? legs : [...legs].reverse();
  for (const [s, f] of order) {
    const H = hip(s), F: P = [f[0], -f[1]], dirT = Math.abs(turn) > 0.4 ? Math.sign(turn) : s;
    const E = joint(H, F, LEG / 2, LEG / 2 + 1, (j) => j[0] * dirT);   // knee forward (side) / outward (front)
    limb(g, [H, E, F], LW);
    const fd = Math.abs(turn) > 0.4 ? Math.sign(turn) : s * 0.85, fl = 0.17 * W;
    g.lineCap = "round"; g.strokeStyle = INK; g.lineWidth = LW * 1.15; g.beginPath(); g.moveTo(F[0] - fd * 4, F[1] - 7); g.lineTo(F[0] + fd * fl, F[1] - 4 + (f[1] > 0 ? -f[1] * 0.1 : 0)); g.stroke();
  }
  // body group: lean about the hips
  g.save(); g.translate(0, bob); g.translate(0, HIP_Y); g.rotate(lean); g.translate(0, -HIP_Y);
  const arm = (s: number, t?: P | null) => {
    const S = shoulder(s, turn); let Hd: P = t ?? restHand(s, turn);
    Hd = [Hd[0], Hd[1] - bob]; Hd = reachTo(S, Hd, ARM);
    const E = joint(S, Hd, ARM / 2, ARM / 2, (j) => j[0] * s + 0.6 * j[1]);   // elbow out and down
    limb(g, [S, E, Hd], AW);
    g.beginPath(); g.arc(Hd[0], Hd[1], HAND, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(Hd[0] + LIGHT[0] * HAND * 0.35, Hd[1] + LIGHT[1] * HAND * 0.35, HAND * 0.32, 0, Math.PI * 2); g.fillStyle = "rgba(160,140,158,0.45)"; g.fill();
  };
  const farSide = turn > 0.25 ? -1 : turn < -0.25 ? 1 : 0;
  const hands: Record<number, P | null | undefined> = { [-1]: po.handL, [1]: po.handR };
  if (farSide) arm(farSide, hands[farSide]);   // far arm behind the body
  drawTorso(g, lk, turn);
  // head: tilt about the chin, startle throws it back
  g.save(); g.translate(0, HEAD_CY); g.translate(0, RY); g.rotate(((po.headTilt ?? 0) - (po.headBack ?? 0) * 15 * Math.sign(turn || 1)) * DEG); g.translate(0, -RY - (po.headBack ?? 0) * 10);
  drawBun(g, lk, turn);
  inked(g, headPath(lk.seed ?? 1), headFill(g, lk.skin));
  drawHair(g, lk, turn);
  drawFace(g, lk, po);
  g.restore();
  for (const s of [-1, 1]) if (s !== farSide) arm(s, hands[s]);
  g.restore();
};

/** a walk cycle pose: phase 0..1 per two steps, dir = facing (-1, 0, 1); feet planted while in contact */
export const walkPose = (phase: number, turn: number, stride = 0.34 * W): Pose => {
  const ph = ((phase % 1) + 1) % 1, side = Math.abs(turn) > 0.5;
  const foot = (p: number): P => {
    if (!side) { const l = Math.max(0, Math.sin(p * Math.PI * 2)) * 34; return [0, l]; }
    const d = Math.sign(turn);
    if (p < 0.5) return [d * stride * (1 - 4 * p), 0];                     // planted: slides back as the body moves on
    const u = (p - 0.5) * 2, e = u * u * (3 - 2 * u);
    return [d * stride * (-1 + 2 * e), Math.sin(u * Math.PI) * 46];        // swing with a high knee
  };
  const a = foot(ph), b = foot((ph + 0.5) % 1);
  const fx = (s: number) => (side ? 0 : s * 0.15 * W);
  // head highest at the wide stride, lowest at passing (two bobs per cycle)
  const bob = 14 * (1 - Math.abs(Math.cos(ph * Math.PI * 2))) - 4;
  const sw = Math.sin(ph * Math.PI * 2) * 0.12 * W;
  const d = Math.sign(turn) || 1;
  return {
    turn, bob, lean: side ? d * 6 : 0,
    footL: [a[0] + fx(-1), a[1]], footR: [b[0] + fx(1), b[1]],
    handL: side ? [restHand(-1, turn)[0] - d * sw, restHand(-1, turn)[1] + 4] : undefined,
    handR: side ? [restHand(1, turn)[0] + d * sw, restHand(1, turn)[1] + 4] : undefined,
  };
};
/** blink: half / shut / shut / half every few seconds; swaps can be hidden under extra blinks */
export const blink4 = (f: number, seed: number, extra: number[] = []) => {
  const lids = [0.5, 1, 1, 0.5], period = 55 + (seed * 17) % 40, k = (f + seed * 13) % period;
  let v = k < 4 ? lids[k] : 0;
  for (const e of extra) { const j = f - (e - 2); if (j >= 0 && j < 4) v = Math.max(v, lids[j]); }
  return v;
};

// ---------------- the card in the 3D set ----------------
export const SU = 1.75 / 963;          // metres per unit: the figure is ~1.75 m
const CW = 1000, CH = 1100, SOLE = 1060;
let blobTex: THREE.CanvasTexture | undefined;
export class RickCard {
  group = new THREE.Group(); mesh: THREE.Mesh; blob: THREE.Mesh; cv = document.createElement("canvas"); tex: THREE.CanvasTexture; res: number;
  constructor(res = 1) {
    this.res = res; this.cv.width = CW * res; this.cv.height = CH * res;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(CW * SU, CH * SU); geo.translate(0, (CH / 2 - SOLE) * -SU, 0);
    // flat: the painted values are the figure's light (not relit by the set), and no tone mapping shifts the ink
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, toneMapped: false }));
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5, side: THREE.DoubleSide });
    if (!blobTex) {
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.55, "rgba(0,0,0,0.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
    }
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.26), new THREE.MeshBasicMaterial({ color: "#2a1c30", alphaMap: blobTex, transparent: true, opacity: 0.4, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.006;
    this.group.add(this.mesh, this.blob);
  }
  draw(lk: Look, po: Pose) {
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(this.res, 0, 0, this.res, (CW / 2) * this.res, SOLE * this.res);
    drawRick(g, lk, po);
    this.tex.needsUpdate = true;
  }
  /** stand at (x, z) turned to the camera */
  place(x: number, z: number, cam: THREE.Vector3, visible = true) {
    this.group.visible = visible; this.group.position.set(x, 0, z);
    this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z);
  }
}
