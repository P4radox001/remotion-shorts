// Rick-style 2D character (engine piece): a flat, outlined drawing with painted 2-3 tone shading, put on a camera-facing
// card that stands in a lit 3D set (research P066: flat contour-drawn figures in shaded 3D-looking sets; P146: figures are
// flat-filled and not relit by the set). Proportions, face and colours from D:\Ricks Clips\study\anatomy_report.md,
// timing from motion_report.md. Turning is drawn (features slide round the head, far eye smaller), never a 3D rotation.
import * as THREE from "three";
import { TRACED, HAND_CAPS, HAND_TORSO, BALD_HEAD, BALD_RI, BALD_TK } from "./rickTraced";

export const INK = "#302128";   // measured ink core on 58 reference heads (ink_report.md)
export type P = [number, number];
export type Face = "deadpan" | "smug" | "dots" | "shock" | "worried" | "closed" | "happy" | "grin" | "gritted" | "frown" | "talk" | "angry";
export const FACES: Face[] = ["deadpan", "smug", "dots", "shock", "worried", "closed", "happy", "grin", "gritted", "frown", "talk", "angry"];
/** our own haircuts (not traced from anyone): each is a hairline across the round head, the hair is everything above
 *  it, painted inside the head outline (hair never pokes out past the head) */
export type Cut = "crop" | "fringe" | "swoop" | "curly" | "sides" | "part" | "bowl" | "quiff" | "spiky" | "combover" | "tufts" | "pompadour" | "afro" | "long" | "mullet" | "topknot";
/** where things sit on the torso: x(u, y) for a point u radians round the body from the front, y down from the chin; both in rick2d units */
export type TorsoFrame = { x: (u: number, y: number) => number; seen: (u: number) => boolean; chin: number; bottom: number; W: number; turn: number; back: boolean; top: string; light: number; shade: (q: Path2D) => void };   // shade: lays the body light on one garment piece, before its ink
export type Look = {
  // the measured flat finish (2026-12-22, STYLE_TEMPLATE.md): three flat zones across the cloth, no folds or seams, arms
  // rooted inside the body, plain ink hands. Off by default, so older looks draw as before
  clean?: boolean;
  garment?: (g: CanvasRenderingContext2D, t: TorsoFrame) => void;   // clean only: flat garment shapes drawn on the cloth, under the light (template/garments.ts)
  rim?: string;   // clean only: the pale line of a light behind the figure, inside the ink on the shade side
  plainCloth?: boolean;   // no seams, folds or hem: only the round shading (most reference tops)
  farLegInk?: string;   // paler ink for the far leg of a turned figure
  bodyInk?: [lit: number, shade: number];   // torso outline in W, for heads wider than the plain one
  // Optional portrait in the local head frame. Origin at the face centre, chin at y=150.
  portrait?: (g: CanvasRenderingContext2D, pose: Pose, turn: number) => void;
  limbInk?: { arm: number; leg: number; angular?: boolean };  // per-look multipliers, independent of facial and garment lines
  top: string; topStyle?: "zip" | "vest" | "shirt" | "stripes" | "plain"; accent?: string; buttons?: number; badge?: string;
  hair?: string; hairStyle?: "short" | "side" | "bun" | "bob" | "bald"; glasses?: "cat" | "round" | "shades"; skin?: string;
  // head markers (research P063: 67 of 72 characters wear headwear; moustache/beard 33 of 72 and glasses 35 of 72 are
  // the secondary markers; the leads differ by headwear plus the colour of the one torso garment)
  hat?: { kind: HatKind; color: string; accent?: string };
  mustache?: string;
  // costume details (reference: Kyle's KYLE tag + fish patch, the lottery man's ID card on a red lanyard and tie, quilted
  // armour, belts): one or two per character, drawn in the light line family
  nameTag?: string; patch?: string; lanyard?: string; cardDrop?: number; tie?: string; quilt?: boolean; belt?: string;
  apron?: string;   // a shop apron over the top (our umbrella story: Mr. Hollis)
  // a fabric pattern on the torso garment (HAIR_CLOTHES_ERAS_REFERENCE.md): lines bend round the bean, drawn in
  // patternColor (default: the accent colour)
  pattern?: "pinstripe" | "breton" | "plaid" | "gingham" | "dots" | "floral"; patternColor?: string;
  overalls?: string;                 // denim bib overalls over the top (the top shows above the bib and on the sides)
  lapels?: "notch" | "peak";         // a suit jacket front: shirt V (accent) and two lapels; peak = formal
  double?: boolean;                  // double-breasted: two rows of buttons (with lapels)
  hiVis?: boolean;                   // reflective silver bands across the body and over the shoulders
  epaulettes?: string;               // shoulder boards (uniforms), with gold stripes
  shoes?: { kind: "boots" | "sandals" | "dress" | "sneakers"; color: string };   // optional; most reference figures have bare ink feet
  armor?: boolean;                   // plate armour on the torso (the top colour is the metal): plates, a ridge, rivets, a hard glint
  robe?: string;                     // a royal robe: cloak panels down both sides with an ermine trim
  kimono?: string;                   // a kimono front: crossed collar (accent) and a wide sash in this colour
  // a suit over the limbs (study/knight: the reference knight's arms and legs are steel tubes, not ink sticks):
  // plate = polished segmented tubes, round elbow and knee cops, gauntlets (knights, robots);
  // padded = soft thick sleeves with fold rings and gloves (astronauts, divers, firefighters)
  light?: "left" | "right";   // where the light comes from (default left): moves the heavy outline, shading and glints
  suit?: { kind: "plate" | "padded"; color: string };
  gorget?: boolean;                  // stacked steel rings under the chin
  cape?: string;                     // a cape behind the body to the knees, gold scalloped hem
  crest?: string;                    // a small heraldic shield on the chest (field colour; a white diagonal band)
  sword?: boolean;                   // a sword hanging at the hip: brown scabbard, gold guard and pommel
  seed?: number;
  tmpl?: "kyle" | "gone" | "wrong";
  hairVol?: number;     // hair standing a little proud of the head (head widths, ~0.03); 0 = painted inside the outline
  eyes?: "a" | "b" | "c" | "d";
  hairUp?: number;   // raise the front hairline by this many head widths (more forehead, room for the brows)   // d = the expression sheet the user sent (2026-12-20): lidded eye whites, low dash mouth   // face options (2026-12-20): a = current; b = eyes 1.25x and brows 0.03 W higher; c = b with an eye white under the lid and a catchlight
  cut?: Cut;            // our own haircut, painted inside the measured round head (needs hairStyle "bald")
  build?: Build | "average" | "slim" | "heavy" | "small" | "long";   // body shape (BUILDS); the head never changes   // which traced head + hair cap (rickTraced.ts); default from hairStyle
};
/** a speaking mouth: opening, width and closed teeth, each 0..1; changes on every frame (template heads only) */
export type Lip = { o: number; w: number; t: number };
export type Pose = {
  lip?: Lip;
  farLeg?: 1 | -1;   // which leg is the far one, when a crossing step has swapped the sides
  kneeIK?: boolean;   // always solve the knee from the leg length (stepping), never snap a nearly stretched leg straight
  armsFront?: boolean;   // both raised arms are drawn over the head (cheering); by default a hand above the head passes behind it
  frontArm?: 1 | -1;   // turned figures: which arm is in front of the body (default: the one opposite the facing side; c28 and c17 sometimes use the other)
  elbowL?: P; elbowR?: P;   // place an elbow by hand (the arm may be foreshortened, as in the references: elbow low by the side, forearm folded in)
  light?: "left" | "right";   // where the light comes from in this frame; overrides look.light, so a scene can move it
  turn?: number;        // -1 faces screen-left, 0 the lens, 1 screen-right (drawn turn, features slide)
  face?: Face; blink?: number; look?: number;   // look: pupils -1..1
  headTilt?: number;    // degrees, + = clockwise
  headBack?: number;    // startle: head thrown back (0..1)
  lean?: number;        // body lean, degrees, + = toward screen-right
  bob?: number;         // body drop in units (+ = down)
  handL?: P | null; handR?: P | null;   // hand targets in units from the sole centre (y up is negative); null = rest
  footL?: P; footR?: P; // foot positions [x, lift]
  kneeShift?: P; // horizontal pose offsets for the left and right knees
  elbowsOut?: boolean; // stage raised arms outside the silhouette
  sweat?: boolean;
  mark?: "blush" | "question" | "vein" | "sparkle";   // face style d extras
  mouth?: number;
  tint?: Tint;          // a state recolour of the face or the whole figure (research P146/P155); none in daylight (P179)       // a talking mouth shape 0-5 (talkMouth), drawn instead of the face's own mouth: only for quoted lines
  prop?: { kind: PropKind; hand: -1 | 1 | 0; angle?: number; color?: string; size?: number };   // hand 0: both hands   // something held, drawn with the figure (P072/P176)
  jitter?: P;           // whole-figure shake offset for this frame (shakeAt; research P093)
  shakeLines?: boolean; // thin curved shake lines beside the head (V10)
  hatOff?: { t: number; dir?: 1 | -1 };   // the hat was knocked off t frames ago: it lifts, spins and lands (research P085)
  back?: boolean;       // seen from behind: no face, hair down to the nape, plain back of the shirt
  shiftX?: number;      // whole-figure sideways shift (walk surge/sway); planted feet are given already compensated
  kneeIn?: number;     // the side (-1/1) whose knee bends inward: the free leg of a relaxed stance
  sit?: number;         // seated: seat height in units from the floor (seatFor(build) bends the knees square); hips drop onto it, knees bend
};

// ---- measured proportions (units: HH = head height = 300) ----
const HH = 300, W = HH / 0.95, RX = W / 2, RY = HH / 2;
// torso measured on the cop and the blue-shirt man (HAND_TORSO): 0.81 head widths long below the chin; the legs take
// the 0.25 W the torso lost, so the figure stands as tall as before
// body build (research: torso 42 %..100 % of head width, 47-147 % of head height; figure 2.6-4.7 heads tall): the head
// stays the same, the torso is scaled in width (w) and length (len), the legs in length (leg)
export type Build = { w: number; len: number; leg: number; pts?: number[] };   // pts: an own torso outline (x, y pairs like HAND_TORSO)
export const BUILDS: Record<string, Build> = {
  average: { w: 1, len: 1, leg: 1 },
  slim: { w: 0.78, len: 1, leg: 1.1 },
  heavy: { w: 1.45, len: 1.12, leg: 0.8 },
  small: { w: 0.85, len: 0.72, leg: 0.55 },
  long: { w: 1.02, len: 1.4, leg: 0.85 },
};
let BW = 1, BL = 1;
let T_LEN = 0.81 * W, LEG_LEN = 1.3 * W;   // torso bottom to sole 1.2-1.3 W on the references
let CHIN = -(LEG_LEN + T_LEN), HEAD_CY = CHIN - RY;
let T_TOP = CHIN - 0.12 * W, T_BOT = CHIN + T_LEN, T_MAX = 0.3 * W;
let HIP_Y = T_BOT - 30, HIP_X = 0.125 * W;   // legs leave the torso close together and splay to the feet (an A)
let SH_Y = CHIN - 0.01 * W;   // arms leave the body right where it comes out from under the head (no neck between)
let ARM = HH * 1.0, LEG = -HIP_Y;
// limbs measured on four full-body references (study/limbs_compare.jpg): arms 0.035-0.04 W, legs 0.04-0.05 W (a heavy
// build 0.06), hand balls 0.10-0.12 W across with a small light spot, L feet about 0.19 W long
let LW = 0.052 * W; const AW = 0.053 * W, HAND = 0.055 * W, FOOT = 0.19 * W;
// outline measured on 60 reference heads: 5.0 % W on the lit side, 6.8 % on the shade side (line_shape_report.md)
const OUT_THIN = 0.15 * W, OUT_SHADE = 0.095 * W;   // traced frames: lower-head ink 6.8-7.4 % W (0.12 measured only 4.5 % in a close-up render)   // stroke (half outside = 0.048 W) + ink copy offset toward the shade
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
/** dense points along the smooth closed curve through pts (same curve as smoothPath) */
const dense = (pts: P[], per = 8): P[] => {
  const o: P[] = [], n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1: P = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2: P = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    for (let k = 0; k < per; k++) { const t = k / per, u = 1 - t; o.push([u * u * u * p1[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p2[1]]); }
  }
  return o;
};
/** where the light comes from: 1 = upper left, -1 = upper right (set by drawRick from pose.light ?? look.light). In the
 *  originals the heavy outline sits on the shaded side whichever way the figure faces (outline_side/OUTLINE_SIDE.md), so
 *  the light moves ink, shading and glints together and never mirrors the drawing (badges, partings and text stay put) */
let LS = 1;
export const lightSide = () => LS;
export const setLight = (side?: "left" | "right") => { LS = side === "right" ? -1 : 1; };
const linG = (g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) => LS > 0 ? g.createLinearGradient(x0, y0, x1, y1) : g.createLinearGradient(x1, y0, x0, y1);
const radG = (g: CanvasRenderingContext2D, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => g.createRadialGradient(x1 + LS * (x0 - x1), y0, r0, x1, y1, r1);
/** points of a highlight drawn for light from the left, moved to the lit side of c */
const litX = (c: number, pts: P[]): P[] => (LS > 0 ? pts : pts.map(([x, y]): P => [2 * c - x, y]));
/** outline weight by the direction the edge faces (ink_report.md, 58 heads): thickest facing down-right (55 deg, screen
 *  y down), thinnest facing the upper-left light; w = 1 within 45 deg of 55 deg, 0 beyond 100 deg */
const inkW = (nx: number, ny: number, lit: number, shade: number) => {
  nx *= LS;
  const a = (Math.atan2(ny, nx) * 180) / Math.PI, d = Math.abs(((a - 55 + 540) % 360) - 180);
  if (CLEAN) { const q = clamp((112 - d) / 92, 0, 1); return lit + (shade - lit) * q * q * (3 - 2 * q); }   // swells and thins without a corner
  return lit + (shade - lit) * clamp(1 - (d - 45) / 55, 0, 1);
};
/** fill a closed shape with the house outline: ink that is thin toward the light and heavy away from it */
type Fill = string | CanvasGradient | ((g: CanvasRenderingContext2D, shape: Path2D) => void);
/** line-weight multiplier for this drawing (set by drawRick from the figure's size on screen, see RickCard.autoInk) */
let INKK = 1;
/** the look being drawn uses the flat finish (Look.clean) */
let CLEAN = false;
const inkedVar = (g: CanvasRenderingContext2D, pts: P[], fill: Fill, lit: number, shade: number, only?: "ink" | "fill") => {
  lit *= INKK; shade *= INKK;
  // shapes already sampled finely (rounded rects) are used as they are: smoothing them overshoots at tight corners
  const d = (pts as P[] & { sharp?: boolean }).sharp ? pts : dense(pts), n = d.length; let area = 0;
  for (let i = 0; i < n; i++) { const [x0, y0] = d[i], [x1, y1] = d[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const sgn = area > 0 ? 1 : -1, outer = new Path2D(), shape = new Path2D();
  for (let i = 0; i < n; i++) {
    const [ax, ay] = d[(i - 2 + n) % n], [bx, by] = d[(i + 2) % n]; let nx = (by - ay) * sgn, ny = -(bx - ax) * sgn; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    const t = inkW(nx, ny, lit, shade), q: P = [d[i][0] + nx * t, d[i][1] + ny * t];
    i ? outer.lineTo(...q) : outer.moveTo(...q); i ? shape.lineTo(...d[i]) : shape.moveTo(...d[i]);
  }
  outer.closePath(); shape.closePath();
  if (only !== "fill") { g.fillStyle = INK; g.fill(outer); g.lineWidth = lit * 1.2; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(shape); }   // the stroke fills any gap where the offset folds
  if (only !== "ink") { if (typeof fill === "function") fill(g, shape); else { g.fillStyle = fill; g.fill(shape); } }
  return shape;
};
// re-measured 2026-12-21 on c17 (kitchen, lounge), c01 and c20 at equal head width: the torso line is thin on the lit side
// (~1.5-2 % W) and grows smoothly to ~6-7 % on the shade side and bottom; heads of ~200 px: lit ~2.5-3 %, shade ~7.5 %
const HEAD_LIT = 0.026 * W, HEAD_SHADE = 0.06 * W, BODY_LIT = 0.022 * W, BODY_SHADE = 0.056 * W;   // body lines measured on 27 bodies, in FACE widths (the plain head's face is 0.89 W wide): lit side 0.025, shade side and hem 0.063, arms 0.061, legs 0.060, lines inside the clothes 0.018
/** a limb: ink tube with a thin lighter rim stripe on the lit side (the reference's 3D rim light) */
/** polished metal / padded cloth tube along a limb (same rubber-hose path as limb): ink rim, a dark base, a lighter
 *  body shifted toward the light (upper left), a hard light band and a thin white glint; plate tubes are cut into
 *  segments by short ink bands */
const suitLimb = (g: CanvasRenderingContext2D, pts: P[], w: number, col: string, kind: "plate" | "padded") => {
  const tr = (dx: number, dy: number) => { g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1] + dy); if (pts.length === 3) { const [a, e, b] = pts, k = 0.85; g.bezierCurveTo(a[0] + (e[0] - a[0]) * k + dx, a[1] + (e[1] - a[1]) * k + dy, b[0] + (e[0] - b[0]) * k + dx, b[1] + (e[1] - b[1]) * k + dy, b[0] + dx, b[1] + dy); } else g.lineTo(pts[1][0] + dx, pts[1][1] + dy); };
  g.lineCap = "round"; g.lineJoin = "round";
  tr(0, 0); g.strokeStyle = INK; g.lineWidth = w + 2 * HEAD_LIT * INKK; g.stroke();
  tr(0, 0); g.strokeStyle = mul(col, 0.62); g.lineWidth = w; g.stroke();
  tr(-LS * 0.07 * w, -0.07 * w); g.strokeStyle = col; g.lineWidth = w * 0.72; g.stroke();
  if (kind === "plate") { tr(-LS * 0.2 * w, -0.2 * w); g.strokeStyle = mix(col, "#ffffff", 0.45); g.lineWidth = w * 0.2; g.stroke();
    tr(-LS * 0.24 * w, -0.24 * w); g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = w * 0.06; g.stroke(); }
  else { tr(-LS * 0.16 * w, -0.16 * w); g.strokeStyle = mix(col, "#ffffff", 0.3); g.lineWidth = w * 0.25; g.stroke(); }
  // segment bands (plate) or fold rings (padded) across the tube
  const segs: [P, P][] = pts.length === 3 ? [[pts[0], pts[1]], [pts[1], pts[2]]] : [[pts[0], pts[1]]];
  for (const [a, b] of segs) for (const t of kind === "plate" ? [0.3, 0.68] : [0.25, 0.5, 0.75]) {
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    g.beginPath(); g.moveTo(x - nx * w * 0.5, y - ny * w * 0.5); g.quadraticCurveTo(x + (b[0] - a[0]) / L * w * 0.18, y + (b[1] - a[1]) / L * w * 0.18, x + nx * w * 0.5, y + ny * w * 0.5);
    g.strokeStyle = kind === "plate" ? INK : mul(col, 0.6); g.lineWidth = kind === "plate" ? w * 0.09 : w * 0.07; g.stroke();
  }
};
/** a round metal piece (elbow / knee cop, rivet boss): ink rim, radial polish, a glint */
const metalDisc = (g: CanvasRenderingContext2D, c: P, r: number, col: string) => {
  g.beginPath(); g.arc(c[0], c[1], r + HEAD_LIT * INKK, 0, 7); g.fillStyle = INK; g.fill();
  const gr = radG(g, c[0] - r * 0.35, c[1] - r * 0.35, r * 0.1, c[0], c[1], r);
  gr.addColorStop(0, mix(col, "#ffffff", 0.6)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.6));
  g.beginPath(); g.arc(c[0], c[1], r, 0, 7); g.fillStyle = gr; g.fill();
  g.beginPath(); g.arc(c[0], c[1], r * 0.55, 0, 7); g.lineWidth = r * 0.12; g.strokeStyle = mul(col, 0.55); g.stroke();
  g.beginPath(); g.arc(c[0] - LS * r * 0.3, c[1] - r * 0.3, r * 0.22, 0, 7); g.fillStyle = "rgba(255,255,255,0.85)"; g.fill();
};
const limb = (g: CanvasRenderingContext2D, pts: P[], w: number, angular = false, col: string = INK) => {
  g.beginPath(); g.moveTo(...pts[0]);
  if (pts.length === 3) {
    const [a,e,b]=pts;
    if (angular) {
      // Straight shafts and a small rounded joint, without the rubber-hose bow.
      const r=CLEAN?.05:.14; g.lineTo(e[0]+(a[0]-e[0])*r,e[1]+(a[1]-e[1])*r);
      g.quadraticCurveTo(e[0],e[1],e[0]+(b[0]-e[0])*r,e[1]+(b[1]-e[1])*r);
      g.lineTo(...b);
    } else {
      const k=.85;
      g.bezierCurveTo(a[0]+(e[0]-a[0])*k,a[1]+(e[1]-a[1])*k,b[0]+(e[0]-b[0])*k,b[1]+(e[1]-b[1])*k,b[0],b[1]);
    }
  } else pts.slice(1).forEach((p)=>g.lineTo(...p));
  g.lineCap="round"; g.lineJoin="round"; g.strokeStyle=col; g.lineWidth=w; g.stroke();
};

// ---------------- torso ----------------
/** smooth closed curve through points (Catmull-Rom as cubic beziers) */
const smoothPath = (pts: P[]) => {
  const p = new Path2D(), n = pts.length; p.moveTo(...pts[0]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    p.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  p.closePath(); return p;
};
let TORSO_PTS: P[] = [];
const setBuild = (b?: Build | keyof typeof BUILDS) => {
  const B = typeof b === "string" ? BUILDS[b] ?? BUILDS.average : b ?? BUILDS.average;
  BW = B.w; BL = B.len;
  T_LEN = 0.81 * W * B.len; LEG_LEN = 1.3 * W * B.leg; LW = 0.048 * W * (B.w > 1.2 ? 1.25 : 1);
  CHIN = -(LEG_LEN + T_LEN); HEAD_CY = CHIN - RY;
  T_TOP = CHIN - 0.12 * W; T_BOT = CHIN + T_LEN; T_MAX = 0.3 * W * B.w;
  HIP_Y = T_BOT - 30; HIP_X = 0.125 * W * B.w; SH_Y = CHIN - 0.01 * W;
  ARM = HH * (0.2 + 0.8 * Math.min(1.15, B.len)); LEG = -HIP_Y;   // the arm follows the torso: a hanging hand ends near the torso bottom
  TORSO_PTS = [];
  const T = B.pts ?? HAND_TORSO;
  for (let i = 0; i < T.length; i += 2) { const y = T[i + 1]; TORSO_PTS.push([T[i] * W * B.w, CHIN + (y > 0 ? y * B.len : y) * W]); }
};
setBuild();
/** a seat that bends the knees about square for this build (units from the floor) */
export const seatFor = (b?: Build | keyof typeof BUILDS) => { setBuild(b); const h = LEG * 0.52; setBuild(); return h; };
/** left and right edge of the traced torso at height y */
const torsoSpan = (y: number): [number, number] => {
  let lo = Infinity, hi = -Infinity; const n = TORSO_PTS.length;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = TORSO_PTS[i], [bx, by] = TORSO_PTS[(i + 1) % n];
    if ((ay - y) * (by - y) <= 0 && ay !== by) { const x = ax + ((y - ay) / (by - ay)) * (bx - ax); lo = Math.min(lo, x); hi = Math.max(hi, x); }
  }
  return lo === Infinity ? [0, 0] : [lo, hi];
};
const torsoHalf = (s: number) => { const [lo, hi] = torsoSpan(T_TOP + s * (T_BOT - T_TOP)); return (hi - lo) / 2; };
const torsoPath = () => smoothPath(TORSO_PTS);
/** clothing detail, drawn inside the torso clip: hem, side seam, collars by garment, placket, buttons with a highlight,
 *  pocket with a stitch line, folds and wrinkles (each a dark crease with a light edge), rim light on the shade side.
 *  Studied as technique on reference shirts (cylinder shading, thin dark detail lines, glossy buttons); the garments
 *  themselves are our own. */
const clothDetail = (g: CanvasRenderingContext2D, lk: Look, wrapX: (y: number, u: number) => number,
  seam: (u: number, w: number, col: string) => void, SW: number, turn: number, back: boolean) => {
  const top = lk.top, acc = lk.accent ?? "#f3ead8", dark = mul(top, 0.62), light = mix(top, "#ffffff", 0.35), sd = lk.seed ?? 1;
  const st = lk.topStyle ?? "plain", thin = SW * 0.75;
  const crease = (pts: P[], w = 0.012 * W) => {   // a fold: dark line, light line just above it
    const path = () => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); };
    g.lineCap = "round"; g.lineJoin = "round";
    g.save(); g.translate(0, -0.009 * W); path(); g.strokeStyle = light; g.globalAlpha = 0.55; g.lineWidth = w * 0.8; g.stroke(); g.restore();
    path(); g.strokeStyle = dark; g.globalAlpha = 0.75; g.lineWidth = w; g.stroke(); g.globalAlpha = 1;
  };
  const arc = (u0: number, u1: number, y0: number, y1: number, bend: number, n = 8): P[] => {
    const o: P[] = []; for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + (y1 - y0) * t; o.push([wrapX(y, u0 + (u1 - u0) * t), y + bend * Math.sin(Math.PI * t)]); } return o; };
  // hem: a line a little above the round bottom, and a soft shadow band under it
  const hemY = T_BOT - 0.1 * W;
  { const o: P[] = []; for (let i = 0; i <= 24; i++) { const u = -1.3 + (2.6 * i) / 24; o.push([wrapX(hemY, u), hemY + 0.035 * W * (1 - (u / 1.3) ** 2)]); }
    g.beginPath(); o.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.strokeStyle = dark; g.lineWidth = thin; g.stroke(); }
  // side seam on the shade side
  seam(0.82, thin, mul(top, 0.7));
  // folds: two creases out of each armpit, a few wrinkles across the belly (placed by the seed, never the same twice)
  for (const s of [-1, 1]) {
    crease(arc(s * 0.95, s * 0.55, CHIN + 0.1 * W, CHIN + 0.26 * W, 0.02 * W));
    crease(arc(s * 0.9, s * 0.62, CHIN + 0.22 * W, CHIN + 0.32 * W, 0.015 * W), 0.009 * W);
  }
  for (let k = 0; k < 2; k++) {
    const y = CHIN + (0.5 + 0.14 * k + 0.04 * rnd(sd, 60 + k)) * W * BL, u = -0.75 + rnd(sd, 70 + k) * 0.5, w = 0.55 + 0.3 * rnd(sd, 80 + k);
    crease(arc(u, u + w, y + 0.03 * W, y - 0.01 * W, 0.025 * W, 12), 0.008 * W);
  }
  if (!back) {
    // collar by garment
    const cx = wrapX(CHIN, 0);
    if (st === "shirt" || st === "vest") {   // two pointed collar flaps of the shirt
      const col = st === "vest" ? acc : mix(top, "#ffffff", 0.12);
      for (const s of [-1, 1]) {
        const f: P[] = [[cx, CHIN + 0.05 * W], [cx + s * 0.03 * W, CHIN - 0.02 * W], [cx + s * 0.17 * W, CHIN - 0.03 * W], [cx + s * 0.13 * W, CHIN + 0.11 * W]];
        g.save(); g.translate(LS * 0.008 * W, 0.012 * W); g.beginPath(); f.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fillStyle = "rgba(0,0,0,0.18)"; g.fill(); g.restore();
        g.beginPath(); f.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = thin; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke();
      }
    } else if (st === "zip") {   // stand-up collar band in the accent, a zip down the middle with a pull
      g.beginPath(); g.ellipse(cx, CHIN + 0.01 * W, 0.2 * W, 0.06 * W, 0, 0, Math.PI); g.lineWidth = 0.05 * W; g.strokeStyle = acc; g.stroke();
      g.beginPath(); g.ellipse(cx, CHIN + 0.01 * W, 0.2 * W, 0.06 * W, 0, 0.1, Math.PI - 0.1); g.lineWidth = thin; g.strokeStyle = INK; g.stroke();
      seam(0.02, thin * 1.2, INK);
      g.strokeStyle = mul(acc, 0.8); g.lineWidth = thin * 0.8; for (let y = CHIN + 0.1 * W; y < hemY; y += 0.03 * W) { const x = wrapX(y, 0.02); g.beginPath(); g.moveTo(x - 0.012 * W, y); g.lineTo(x + 0.012 * W, y); g.stroke(); }
      const px = wrapX(CHIN + 0.12 * W, 0.02); g.fillStyle = "#d9d4c8"; g.fillRect(px - 0.018 * W, CHIN + 0.08 * W, 0.036 * W, 0.07 * W); g.lineWidth = thin; g.strokeStyle = INK; g.strokeRect(px - 0.018 * W, CHIN + 0.08 * W, 0.036 * W, 0.07 * W);
    } else {   // crew neck: a ribbed band round the neck
      g.beginPath(); g.ellipse(cx, CHIN - 0.005 * W, 0.18 * W, 0.05 * W, 0, 0.15, Math.PI - 0.15); g.lineWidth = 0.035 * W; g.strokeStyle = mul(top, 0.85); g.stroke();
      g.beginPath(); g.ellipse(cx, CHIN + 0.012 * W, 0.18 * W, 0.05 * W, 0, 0.15, Math.PI - 0.15); g.lineWidth = thin; g.strokeStyle = dark; g.stroke();
    }
    // placket and buttons (shirt down the middle, vest on its edge): dark buttons with a white highlight
    const nb = lk.buttons ?? (st === "vest" ? 3 : 0), bu = st === "vest" ? 0.36 : 0.05;
    if (st === "shirt") seam(0.12, thin, dark);
    for (let i = 0; i < nb; i++) {
      const y = CHIN + (0.22 + i * 0.15) * W * BL, x = wrapX(y, bu);
      g.beginPath(); g.arc(x, y, 0.024 * W, 0, 7); g.fillStyle = mul(top, 0.4); g.fill();
      g.beginPath(); g.arc(x - LS * 0.008 * W, y - 0.008 * W, 0.008 * W, 0, 7); g.fillStyle = "rgba(255,255,255,0.85)"; g.fill();
    }
    // a pocket on the lit side: outline, flap line and a dashed stitch inside
    if (st === "shirt" || st === "vest" || st === "zip") {
      const py = CHIN + (st === "zip" ? 0.5 : 0.22) * W * BL, u0 = st === "vest" ? -0.75 : -0.62, u1 = u0 + 0.36, ph = (st === "zip" ? 0.16 : 0.13) * W;
      const xa = wrapX(py, u0), xb = wrapX(py, u1);
      g.lineWidth = thin; g.strokeStyle = dark; g.beginPath(); g.roundRect(xa, py, xb - xa, ph, 0.015 * W); g.stroke();
      g.beginPath(); g.moveTo(xa, py + 0.035 * W); g.lineTo(xb, py + 0.035 * W); g.stroke();
      g.setLineDash([0.012 * W, 0.01 * W]); g.strokeStyle = light; g.beginPath(); g.roundRect(xa + 0.012 * W, py + 0.047 * W, xb - xa - 0.024 * W, ph - 0.06 * W, 0.01 * W); g.stroke(); g.setLineDash([]);
    }
  } else {   // from behind: the collar band and a yoke seam across the shoulders
    g.beginPath(); g.ellipse(0, CHIN - 0.02 * W, 0.2 * W, 0.05 * W, 0, 0, Math.PI); g.lineWidth = 0.035 * W; g.strokeStyle = mul(top, 0.85); g.stroke();
    crease(arc(-1, 1, CHIN + 0.16 * W, CHIN + 0.16 * W, 0.02 * W, 12), 0.008 * W);
  }
  // rim light down the shade edge
  { const o: P[] = []; for (let i = 0; i <= 20; i++) { const y = CHIN + 0.05 * W + (hemY - CHIN) * (i / 20); o.push([wrapX(y, LS * 1.32), y]); }
    g.beginPath(); o.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.strokeStyle = "rgba(255,244,225,0.45)"; g.lineWidth = 0.014 * W; g.stroke(); }
};
/** ink with the pale line of a back light just inside its outer edge, on the shade side */
export const rimInk = (g: CanvasRenderingContext2D, outer: Path2D, x0: number, x1: number, col: string, w: number) => {
  const q = linG(g, x0, 0, x1, 0); q.addColorStop(0, "rgba(0,0,0,0)"); q.addColorStop(0.62, "rgba(0,0,0,0)"); q.addColorStop(0.74, col); q.addColorStop(1, col);
  g.save(); g.clip(outer); g.strokeStyle = q; g.lineWidth = 2 * w * 2.6; g.stroke(outer); g.strokeStyle = INK; g.lineWidth = 2 * w; g.stroke(outer); g.restore();
};
/** the reference cloth, measured across six torsos: a light band on the lit edge that is gone by 14 % of the width, the flat
 *  colour to 61 %, a soft step to the shade tone between 63 % and 83 %, flat again to the edge. Nothing else. */
const cleanTorso = (g: CanvasRenderingContext2D, lk: Look, path: Path2D, turn: number, back: boolean) => {
  const top = lk.top, shade = warmShade(top), L = lk.bodyInk ?? [0.024, 0.071];
  const span = (y: number) => torsoSpan(clamp(y, T_TOP + 1, CHIN + 0.6 * T_LEN)), wrapX = (y: number, u: number) => { const [lo, hi] = span(y); return (lo + hi) / 2 + ((hi - lo) / 2) * Math.sin(clamp(u + turn * 0.9, -1.4, 1.4)); };
  const [lo, hi] = span((T_TOP + T_BOT) / 2), gr = linG(g, lo, 0, hi, 0);
  gr.addColorStop(0, mix(top, "#ffffff", 0.28)); gr.addColorStop(0.07, mix(top, "#ffffff", 0.12)); gr.addColorStop(0.14, top); gr.addColorStop(0.61, top);
  gr.addColorStop(0.68, mix(top, shade, 0.3)); gr.addColorStop(0.76, mix(top, shade, 0.76)); gr.addColorStop(0.83, shade); gr.addColorStop(1, shade);
  if (lk.rim) { const o = inkedVar(g, TORSO_PTS, gr, L[0] * W, L[1] * W, "ink"); void o; rimInk(g, outerOf(TORSO_PTS, L[0] * W, L[1] * W), lo, hi, lk.rim, 0.0115 * W); inkedVar(g, TORSO_PTS, gr, L[0] * W, L[1] * W, "fill"); }
  else inkedVar(g, TORSO_PTS, gr, L[0] * W, L[1] * W);
  g.save(); g.clip(path); g.lineJoin = "round"; g.lineCap = "round";
  if (lk.garment) {
    // the same three zones as the plain cloth, laid on every piece as it is filled: the ink lines stay pure black
    const lit = linG(g, lo, 0, hi, 0); lit.addColorStop(0, "rgba(255,255,255,0.3)"); lit.addColorStop(0.07, "rgba(255,255,255,0.13)"); lit.addColorStop(0.14, "rgba(255,255,255,0)");
    const sh = linG(g, lo, 0, hi, 0), S = (k: number) => `rgb(${Math.round(255 - 55 * k)},${Math.round(255 - 68 * k)},${Math.round(255 - 62 * k)})`;
    sh.addColorStop(0, "#fff"); sh.addColorStop(0.61, "#fff"); sh.addColorStop(0.68, S(0.3)); sh.addColorStop(0.76, S(0.76)); sh.addColorStop(0.83, S(1)); sh.addColorStop(1, S(1));
    const shade = (q: Path2D) => { g.save(); g.fillStyle = lit; g.fill(q); g.globalCompositeOperation = "multiply"; g.fillStyle = sh; g.fill(q); g.restore(); };
    g.fillStyle = top; g.fill(path); shade(path);
    lk.garment(g, { x: (u, y) => wrapX(CHIN + y, u), seen: (u) => Math.abs(u + turn * 0.9) < 1.32, chin: CHIN, bottom: T_BOT, W, turn, back, top, light: LS, shade });
    g.restore(); return;
  }
  // garments are a few flat shapes: seams in a darker tone of the cloth, a collar and a tie in ink
  const line = mul(top, 0.6), thin = 0.022 * W, H = T_BOT - CHIN, acc = lk.accent ?? "#f3ead8", st = lk.topStyle;
  const along = (u: number, y0: number, y1: number) => { const q = new Path2D(); for (let i = 0; i <= 16; i++) { const y = y0 + ((y1 - y0) * i) / 16; i ? q.lineTo(wrapX(y, u), y) : q.moveTo(wrapX(y, u), y); } return q; };
  const ink = (q: Path2D, col: string, w = thin) => { g.strokeStyle = col; g.lineWidth = w; g.stroke(q); };
  if (st === "vest" && !back) {
    const q = along(-0.3, T_TOP, T_BOT + W); for (let i = 16; i >= 0; i--) { const y = T_TOP + ((T_BOT + W - T_TOP) * i) / 16; q.lineTo(wrapX(y, 0.3), y); }
    g.fillStyle = acc; g.fill(q); ink(along(-0.3, T_TOP, T_BOT + W), INK, thin * 1.1); ink(along(0.3, T_TOP, T_BOT + W), INK, thin * 1.1);
  }
  if (st === "zip") ink(along(0, CHIN, T_BOT + W), back ? "rgba(0,0,0,0)" : INK, thin * 1.1);
  if ((st === "shirt" || st === "vest") && !back) {
    const cx = wrapX(CHIN + 0.1 * W, 0);
    if (st === "shirt" && !lk.tie) ink(along(0, CHIN, T_BOT + W), line, thin * 0.8);
    if (lk.tie) {
      const y0 = CHIN + 0.13 * W, y1 = CHIN + 0.62 * H, x0 = wrapX(y0, 0), x1 = wrapX(y1, 0), q = new Path2D(); q.moveTo(x0 - 0.035 * W, y0); q.lineTo(x0 + 0.035 * W, y0); q.lineTo(x1 + 0.068 * W, y1 - 0.07 * W); q.lineTo(x1, y1); q.lineTo(x1 - 0.068 * W, y1 - 0.07 * W); q.closePath();
      ink(q, INK, thin * 2); g.fillStyle = lk.tie; g.fill(q); g.save(); g.clip(q); for (let k = 1; k < 5; k++) { const y = y0 + k * 0.105 * W, x = wrapX(y, 0); g.beginPath(); g.moveTo(x - 0.09 * W, y - 0.03 * W); g.lineTo(x + 0.09 * W, y + 0.035 * W); g.strokeStyle = mix(lk.tie, "#ffffff", 0.45); g.lineWidth = 0.014 * W; g.stroke(); } g.restore();
    }
    for (const s of [-1, 1]) { const q = new Path2D(); q.moveTo(cx + s * 0.012 * W, CHIN + 0.15 * W); q.lineTo(cx + s * 0.04 * W, CHIN + 0.0 * W); q.lineTo(cx + s * 0.2 * W, CHIN + 0.0 * W); q.lineTo(cx + s * 0.13 * W, CHIN + 0.2 * W); q.closePath(); g.fillStyle = st === "vest" || lk.tie ? acc : mix(top, "#ffffff", 0.2); g.fill(q); ink(q, INK, thin * 1.1); }
    for (let i = 0; i < (lk.buttons ?? 0); i++) { const y = CHIN + (0.36 + i * 0.18) * W * Math.min(1, BL), x = wrapX(y, st === "vest" ? 0.44 : 0); g.beginPath(); g.arc(x, y, 0.021 * W, 0, 7); g.fillStyle = line; g.fill(); }
  }
  if ((st === "shirt" || st === "vest") && !back) { const y = CHIN + 0.28 * W, a = wrapX(y, 0.42), b = wrapX(y, 0.88); if (b - a > 0.05 * W) { const q = new Path2D(); q.rect(a, y, b - a, 0.15 * W); ink(q, line, thin); } }
  if (lk.apron && !back) { const y = CHIN + 0.36 * W, q = along(-0.72, y, T_BOT + W); for (let i = 16; i >= 0; i--) { const yy = y + ((T_BOT + W - y) * i) / 16; q.lineTo(wrapX(yy, 0.72), yy); } q.closePath(); g.fillStyle = lk.apron; g.fill(q); ink(q, INK, thin * 1.1); }
  g.restore();
};
/** the shade tone of a cloth: about three quarters of the light, a little less in the weaker channels, so it stays warm */
const warmShade = (c: string) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), m = Math.max(...v); return `rgb(${v.map((x) => Math.round(x * (0.68 + 0.13 * (x / m)))).join(",")})`; };
const outerOf = (pts: P[], lit: number, shade: number) => {
  const d = dense(pts), n = d.length, q = new Path2D(); let area = 0; lit *= INKK; shade *= INKK;
  for (let i = 0; i < n; i++) { const [x0, y0] = d[i], [x1, y1] = d[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const sg = area > 0 ? 1 : -1;
  for (let i = 0; i < n; i++) { const [ax, ay] = d[(i - 2 + n) % n], [bx, by] = d[(i + 2) % n]; let nx = (by - ay) * sg, ny = -(bx - ax) * sg; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; const t = inkW(nx, ny, lit, shade); i ? q.lineTo(d[i][0] + nx * t, d[i][1] + ny * t) : q.moveTo(d[i][0] + nx * t, d[i][1] + ny * t); }
  q.closePath(); return q;
};
const drawTorso = (g: CanvasRenderingContext2D, lk: Look, turn: number, back = false) => {
  const path = torsoPath(), top = lk.top;
  // two tones: lit left, shade right (lit/shade ~ 1.6), soft terminator a little right of centre
  const gr = linG(g, -T_MAX, 0, T_MAX, 0);
  if (lk.clean) { cleanTorso(g, lk, path, turn, back); return; }
  gr.addColorStop(0, mix(top, "#ffffff", 0.08)); gr.addColorStop(0.45, top); gr.addColorStop(0.75, mul(top, 0.84)); gr.addColorStop(1, mul(top, 0.7));   // ref slope -27 L*/W (ours was -37)
  inkedVar(g, TORSO_PTS, gr, lk.bodyInk ? lk.bodyInk[0] * W : BODY_LIT, lk.bodyInk ? lk.bodyInk[1] * W : BODY_SHADE);
  g.save(); g.clip(path);
  { // 2.5D: a bean, not a flat strip - lit up-left of centre, darker toward the shoulders, the hem and the shade side
    const H0 = T_BOT - T_TOP, cxT = -LS * 0.12 * T_MAX, cyT = T_TOP + 0.4 * H0;
    g.save(); g.translate(cxT, cyT); g.scale(1, H0 / (2 * T_MAX));
    const bean = radG(g, -0.15 * T_MAX, -0.2 * T_MAX, 0.05 * T_MAX, 0, 0, 1.25 * T_MAX);
    bean.addColorStop(0, "rgba(255,255,255,0.16)"); bean.addColorStop(0.5, "rgba(255,255,255,0)"); bean.addColorStop(0.82, "rgba(40,28,60,0.08)"); bean.addColorStop(1, "rgba(40,28,60,0.24)");
    g.fillStyle = bean; g.fillRect(-3 * T_MAX, -3 * T_MAX, 6 * T_MAX, 6 * T_MAX); g.restore();
  }
  const wrapX = (y: number, u: number) => { const [lo, hi] = torsoSpan(clamp(y, T_TOP + 1, T_BOT - 1)); return (lo + hi) / 2 + ((hi - lo) / 2) * Math.sin(clamp(u + turn * 0.9, -1.4, 1.4)); };
  const H = T_BOT - T_TOP, acc = lk.accent ?? "#f3ead8";
  const seam = (u: number, w: number, col: string) => { g.beginPath(); for (let i = 0; i <= 20; i++) { const y = T_TOP + (i / 20) * H; i ? g.lineTo(wrapX(y, u), y) : g.moveTo(wrapX(y, u), y); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  if (back) lk = { top: lk.top, topStyle: lk.topStyle === "stripes" ? "stripes" : "plain", accent: lk.accent };   // the back of a shirt is plain
  if (lk.topStyle === "stripes") { g.fillStyle = mul(acc, 1); for (let y = CHIN + 20; y < T_BOT; y += 46) g.fillRect(-T_MAX, y, 2 * T_MAX, 16); }
  if (lk.pattern) {
    const pc = lk.patternColor ?? acc, pt = lk.pattern;
    // a line across the bean that bows down in the middle (the bean is round), sampled through wrapX
    const across = (y: number, w: number, col: string) => { g.beginPath(); for (let i = 0; i <= 28; i++) { const u = -1.45 + (2.9 * i) / 28, x = wrapX(y, u), yy = y + 0.035 * W * Math.cos(u); i ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    const at = (y: number, u: number): P => [wrapX(y, u), y + 0.035 * W * Math.cos(u)];
    if (pt === "pinstripe") for (let u = -1.35; u <= 1.36; u += 0.27) seam(u, 0.009 * W, pc);
    if (pt === "breton") for (let y = T_TOP + 0.1 * W; y < T_BOT; y += 0.12 * W) across(y, 0.045 * W, pc);
    if (pt === "plaid" || pt === "gingham") {
      const st = pt === "plaid" ? 0.17 * W : 0.075 * W, bw = pt === "plaid" ? 0.06 * W : 0.0375 * W;
      g.save(); g.globalAlpha = pt === "plaid" ? 0.42 : 0.5;
      for (let u = -1.4; u <= 1.41; u += pt === "plaid" ? 0.36 : 0.16) seam(u, bw, pc);
      for (let y = T_TOP; y < T_BOT; y += st) across(y, bw, pc);
      g.restore();
      if (pt === "plaid") { for (let u = -1.22; u <= 1.41; u += 0.36) seam(u, 0.008 * W, mul(pc, 0.6)); for (let y = T_TOP + st / 2; y < T_BOT; y += st) across(y, 0.008 * W, mul(pc, 0.6)); }
    }
    if (pt === "dots") for (let y = T_TOP + 0.08 * W, r = 0; y < T_BOT; y += 0.11 * W, r++) for (let u = -1.3 + (r % 2) * 0.15; u <= 1.3; u += 0.3) { const [x, yy] = at(y, u); g.beginPath(); g.arc(x, yy, 0.018 * W * (1 - 0.35 * Math.abs(Math.sin(u))), 0, 7); g.fillStyle = pc; g.fill(); }
    if (pt === "floral") for (let k = 0; k < 9; k++) {   // big simple flowers: five round petals and a yellow centre
      const y = T_TOP + (0.12 + 0.82 * rnd(k, 3)) * H, u = -1.2 + 2.4 * rnd(k, 5), [x, yy] = at(y, u), r = 0.055 * W * (0.8 + 0.4 * rnd(k, 9)) * (1 - 0.35 * Math.abs(Math.sin(u)));
      for (let q = 0; q < 5; q++) { const a = (q / 5) * Math.PI * 2 + k; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.75, yy + Math.sin(a) * r * 0.75, r * 0.55, 0, 7); g.fillStyle = pc; g.fill(); g.lineWidth = 0.006 * W; g.strokeStyle = mul(pc, 0.7); g.stroke(); }
      g.beginPath(); g.arc(x, yy, r * 0.32, 0, 7); g.fillStyle = "#f5c842"; g.fill();
    }
  }
  const SW = 0.016 * W;   // light line family: every line inside the clothes is 1-3 % W
  const across2 = (y: number, w: number, col: string) => { g.beginPath(); for (let i = 0; i <= 28; i++) { const u = -1.45 + (2.9 * i) / 28; const x = wrapX(y, u), yy = y + 0.035 * W * Math.cos(u); i ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const knob = (x: number, y: number, r: number, c2: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c2; g.fill(); g.lineWidth = SW * 0.8; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(x - LS * r * 0.35, y - r * 0.35, r * 0.3, 0, 7); g.fillStyle = "rgba(255,255,255,0.8)"; g.fill(); };
  if (lk.hiVis && !back) {   // reflective silver bands (with a glint) across the body and up over the shoulders
    for (const u of [-0.55, 0.55]) seam(u, 0.06 * W, "#cfd3d8");
    for (const y of [T_TOP + 0.5 * H, T_TOP + 0.74 * H]) { across2(y, 0.065 * W, "#cfd3d8"); across2(y - 0.018 * W, 0.012 * W, "rgba(255,255,255,0.8)"); }
  }
  if (lk.overalls && !back) {   // denim bib overalls: the lower bean is denim, a bib up the middle, two straps, brass buttons
    const den = lk.overalls, yw = T_TOP + 0.62 * H, yb = T_TOP + 0.26 * H;
    g.beginPath(); for (let i = 0; i <= 28; i++) { const u = -1.5 + (3 * i) / 28; i ? g.lineTo(wrapX(yw, u), yw + 0.035 * W * Math.cos(u)) : g.moveTo(wrapX(yw, u), yw + 0.035 * W * Math.cos(u)); } g.lineTo(T_MAX * 2, T_BOT + W); g.lineTo(-T_MAX * 2, T_BOT + W); g.closePath();
    g.fillStyle = den; g.fill(); g.lineWidth = SW; g.strokeStyle = INK; g.stroke();
    const bib = new Path2D(); bib.moveTo(wrapX(yb, -0.42), yb); bib.lineTo(wrapX(yb, 0.42), yb); bib.lineTo(wrapX(yw, 0.5), yw + 0.03 * W); bib.lineTo(wrapX(yw, -0.5), yw + 0.03 * W); bib.closePath();
    g.fillStyle = den; g.fill(bib); g.lineWidth = SW; g.strokeStyle = INK; g.stroke(bib);
    g.setLineDash([0.02 * W, 0.014 * W]); g.strokeStyle = mix(den, "#f2c230", 0.55); g.lineWidth = SW * 0.6;   // contrast stitching and a bib pocket
    const yp = yb + 0.1 * H; g.strokeRect(wrapX(yp, -0.22), yp, wrapX(yp, 0.22) - wrapX(yp, -0.22), 0.13 * H); g.setLineDash([]);
    for (const u of [-0.42, 0.42]) { const sx = wrapX(T_TOP + 0.02 * H, u * 1.9); g.beginPath(); g.moveTo(sx, T_TOP); g.lineTo(wrapX(yb, u), yb); g.lineWidth = 0.05 * W; g.strokeStyle = den; g.stroke(); g.lineWidth = SW * 0.7; g.strokeStyle = INK; g.stroke(); knob(wrapX(yb, u), yb + 0.015 * W, 0.022 * W, "#e2b84a"); }
  }
  if (lk.lapels && !back) {   // suit jacket: a shirt V down to the buttons, two lapels folded back; peak lapels point up
    const yv = T_TOP + 0.42 * H, peak = lk.lapels === "peak";
    const v = new Path2D(); v.moveTo(wrapX(T_TOP, -0.34), T_TOP); v.lineTo(wrapX(yv, 0), yv); v.lineTo(wrapX(T_TOP, 0.34), T_TOP); v.closePath(); g.fillStyle = acc; g.fill(v);
    for (const sgn of [-1, 1]) {
      const l = new Path2D(), x0 = wrapX(T_TOP, sgn * 0.34), xs = wrapX(T_TOP + 0.16 * H, sgn * 0.62);
      l.moveTo(x0, T_TOP); l.lineTo(wrapX(yv, 0), yv); l.lineTo(xs, T_TOP + 0.2 * H);
      if (peak) { l.lineTo(wrapX(T_TOP + 0.08 * H, sgn * 0.78), T_TOP + 0.08 * H); l.lineTo(wrapX(T_TOP + 0.12 * H, sgn * 0.56), T_TOP + 0.12 * H); }
      else { l.lineTo(wrapX(T_TOP + 0.13 * H, sgn * 0.64), T_TOP + 0.13 * H); l.lineTo(wrapX(T_TOP + 0.13 * H, sgn * 0.5), T_TOP + 0.11 * H); }
      l.lineTo(x0, T_TOP); l.closePath(); g.fillStyle = mul(top, sgn < 0 ? 1.06 : 0.86); g.fill(l); g.lineWidth = SW; g.strokeStyle = INK; g.stroke(l);
    }
    seam(0, SW, INK);   // the front edge
    const ys = [T_TOP + 0.52 * H, T_TOP + 0.68 * H]; if (lk.double) ys.unshift(T_TOP + 0.36 * H);
    for (const y of ys) for (const u of lk.double ? [-0.22, 0.22] : [0.06]) knob(wrapX(y, u), y, 0.02 * W, mul(top, 0.55));
    const yp = T_TOP + 0.3 * H; g.beginPath(); g.moveTo(wrapX(yp, -0.62), yp); g.lineTo(wrapX(yp, -0.34), yp - 0.01 * W); g.lineWidth = SW; g.strokeStyle = mul(top, 0.55); g.stroke();   // breast pocket welt
  }
  if (lk.epaulettes && !back) for (const sgn of [-1, 1]) {   // shoulder boards with gold bars
    const y = T_TOP + 0.08 * H, x = wrapX(y, sgn * 0.98), q = new Path2D(); q.roundRect(x - 0.08 * W, y - 0.025 * W, 0.16 * W, 0.05 * W, 0.02 * W);
    g.fillStyle = lk.epaulettes; g.fill(q); g.lineWidth = SW; g.strokeStyle = INK; g.stroke(q);
    for (const d of [-0.04, 0, 0.04]) { g.beginPath(); g.moveTo(x + d * W, y - 0.018 * W); g.lineTo(x + d * W, y + 0.018 * W); g.lineWidth = 0.012 * W; g.strokeStyle = "#f2c230"; g.stroke(); }
  }
  if (lk.armor) {   // plate armour: overlapping bands down the bean, a centre ridge, rivets, and one hard white glint on the lit side
    for (let k = 1; k <= 4; k++) { const y = T_TOP + (0.18 + 0.18 * k) * H; across2(y, 0.02 * W, mul(top, 0.55)); across2(y - 0.015 * W, 0.01 * W, "rgba(255,255,255,0.45)"); }
    if (!back) { seam(0, 0.03 * W, mul(top, 0.7)); seam(-LS * 0.06, 0.01 * W, "rgba(255,255,255,0.5)"); }
    for (let k = 1; k <= 4; k++) for (const u of [-1.0, 1.0]) { const y = T_TOP + (0.18 + 0.18 * k) * H + 0.03 * W; knob(wrapX(y, u), y, 0.014 * W, mul(top, 0.9)); }
    g.save(); g.filter = "blur(1px)"; seam(-LS * 0.95, 0.022 * W, "rgba(255,255,255,0.75)"); g.restore();
  }
  if (lk.crest && !back) {   // a small heraldic shield on the chest: field colour, a white diagonal band, gold rim
    const y = T_TOP + 0.46 * H, x = wrapX(y, -0.25), w2 = 0.085 * W, h2 = 0.115 * W;   // below the gorget
    const sh = new Path2D(); sh.moveTo(x - w2, y - h2 * 0.5); sh.lineTo(x + w2, y - h2 * 0.5); sh.lineTo(x + w2, y + h2 * 0.1); sh.quadraticCurveTo(x + w2, y + h2 * 0.5, x, y + h2 * 0.75); sh.quadraticCurveTo(x - w2, y + h2 * 0.5, x - w2, y + h2 * 0.1); sh.closePath();
    g.fillStyle = lk.crest; g.fill(sh); g.save(); g.clip(sh); g.beginPath(); g.moveTo(x - w2, y - h2 * 0.3); g.lineTo(x + w2, y + h2 * 0.5); g.strokeStyle = "#f6f1e6"; g.lineWidth = 0.035 * W; g.stroke(); g.restore();
    g.lineWidth = SW * 1.4; g.strokeStyle = "#e2b84a"; g.stroke(sh); g.lineWidth = SW * 0.6; g.strokeStyle = INK; g.stroke(sh);
  }
  if (lk.kimono && !back) {   // crossed collar (left over right) down to a wide sash with its knot line
    const ys = T_TOP + 0.58 * H;
    for (const [u0, u1] of [[0.45, -0.25], [-0.45, 0.25]] as const) { g.beginPath(); g.moveTo(wrapX(T_TOP, u0), T_TOP); g.lineTo(wrapX(ys, u1), ys); g.lineWidth = 0.07 * W; g.strokeStyle = acc; g.stroke(); g.lineWidth = SW; g.strokeStyle = INK; g.stroke(); }
    across2(ys + 0.04 * W, 0.14 * W, lk.kimono); across2(ys - 0.03 * W, SW, INK); across2(ys + 0.11 * W, SW, INK); across2(ys + 0.0 * W, 0.01 * W, "rgba(255,255,255,0.35)");
  }
  if (lk.robe && !back) {   // royal robe: cloak panels down both sides, an ermine trim (white with black tails) on their inner edges
    for (const sgn of [-1, 1]) {
      const pn = new Path2D(); pn.moveTo(wrapX(T_TOP, sgn * 0.5), T_TOP); for (let i = 0; i <= 20; i++) { const y = T_TOP + (i / 20) * H; pn.lineTo(wrapX(y, sgn * (0.62 - 0.1 * (i / 20))), y); }
      pn.lineTo(sgn * 2 * T_MAX, T_BOT + W); pn.lineTo(sgn * 2 * T_MAX, T_TOP - W); pn.closePath(); g.fillStyle = lk.robe; g.fill(pn);
      seam(sgn * 0.62, 0.075 * W, "#f6f1e6"); seam(sgn * 0.62, SW * 0.7, INK);
      for (let k = 0; k < 5; k++) { const y = T_TOP + (0.15 + 0.17 * k) * H, x = wrapX(y, sgn * (0.62 - 0.1 * (y - T_TOP) / H)); g.beginPath(); g.ellipse(x, y, 0.008 * W, 0.02 * W, 0, 0, 7); g.fillStyle = "#1c1a1a"; g.fill(); }
    }
  }
  if (lk.topStyle === "vest") {   // open vest over a light shirt: shirt band down the middle
    g.beginPath(); for (let i = 0; i <= 20; i++) { const y = T_TOP + (i / 20) * H; g.lineTo(wrapX(y, -0.32), y); } for (let i = 20; i >= 0; i--) { const y = T_TOP + (i / 20) * H; g.lineTo(wrapX(y, 0.32), y); }
    g.fillStyle = acc; g.fill(); seam(-0.32, SW, INK); seam(0.32, SW, INK);
  }
  if (!lk.plainCloth) clothDetail(g, lk, wrapX, seam, SW, turn, back);
  if (lk.badge) { const y = CHIN + 70, x = wrapX(y, 0.5); g.fillStyle = lk.badge; g.fillRect(x - 26, y - 13, 52, 26); g.lineWidth = SW; g.strokeStyle = INK; g.strokeRect(x - 26, y - 13, 52, 26); }
  if (lk.quilt) {   // quilted armour: a diamond grid of stitched lines
    g.strokeStyle = mul(top, 0.62); g.lineWidth = SW * 0.8;
    for (let k = -8; k <= 8; k++) { g.beginPath(); g.moveTo(-T_MAX + k * 44, T_TOP); g.lineTo(-T_MAX + k * 44 + 2 * T_MAX, T_BOT); g.stroke(); g.beginPath(); g.moveTo(T_MAX + k * 44, T_TOP); g.lineTo(T_MAX + k * 44 - 2 * T_MAX, T_BOT); g.stroke(); }
  }
  if (lk.belt) { const y = T_BOT - 0.2 * W; g.fillStyle = lk.belt; g.fillRect(-T_MAX, y, 2 * T_MAX, 0.075 * W); g.lineWidth = SW; g.strokeStyle = INK; g.beginPath(); g.moveTo(-T_MAX, y); g.lineTo(T_MAX, y); g.moveTo(-T_MAX, y + 0.075 * W); g.lineTo(T_MAX, y + 0.075 * W); g.stroke();
    const bx = wrapX(y, 0); g.fillStyle = "#e8c45a"; g.fillRect(bx - 0.05 * W, y - 0.01 * W, 0.1 * W, 0.095 * W); g.strokeRect(bx - 0.05 * W, y - 0.01 * W, 0.1 * W, 0.095 * W); }
  if (lk.tie && !back) {   // a tie from under the collar point
    const x0 = wrapX(CHIN + 30, 0), y0 = CHIN + 30, kn = 0.05 * W, len = 0.62 * W;
    const tp: P[] = [[x0 - kn, y0], [x0 + kn, y0], [x0 + 0.035 * W, y0 + 0.08 * W], [x0 + 0.075 * W, y0 + len - 0.06 * W], [x0, y0 + len], [x0 - 0.075 * W, y0 + len - 0.06 * W], [x0 - 0.035 * W, y0 + 0.08 * W]];
    g.beginPath(); tp.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = lk.tie; g.fill(); g.lineWidth = SW; g.lineJoin = "round"; g.strokeStyle = INK; g.stroke();
    g.strokeStyle = mul(lk.tie, 0.7); g.lineWidth = SW * 0.7; for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(x0 - 0.06 * W, y0 + k * 0.12 * W); g.lineTo(x0 + 0.06 * W, y0 + k * 0.12 * W - 0.04 * W); g.stroke(); }
  }
  if (lk.apron && !back) {   // canvas shop apron: bib from mid-chest to below the hem, neck strap, waist ties, a pocket with a pencil
    const ac = lk.apron, y0 = CHIN + 0.2 * W, y1 = T_BOT + 0.04 * W, hw0 = 0.2 * W, hw1 = T_MAX * 0.82;
    const ap = new Path2D(); ap.moveTo(-hw0, y0); ap.lineTo(hw0, y0); ap.lineTo(hw0, y0 + 0.18 * W); ap.quadraticCurveTo(hw1 * 1.05, y0 + 0.22 * W, hw1, y0 + 0.32 * W);
    ap.lineTo(hw1 * 0.96, y1 - 0.05 * W); ap.quadraticCurveTo(0, y1 + 0.04 * W, -hw1 * 0.96, y1 - 0.05 * W); ap.lineTo(-hw1, y0 + 0.32 * W); ap.quadraticCurveTo(-hw1 * 1.05, y0 + 0.22 * W, -hw0, y0 + 0.18 * W); ap.closePath();
    const agr = linG(g, -hw1, 0, hw1, 0); agr.addColorStop(0, mix(ac, "#ffffff", 0.1)); agr.addColorStop(0.55, ac); agr.addColorStop(1, mul(ac, 0.8));
    g.fillStyle = agr; g.fill(ap); g.lineWidth = SW; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(ap);
    g.save(); g.clip(ap); g.strokeStyle = mul(ac, 0.72); g.lineWidth = SW * 0.5; g.setLineDash([0.015 * W, 0.012 * W]);   // stitched hem inside the edge
    g.beginPath(); g.moveTo(-hw0 + 0.025 * W, y0 + 0.025 * W); g.lineTo(hw0 - 0.025 * W, y0 + 0.025 * W); g.stroke(); g.setLineDash([]);
    for (let k = 0; k < 3; k++) { const yy = y0 + (0.5 + 0.18 * k) * W; g.beginPath(); g.moveTo(-hw1 * 0.7, yy); g.quadraticCurveTo(0, yy + 0.03 * W, hw1 * 0.6, yy - 0.01 * W); g.strokeStyle = mul(ac, 0.85); g.lineWidth = SW * 0.45; g.stroke(); }   // canvas folds
    g.restore();
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * hw0 * 0.8, y0); g.quadraticCurveTo(sd * 0.14 * W, CHIN - 0.02 * W, 0, CHIN - 0.06 * W); g.strokeStyle = mul(ac, 0.78); g.lineWidth = 0.028 * W; g.stroke(); }   // neck strap
    const wy = y0 + 0.32 * W; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * hw1, wy); g.lineTo(sd * (T_MAX + 0.03 * W), wy + 0.02 * W); g.strokeStyle = mul(ac, 0.78); g.lineWidth = 0.026 * W; g.stroke(); }   // waist ties
    const px0 = -0.18 * W, py0 = y0 + 0.42 * W, pw = 0.36 * W, ph = 0.2 * W;   // pocket with a pencil
    g.beginPath(); g.moveTo(px0 + 0.22 * W, py0 + 0.02 * W); g.lineTo(px0 + 0.26 * W, py0 - 0.16 * W); g.lineWidth = 0.03 * W; g.strokeStyle = "#e8b83a"; g.stroke(); g.lineWidth = SW * 0.6; g.strokeStyle = INK; g.stroke();
    g.fillStyle = "#f3a0a0"; g.beginPath(); g.arc(px0 + 0.262 * W, py0 - 0.165 * W, 0.016 * W, 0, 7); g.fill();
    g.beginPath(); g.roundRect(px0, py0, pw, ph, 0.02 * W); g.fillStyle = mul(ac, 0.93); g.fill(); g.lineWidth = SW * 0.8; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(px0 + pw / 2, py0); g.lineTo(px0 + pw / 2, py0 + ph); g.strokeStyle = mul(ac, 0.7); g.lineWidth = SW * 0.5; g.stroke();
  }
  if (lk.lanyard && !back) {   // an ID card on a lanyard: two straps from the neck to a white card with a photo
    const cy = CHIN + (lk.cardDrop ?? 0.5) * W, cx = wrapX(cy, -0.1);
    g.strokeStyle = lk.lanyard; g.lineWidth = 0.03 * W; g.lineCap = "round";
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(wrapX(CHIN + 4, s * 0.55), CHIN + 4); g.quadraticCurveTo(wrapX(CHIN + 0.25 * W, s * 0.35), CHIN + 0.25 * W, cx + s * 0.03 * W, cy - 0.11 * W); g.stroke(); }
    const cw = 0.17 * W, ch = 0.22 * W; g.fillStyle = "#ffffff"; g.fillRect(cx - cw / 2, cy - ch / 2, cw, ch); g.lineWidth = SW; g.strokeStyle = INK; g.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);
    g.fillStyle = lk.lanyard; g.fillRect(cx - cw / 2, cy - ch / 2, cw, 0.035 * W);
    g.fillStyle = "#cfe3f4"; g.fillRect(cx - cw * 0.3, cy - ch * 0.22, cw * 0.6, ch * 0.4); g.fillStyle = "#f2b33d"; g.beginPath(); g.arc(cx, cy - ch * 0.05, 0.03 * W, 0, 7); g.fill();
    g.fillStyle = INK; for (let k = 0; k < 5; k++) g.fillRect(cx - cw * 0.32 + k * cw * 0.15, cy + ch * 0.27, cw * 0.07, ch * 0.13);   // barcode
  }
  if (lk.patch && !back) { const y = CHIN + 0.32 * W, x = wrapX(y, -0.55); g.beginPath(); g.arc(x, y, 0.07 * W, 0, 7); g.fillStyle = "#f6f2ea"; g.fill(); g.lineWidth = SW; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.ellipse(x - 0.005 * W, y, 0.04 * W, 0.022 * W, 0, 0, 7); g.fillStyle = lk.patch; g.fill(); g.beginPath(); g.moveTo(x + 0.03 * W, y); g.lineTo(x + 0.055 * W, y - 0.02 * W); g.lineTo(x + 0.055 * W, y + 0.02 * W); g.closePath(); g.fill(); }
  if (lk.nameTag && !back) { const y = CHIN + 0.36 * W, x = wrapX(y, 0.45), h = 0.1 * W;
    g.font = `900 ${Math.round(0.066 * W)}px "Arial Black", sans-serif`; const w = g.measureText(lk.nameTag).width + 0.07 * W;
    g.fillStyle = "#f8f6f0"; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 0.02 * W); g.fill(); g.lineWidth = SW; g.strokeStyle = INK; g.stroke();
    g.fillStyle = INK; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(lk.nameTag, x, y + 1); }
  // head shadow under the chin, glossy streak on the lit flank, rim on the shade edge
  // no shadow under the chin: the reference torso has no vertical gradient (slope -1.5 L*/W)
  const sp = linG(g, -LS * T_MAX * 0.85, 0, -LS * T_MAX * 0.4, 0); sp.addColorStop(0, "rgba(255,255,255,0)"); sp.addColorStop(0.5, "rgba(255,255,255,0.22)"); sp.addColorStop(1, "rgba(255,255,255,0)");
  g.filter = "blur(7px)"; g.fillStyle = sp; g.beginPath(); g.ellipse(-LS * 0.62 * T_MAX, (CHIN + T_BOT) / 2 + 10, 0.3 * T_MAX, (T_BOT - CHIN) * 0.36, 0, 0, Math.PI * 2); g.fill(); g.filter = "none";
  g.restore();
};

// ---------------- head, hair, face ----------------
// head and hair are traced from reference frames (rickTraced.ts): the head fill (its top edge is the hairline) and the
// hair cap, in head-width units from the chin. The cap is drawn first, the face on top: its ink is the fringe line.
type Tmpl = "kyle" | "gone" | "wrong";
const CLOSE_CAP = [0.42, -0.22, -0.42, -0.22];   // closes a hand-traced cap edge through the inside of the head
const TMPL: Record<Tmpl, { head: number[]; cap: number[]; part: number }> = {
  kyle: { head: TRACED.kyle.head, cap: TRACED.kyle.cap!, part: 0.16 },
  // every character uses Kyle's traced head (the user's pick, 2026-12-18); only the hair cap changes
  gone: { head: TRACED.kyle.head, cap: [...HAND_CAPS.gone, ...CLOSE_CAP], part: -0.15 },
  wrong: { head: TRACED.kyle.head, cap: [...HAND_CAPS.wrong, ...CLOSE_CAP], part: -0.12 },
};
const toLocal = (a: number[], dx = 0): P[] => { const o: P[] = []; for (let i = 0; i < a.length; i += 2) o.push([a[i] * W + dx, RY + a[i + 1] * W]); return o; };
const tmplOf = (lk: Look): Tmpl => lk.tmpl ?? (lk.hat ? "wrong" : lk.hairStyle === "side" ? "wrong" : lk.hairStyle === "bun" ? "gone" : "kyle");   // under a hat: the thin cap (no tuft)
const headPathT = (lk: Look) => smoothPath(toLocal(TMPL[tmplOf(lk)].head));
/** the hairline (top of the face fill) near the middle of the face, head-local y */
const hairlineY = (lk: Look) => { const h = toLocal(TMPL[tmplOf(lk)].head); return Math.min(...h.filter(([x]) => Math.abs(x) < 0.22 * W).map(([, y]) => y)); };
// ---- tint states (research P146, P155, P179): a whole face or figure recolours to show a state. Anger: purple fills
// the face from the chin up in ~6 frames and holds (V08, rgb 157,81,199). Dimming light: cream -> lavender -> periwinkle
// in visible steps (V10). Fear/shock: drains to pale blue-white (V07). Lamp light: cream (V02). Fire: a warm cast over
// the figure (V08). Grey: the whole figure greys out (V01). Daylight heads never change (0 of 27 shots).
export type Tint = { kind: "anger" | "dim" | "drained" | "lamp" | "fire" | "grey"; k: number };   // k 0..1 progress
let ANGER = 0;
const tintSkin = (skin: string, t?: Tint) => {
  if (!t || t.k <= 0) return skin;
  switch (t.kind) {
    case "dim": { const steps = ["#fcf6f1", "#d9cfe9", "#aab3e3"], i = Math.min(2, Math.floor(t.k * 2.999)); return steps[i]; }   // visible steps, not a fade
    case "drained": return mix(skin, "#dde8f6", Math.min(1, t.k));
    case "lamp": return mix(skin, "#f3dfb2", Math.min(1, t.k));
    default: return skin;
  }
};
/** head paint (shading_walk_report.md, 58 heads): the face is FLAT warm cream (#fcf6f1); the shade is only a lavender
 *  crescent (#e1d4de) along the bottom and the right edge. Painted as the shade colour, then the lit colour shifted
 *  toward the upper-left light with a soft edge, so the crescent is left showing on the shade side */
const headFill = (_g: CanvasRenderingContext2D, skin?: string) => (g: CanvasRenderingContext2D, shape: Path2D) => {
  const lit = skin ?? "#fcf6f1", sh = skin ? mix(skin, "#b9a6bf", 0.4) : "#dccfda";   // narrower band: its darkest tenth measured #e5d9e1 with #e1d4de (ref #e1d4de)
  g.fillStyle = sh; g.fill(shape);
  g.save(); g.clip(shape);
  const m = g.getTransform(), px = Math.hypot(m.a, m.b);   // canvas pixels per unit: blur is in pixels
  g.filter = `blur(${(0.018 * W * px).toFixed(1)}px)`; g.translate(-LS * 0.035 * W, -0.045 * W); g.fillStyle = lit; g.fill(shape);
  if (ANGER > 0) {   // purple rising from the chin (the same lit/shade split, in purple)
    g.restore(); g.save(); g.clip(shape); const top = RY + 0.05 * W - ANGER * 1.15 * W;
    g.beginPath(); g.rect(-W, top, 2 * W, 3 * W); g.clip();
    g.filter = "none"; g.fillStyle = "#7c3aa6"; g.fill(shape);
    g.filter = `blur(${(0.018 * W * px).toFixed(1)}px)`; g.translate(-LS * 0.035 * W, -0.045 * W); g.fillStyle = "#9d51c7"; g.fill(shape);
  }   // bottom band: -10 at 0.085, -8.1 at 0.06 (ref -6.3); right edge -6.0 at 0.035 (ref -6.0)
  g.restore();
  if (ANGER > 0) return;
  // 2.5D (user, 2026-12-20, option A): shade the head like a ball, as on the reference cop, office and beach heads -
  // the brightest spot sits up-left toward the light, the head darkens 10-20 % toward the outline with a cool
  // lavender on the shade side, and a thin cool rim of light runs just inside the outline on that side
  g.save(); g.clip(shape);
  const m2 = g.getTransform(), px2 = Math.hypot(m2.a, m2.b), cx = SK_C[0], cy = SK_C[1];
  const ball = radG(g, cx - LS * 0.05 * W - 0.1 * W, cy - 0.17 * W, 0.03 * W, cx - LS * 0.05 * W, cy - 0.04 * W, 0.6 * W);
  ball.addColorStop(0, "rgba(255,255,255,0.32)"); ball.addColorStop(0.4, "rgba(255,255,255,0)"); ball.addColorStop(0.7, "rgba(150,132,176,0.14)"); ball.addColorStop(1, "rgba(112,94,146,0.4)");   // round 2: the first pass barely showed on the near-white face
  g.fillStyle = ball; g.fill(shape);
  g.filter = `blur(${(0.012 * W * px2).toFixed(1)}px)`; g.translate(-LS * 0.03 * W, -0.03 * W);   // rim: a band of the outline shifted up-left falls inside the lower-right edge
  g.strokeStyle = "rgba(236,240,255,0.55)"; g.lineWidth = 0.035 * W; g.stroke(shape);
  g.restore();
};
// ---- the head is one skull; the hair is the skull minus the face (so it always fills the head) ----
// front: the face is Kyle's traced face fill (its top edge is the hairline); turned: the face narrows and slides toward
// the facing side, so more of the top and back is hair (reference side walks); back view: no face, hair down to the nape
const SK_C: P = [0, RY - 0.47 * W];
/** farthest crossing of a ray from c with a closed polygon (-1 if none) */
const rayPoly = (poly: P[], c0: P, th: number) => {
  const dx = Math.cos(th), dy = Math.sin(th); let best = -1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = ((a[0] - c0[0]) * ey - (a[1] - c0[1]) * ex) / den, u = ((a[0] - c0[0]) * dy - (a[1] - c0[1]) * dx) / den;
    if (t > 0 && u >= 0 && u <= 1) best = Math.max(best, t);
  }
  return best;
};
/** circular moving-average smoothing (removes the pixel steps the trace left in the hairline) */
const smoothPts = (p: P[], passes: number): P[] => { let q = p; for (let k = 0; k < passes; k++) q = q.map((_, i) => { const a = q[(i - 1 + q.length) % q.length], b = q[i], c2 = q[(i + 1) % q.length]; return [(a[0] + 2 * b[0] + c2[0]) / 4, (a[1] + 2 * b[1] + c2[1]) / 4] as P; }); return q; };
const FACE_PTS = smoothPts(toLocal(TRACED.kyle.head), 4);
/** the skull: a full dome on top, Kyle's traced (lopsided) jaw below */
/** the bald head: the measured Rick's bald outline, as the ink's centre line (outer edge 0.98 W wide, chin on the chin line) */
const BALD_PTS: P[] = (() => { const o: P[] = [], k = 0.94 * W, top = RY - 0.02 * W - 0.956 * k; for (let i = 0; i < BALD_HEAD.length; i += 2) o.push([BALD_HEAD[i] * k, top + BALD_HEAD[i + 1] * k]); return o; })();
/** the bald head drawn as the measured ring: the face (inner edge) filled with the head shading, the ink between the inner
 *  and outer edge with the measured thickness at every angle (x INKK); sq squeezes it sideways for turned views */
const BALD_GEO = (() => {
  const n = 360, ri: number[] = [], tk: number[] = [];
  for (let i = 0; i < n; i++) { const a = i / 5, k = Math.floor(a), f = a - k, j = (k + 1) % 72; ri.push(BALD_RI[k % 72] * (1 - f) + BALD_RI[j] * f); tk.push(BALD_TK[k % 72] * (1 - f) + BALD_TK[j] * f); }
  let x0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) { const a = (i * Math.PI) / 180, r = ri[i] + tk[i]; x0 = Math.min(x0, r * Math.cos(a)); x1 = Math.max(x1, r * Math.cos(a)); y1 = Math.max(y1, r * Math.sin(a)); }
  const S = (0.98 * W) / (x1 - x0), cy = RY - y1 * S;
  return { n, ri, tk, S, cy };
})();
/** hair showing under a hat: a sideburn patch hugging each side of the head just below the band (the one on the far
 *  side of a turned head shrinks, the near-back one grows), and from behind a band of hair across the back of the head */
const underHatHair = (g: CanvasRenderingContext2D, lk: Look, inner: Path2D, turn: number, back: boolean) => {
  const col = lk.hair ?? "#4a3226", B0 = BRIM_Y + 0.02 * W, off = back ? 0 : turn * 0.18 * W, region = new Path2D();
  if (back) {
    region.moveTo(-W, B0 - 0.04 * W); region.lineTo(W, B0 - 0.04 * W); region.lineTo(W, B0 + 0.2 * W);
    for (let i = 0; i <= 12; i++) { const x = W - (2 * W * i) / 12; region.lineTo(x, B0 + (i % 2 ? 0.27 : 0.22) * W); }   // a ragged lower edge
    region.closePath();
  } else for (const sgn of [-1, 1]) {
    const k = clamp(1 - sgn * turn * 0.9, 0.25, 1.6), x0 = sgn * 0.62 * W, x1 = sgn * (0.5 - 0.12 * k) * W + off * 0.4;
    region.moveTo(x0, B0 - 0.04 * W); region.lineTo(x1, B0 - 0.04 * W); region.quadraticCurveTo(x1 - sgn * 0.01 * W, B0 + 0.08 * W, x1 + sgn * 0.02 * W, B0 + (0.1 + 0.06 * k) * W);   // the sideburn point
    region.quadraticCurveTo(x1 + sgn * 0.08 * W, B0 + 0.12 * W, x0, B0 + (0.18 + 0.05 * k) * W); region.closePath();
  }
  g.save(); g.clip(inner);
  const gr = linG(g, -0.4 * W, B0 - 0.05 * W, 0.45 * W, B0 + 0.25 * W);
  gr.addColorStop(0, mix(col, "#ffffff", 0.14)); gr.addColorStop(0.55, col); gr.addColorStop(1, mul(col, 0.7));
  g.fillStyle = gr; g.fill(region);
  g.save(); g.clip(region); g.strokeStyle = mul(col, 0.68); g.lineWidth = 0.011 * W; g.lineCap = "round";
  for (let k = 0; k < 6; k++) { const x = -0.5 * W + k * 0.2 * W; g.beginPath(); g.moveTo(x, B0 - 0.02 * W); g.quadraticCurveTo(x + 0.02 * W, B0 + 0.08 * W, x - 0.01 * W, B0 + 0.18 * W); g.stroke(); }   // a few strands
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 0.026 * W * Math.min(INKK, 1.15); g.lineJoin = "round"; g.stroke(region);
  g.restore();
};
// the measured ring (tk) is heavy on its left (its source was lit from the right), so it is mirrored for light from the left
export const baldHead = (g: CanvasRenderingContext2D, lk: Look, dx: number, sq: number, turn = 0, back = false, rim?: [lit: number, shade: number, outset?: number, temple?: number]) => {
  const { n, ri, tk, S, cy } = BALD_GEO, inner = new Path2D(), outer = new Path2D();
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const base = ri[i] * S;
    // Carry both edges together from the temple into the cheek so the ink stays even.
    const angle = i > 180 ? i - 360 : i;
    const cheek = rim?.[3] && Math.abs(angle-12) < 46 ? rim[3]*(1+Math.cos((angle-12)*Math.PI/46))/2 : 0;
    const r2 = base + (tk[rim || LS < 0 ? i : (540 - i) % 360] * S + (rim?.[2] ?? 0)) * INKK + cheek;
    // light from the right: ease the weight in and out, or its corner shows as a dent in the chin (from the left the measured rim hides it)
    const q = rim ? (inkW(c,s,rim[0],rim[1]) - rim[0]) / (rim[1] - rim[0]) : 0;
    const r1 = rim ? r2 - (rim[0] + (rim[1] - rim[0]) * (LS > 0 ? q : q*q*(3 - 2*q)))*INKK : base;
    const pi: P = [dx + r1 * c * sq, cy + r1 * s], po: P = [dx + r2 * c * sq, cy + r2 * s];
    i ? inner.lineTo(...pi) : inner.moveTo(...pi); i ? outer.lineTo(...po) : outer.moveTo(...po);
  }
  inner.closePath(); outer.closePath();
  g.fillStyle = INK; g.fill(outer); headFill(g, lk.skin)(g, inner);
  if (lk.cut && !lk.hat) drawCut(g, lk, inner, turn, back);
  else if ((lk.cut || lk.hair) && lk.hat) underHatHair(g, lk, inner, turn, back);   // user, 2026-12-20: hatted characters show their hair
  return inner;
};
/** long hair (and the back of a mullet): two curtains falling beside the face from the temples, outside the head
 *  line; from behind one sheet down the back of the head */
const drawLongHair = (g: CanvasRenderingContext2D, lk: Look, turn: number, back: boolean) => {
  const col = lk.hair ?? "#4a3226", { cy } = BALD_GEO, top = cy - BALD_GEO.ri[270] * BALD_GEO.S, H = BALD_GEO.ri[90] * BALD_GEO.S + BALD_GEO.ri[270] * BALD_GEO.S;
  const mullet = lk.cut === "mullet", off = back ? 0 : -turn * 0.1 * W;   // the mass swings a little behind the turn
  const yTop = top + H * (mullet ? 0.55 : 0.1), yBot = top + H * (mullet ? 1.06 : 1.16), hw = (mullet ? 0.34 : 0.52) * W;
  const pts: P[] = [];
  for (let i = 0; i <= 24; i++) { const a = Math.PI + (Math.PI * i) / 24; pts.push([off + hw * Math.cos(a), yTop + 0.3 * H + (0.3 * H) * Math.sin(a)]); }   // round top
  // the sides hang straight and narrow a little toward a soft, slightly ragged hem with rounded corners
  pts.push([off + hw * 1.02, (yTop + yBot) / 2], [off + hw * 0.92, yBot - 0.08 * H], [off + hw * 0.72, yBot]);
  for (let i = 1; i < 6; i++) { const u = 0.72 - (1.44 * i) / 6; pts.push([off + u * hw, yBot + 0.025 * H * (1 - Math.abs(Math.sin(i * 1.9)))]); }
  pts.push([off - hw * 0.72, yBot], [off - hw * 0.92, yBot - 0.08 * H], [off - hw * 1.02, (yTop + yBot) / 2]);
  const gr = linG(g, -hw, yTop, hw, yBot); gr.addColorStop(0, mix(col, "#ffffff", 0.1)); gr.addColorStop(0.5, mul(col, 0.92)); gr.addColorStop(1, mul(col, 0.62));
  const path = inkedVar(g, pts, gr, HEAD_LIT, HEAD_SHADE);
  g.save(); g.clip(path); g.strokeStyle = mul(col, 0.62); g.lineWidth = 0.012 * W; g.lineCap = "round";
  for (const u of [-0.8, -0.55, 0.55, 0.8]) { g.beginPath(); g.moveTo(off + u * hw, yTop + 0.35 * H); g.quadraticCurveTo(off + u * hw * 1.08, (yTop + yBot) / 2, off + u * hw * 0.92, yBot - 0.05 * H); g.stroke(); }
  g.restore();
};
/** optional footwear round the ink foot (heel at the ankle F, toe at T): boots rise up the shin, sandals are a sole and
 *  a strap, dress shoes and sneakers a rounded shoe (sneakers with a white sole) */
const drawShoe = (g: CanvasRenderingContext2D, sh: NonNullable<Look["shoes"]>, Hp: P, F: P, T: P) => {
  const dx = T[0] - F[0], dy = T[1] - F[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = uy, ny = -ux;   // along the foot / up from the sole
  const up = ny < 0 ? 1 : -1, at = (a: number, b: number): P => [F[0] + ux * a + nx * b * up, F[1] + uy * a + ny * b * up];
  const col = sh.color, sole = sh.kind === "sneakers" ? "#f4f1ec" : mul(col, 0.55);
  if (sh.kind === "sandals") {
    inkedVar(g, [at(-0.05 * W, -0.01 * W), at(L + 0.03 * W, -0.01 * W), at(L + 0.03 * W, -0.035 * W), at(-0.05 * W, -0.035 * W)], col, 0.008 * W, 0.012 * W);
    g.beginPath(); g.moveTo(...at(0.35 * L, 0.03 * W)); g.lineTo(...at(0.55 * L, -0.012 * W)); g.lineWidth = 0.02 * W; g.strokeStyle = col; g.stroke(); return;
  }
  const hgt = sh.kind === "boots" ? 0.2 * W : 0.07 * W, toeUp = sh.kind === "dress" ? 0.045 * W : 0.06 * W;
  const pts: P[] = [at(-0.05 * W, -0.035 * W), at(L * 0.6, -0.035 * W), at(L + 0.045 * W, -0.03 * W), at(L + 0.055 * W, 0.0), at(L + 0.02 * W, toeUp * 0.9), at(L * 0.5, toeUp), at(0.05 * W, hgt), at(-0.05 * W, hgt)];
  if (sh.kind === "boots") { const sx = Hp[0] - F[0], sy = Hp[1] - F[1], sl = Math.hypot(sx, sy) || 1; const k = 0.22 * W / sl; pts.splice(6, 2, [F[0] + sx * k + nx * 0.04 * W * up + ux * 0.04 * W, F[1] + sy * k], [F[0] + sx * k - ux * 0.05 * W, F[1] + sy * k]); }
  const path = inkedVar(g, pts, col, 0.01 * W, 0.018 * W);
  g.save(); g.clip(path);
  g.fillStyle = sole; g.beginPath(); [at(-0.06 * W, -0.04 * W), at(L + 0.07 * W, -0.04 * W), at(L + 0.07 * W, -0.012 * W), at(-0.06 * W, -0.012 * W)].forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill();
  g.beginPath(); g.moveTo(...at(0.25 * L, toeUp * 0.9)); g.quadraticCurveTo(...at(0.6 * L, toeUp * 1.1), ...at(L * 0.95, toeUp * 0.6)); g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 0.012 * W; g.stroke();   // the glint along the toe
  if (sh.kind === "sneakers") { g.beginPath(); g.moveTo(...at(0.15 * L, 0.035 * W)); g.lineTo(...at(0.55 * L, 0.05 * W)); g.strokeStyle = "#f4f1ec"; g.lineWidth = 0.014 * W; g.stroke(); }
  g.restore();
};
/** a cape hanging from the shoulders to the knees, widening, with a gold scalloped hem; seen from behind it covers the back */
const drawCape = (g: CanvasRenderingContext2D, col: string, turn: number, bob: number, back: boolean) => {
  const top = CHIN + 0.05 * W + bob, bot = -0.32 * W, cx = -turn * 0.12 * W, wTop = 0.3 * W, wBot = 0.5 * W;
  const pts: P[] = [[cx - wTop, top], [cx + wTop, top], [cx + wBot, bot]];
  for (let i = 1; i < 12; i++) { const u = 1 - (2 * i) / 12; pts.push([cx + u * wBot, bot + 0.035 * W * Math.abs(Math.sin(i * Math.PI / 2))]); }
  pts.push([cx - wBot, bot]);
  const gr = linG(g, cx - wBot, 0, cx + wBot, 0); gr.addColorStop(0, mix(col, "#ffffff", 0.12)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.62));
  const path = inkedVar(g, pts, gr, HEAD_LIT, HEAD_SHADE);
  g.save(); g.clip(path);
  g.beginPath(); for (let i = 0; i <= 24; i++) { const u = -1 + (2 * i) / 24, x = cx + u * wBot, y = bot - 0.05 * W + 0.03 * W * Math.abs(Math.sin(i * Math.PI / 2)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.strokeStyle = "#e2b84a"; g.lineWidth = 0.035 * W; g.stroke();   // the scalloped gold trim
  for (const u of [-0.45, 0.1, 0.55]) { g.beginPath(); g.moveTo(cx + u * wTop, top + 0.1 * W); g.quadraticCurveTo(cx + u * (wTop + wBot) / 2, (top + bot) / 2, cx + u * wBot, bot - 0.08 * W); g.strokeStyle = mul(col, 0.72); g.lineWidth = 0.014 * W; g.stroke(); }   // folds
  g.restore(); void back;
};
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** a haircut: hairline y (0 = head top, 1 = chin) as a function of u (-1 left edge .. 1 right edge, in face space) */
const cutLine = (cut: Cut, u: number, back: boolean): number => {
  const a = Math.abs(u);
  if (back) return cut === "sides" ? 0.36 : cut === "afro" ? 0.82 + 0.06 * (1 - a * a) : 0.6 + 0.16 * (1 - a * a) - 0.06 * a ** 4;   // the afro mass covers the back of the head
  switch (cut) {
    case "crop": return 0.3 + 0.02 * u * u + 0.3 * sstep(0.72, 0.98, a);                                  // short, square sideburns
    case "fringe": { const t = (u * 3.5 + 10) % 1; return 0.36 + 0.07 * Math.abs(t - 0.5) * 2 + 0.24 * sstep(0.75, 0.98, a); }   // pointed bangs
    case "swoop": return 0.22 + 0.16 * (u + 1) / 2 - 0.05 * Math.exp(-(((u - 0.45) / 0.18) ** 2)) + 0.28 * sstep(0.78, 0.98, a);   // swept to one side
    case "curly": return 0.32 + 0.045 * Math.abs(Math.sin(u * Math.PI * 3.5)) + 0.22 * sstep(0.7, 0.98, a);   // a row of round curls
    case "sides": case "combover": case "tufts": case "topknot": return 2;   // bald on top: only the side patches (below)
    case "part": {   // a side part on the left; the hair sweeps right and ends in a point over the right brow
      if (u < -0.38) return 0.24 + 0.34 * sstep(0.72, 0.98, a);
      return 0.2 + 0.13 * sstep(-0.38, 0.45, u) + 0.05 * Math.exp(-(((u - 0.5) / 0.08) ** 2)) + 0.22 * sstep(0.8, 0.98, a);   // the point stays clear of the brow
    }
    case "bowl": return 0.4 + 0.015 * u * u + 0.22 * sstep(0.74, 0.98, a);                                 // a low round fringe
    case "quiff": return 0.25 - 0.06 * Math.exp(-((u / 0.32) ** 2)) + 0.3 * sstep(0.72, 0.98, a);          // lifted off the forehead in the middle
    case "spiky": { const t = (u * 3 + 10) % 1; return 0.27 + 0.06 * (1 - Math.abs(t - 0.5) * 2) + 0.3 * sstep(0.72, 0.98, a); }   // short spikes pointing down
    case "pompadour": return 0.22 - 0.05 * Math.exp(-((u / 0.4) ** 2)) + 0.32 * sstep(0.74, 0.98, a);   // swept up off the forehead, volume above (hairVol)
    case "afro": return 0.3 + 0.035 * Math.abs(Math.sin(u * Math.PI * 4)) + 0.26 * sstep(0.7, 0.98, a);   // a round mass of curls, volume all round
    case "long": return 0.28 + 0.03 * u * u + 0.5 * sstep(0.7, 0.98, a);   // down past the ears; curtains outside the head (drawLongHair)
    case "mullet": return 0.3 + 0.02 * u * u + 0.3 * sstep(0.72, 0.98, a);   // short in front; the long back shows at the nape
  }
};
const drawCut = (g: CanvasRenderingContext2D, lk: Look, inner: Path2D, turn: number, back: boolean) => {
  const cut = lk.cut!, col = lk.hair ?? "#4a3226", { cy } = BALD_GEO, vol = (lk.hairVol ?? (cut === "pompadour" ? 0.1 : cut === "afro" ? 0.16 : 0)) * W, patchy = cut === "sides" || cut === "combover" || cut === "tufts" || cut === "topknot";
  const top = cy - BALD_GEO.ri[270] * BALD_GEO.S, H = BALD_GEO.ri[90] * BALD_GEO.S + BALD_GEO.ri[270] * BALD_GEO.S;
  const off = back ? 0 : turn * 0.22 * W, sq = 1 - 0.45 * Math.abs(turn), half = 0.5 * W;
  // a turned head (reference turns: the curly prisoner and the brown-haired man in the pink-cell clip): the hair stays a
  // cap; round the back its edge runs on at about the same height, easing down to mid-head - no sideburn drop on the
  // far side, no step at the temple, and the lower back of the head stays bare
  const up = back ? 0 : (lk.hairUp ?? 0) * W;
  const yAt = (x: number) => yAt0(x) - up * (1 - 0.5 * sstep(0.8, 1.4, Math.abs((x - off) / (half * sq))));   // the raise fades toward the sides
  const yAt0 = (x: number) => {
    const u = (x - off) / (half * sq), a = Math.abs(u);
    if (back || Math.abs(turn) <= 0.2) return top + H * cutLine(cut, clamp(u, -1, 1), back);
    const facing = Math.sign(u) === Math.sign(turn);
    if (facing) return top + H * cutLine(cut, clamp(u, -1, 1), false);
    if (a <= 0.7) return top + H * cutLine(cut, u, false);
    const f0 = cutLine(cut, Math.sign(u) * 0.7, false);
    return top + H * (f0 + (0.5 - f0) * sstep(0.7, 1.5, a));
  };

  const region = new Path2D(), line: P[] = [];
  const xr = cut === "afro" ? 0.9 : 0.6; for (let i = 0; i <= 120; i++) { const x = -xr * W + (2 * xr * W * i) / 120; line.push([x, yAt(x)]); }   // the afro mass reaches past the head sides
  if (patchy && !back) {   // two patches over the ears, a bald dome between (tufts: bigger and bushier)
    for (const sgn of [-1, 1]) {
      const big = cut === "tufts" ? 1 : 0;
      const x0 = sgn * 0.62 * W, x1 = sgn * (0.4 - 0.08 * big) * W + off * 0.5, y0 = top + H * (0.36 - 0.06 * big), y1 = top + H * (0.6 + 0.04 * big);   // thin crescents hugging the head edge
      region.moveTo(x0, y0 - 0.02 * W); region.quadraticCurveTo(x1, y0, x1, (y0 + y1) / 2); region.quadraticCurveTo(x1 + sgn * 0.02 * W, y1, x0, y1 + 0.04 * W); region.closePath();
    }
  } else if (patchy) {   // from behind: a horseshoe band round the back of the head, the crown stays bald
    // a horseshoe low round the back: its top edge dips toward the middle, the crown above stays bald
    const y0 = top + H * 0.44, y1 = top + H * 0.74; region.moveTo(-W, y1 - 0.06 * W); region.lineTo(-W, y0 - 0.12 * W); region.quadraticCurveTo(0, y0 + 0.16 * W, W, y0 - 0.12 * W); region.lineTo(W, y1 - 0.06 * W); region.quadraticCurveTo(0, y1 + 0.1 * W, -W, y1 - 0.06 * W); region.closePath();
  } else { region.moveTo(-W, top - W); region.lineTo(W, top - W); for (let i = line.length - 1; i >= 0; i--) region.lineTo(...line[i]); region.closePath(); }
  const grown = (grow: number) => { const { n, ri, S } = BALD_GEO, q = new Path2D(), sqH = 1 - 0.06 * Math.abs(turn);
    for (let i = 0; i < n; i++) { const a = (i * Math.PI) / 180, up = Math.max(0, -Math.sin(a)), r = ri[i] * S + grow * (cut === "afro" ? clamp(0.95 - 0.9 * Math.sin(a), 0, 1) : up ** 0.7); const pt: P = [r * Math.cos(a) * sqH + (back ? 0 : turn * 0.06 * W * (Math.abs(turn) < 0.3 ? 1 : 0)), cy + r * Math.sin(a)]; i ? q.lineTo(...pt) : q.moveTo(...pt); }
    q.closePath(); return q; };
  if (vol > 0 && !patchy) {   // the hair's own outline, a little outside the head's on top
    g.save(); g.clip(grown(vol + 0.022 * W * Math.min(INKK, 1.2))); g.fillStyle = INK; g.fill(region); g.restore();
  }
  g.save(); g.clip(vol > 0 && !patchy ? grown(vol) : inner);
  // shading as in the hair sheet the user picked (study/work/hair_before.png): one diagonal ramp, light upper left
  const gr = linG(g, -0.4 * W, top, 0.45 * W, top + 0.5 * H);
  // the colouring the user confirmed twice (hair_before.png): this ramp plus one soft white sheen
  gr.addColorStop(0, mix(col, "#ffffff", 0.14)); gr.addColorStop(0.55, col); gr.addColorStop(1, mul(col, 0.7));
  g.fillStyle = gr; g.fill(region);
  if (cut === "tufts") { g.save(); g.clip(region); g.strokeStyle = mix(col, "#ffffff", 0.3); g.lineWidth = 0.012 * W; for (let k = 0; k < 14; k++) { const x = -0.6 * W + k * 0.09 * W, y = top + H * (0.34 + 0.1 * rnd(lk.seed ?? 1, k)); g.beginPath(); g.arc(x, y, 0.04 * W, 3.6, 5.8); g.stroke(); } g.restore(); }
  g.save(); g.clip(region);   // highlights, part line and, for curls, curl strokes
  // Reference straight hair (study/part_line_refs.jpg): a part only on straight short cuts, off the middle by 10-35 %
  // of half the head, long (55-80 % of the way down to the hairline), lower end leaning to the wider side, ink-dark,
  // tapered; thin dark strands fan out from it toward the sweep; highlights are 2-3 soft streaks of a lighter hair
  // tone curving along the crown on both sides of the part (no pure white). Curls alone get thin white crescents.
  const partU2: Partial<Record<Cut, number>> = { part: 0, crop: 0, swoop: 0, bowl: 0 };   // in the middle (user, 2026-12-20)
  const pu = back || Math.abs(turn) > 0.6 ? undefined : partU2[cut];
  const R = 0.47 * W, rTop = BALD_GEO.ri[270] * BALD_GEO.S;
  const headTop = (x: number) => { const d = clamp(x - off * 0.3, -R * 0.97, R * 0.97); return cy - Math.sqrt(R * R - d * d) * (rTop / R); };
  if (!patchy && cut !== "curly") {
    const cxB = off * 0.6, cyB = top + 0.5 * W, R0 = 0.47 * W;
    const ap = pu !== undefined ? Math.atan2(headTop(off + pu * half * sq) - cyB, off + pu * half * sq - cxB) + Math.PI * 2 : Math.PI * 1.5;
    const streak = (a0: number, a1: number, d: number, alpha: number) => {
      if (a1 - a0 < 0.05) return;
      g.beginPath(); for (let i = 0; i <= 16; i++) { const a = a0 + ((a1 - a0) * i) / 16, r = R0 - d; const pt: P = [cxB + r * Math.cos(a), cyB - r * 0.95 + r * 0.6 * (Math.sin(a) + 1)]; i ? g.lineTo(...pt) : g.moveTo(...pt); }   // flatter than the crown, as on c14
      g.globalAlpha = alpha; g.stroke(); g.globalAlpha = 1;
    };
    const lo = Math.PI * 1.08, hi = Math.PI * 1.9;
    // the sheen: same soft white as the picked sheet, but a crescent that follows the round of the head just inside
    // the outline (user, 2026-12-20: "the white line curves round with the head"), big on the lit side of the part,
    // small on the other
    const crescent = (a0: number, a1: number, r0: number, r1: number, alpha: number) => {
      const q = new Path2D(), N = 20, pt = (a: number, r: number): P => [cxB + r * Math.cos(a), cyB + r * 0.95 * Math.sin(a)];
      for (let i = 0; i <= N; i++) { const a = a0 + ((a1 - a0) * i) / N, k = Math.sin((Math.PI * i) / N); const p2 = pt(a, r0 - (r0 - r1) * (0.25 + 0.75 * k)); i ? q.lineTo(...p2) : q.moveTo(...p2); }
      for (let i = N; i >= 0; i--) q.lineTo(...pt(a0 + ((a1 - a0) * i) / N, r0));
      q.closePath(); g.save(); g.filter = `blur(${(0.006 * W).toFixed(1)}px)`; g.fillStyle = `rgba(255,255,255,${alpha})`; g.fill(q); g.restore();
    };
    if (LS > 0) { crescent(Math.PI * 1.1, ap - 0.06, R0 - 0.028 * W, R0 - 0.105 * W, 0.28); crescent(ap + 0.06, Math.PI * 1.74, R0 - 0.028 * W, R0 - 0.085 * W, 0.17); }
    else { crescent(Math.PI * 1.26, ap - 0.06, R0 - 0.028 * W, R0 - 0.085 * W, 0.17); crescent(ap + 0.06, Math.PI * 1.9, R0 - 0.028 * W, R0 - 0.105 * W, 0.28); }
    // strand lines (reference c14/c13): long, darker hair tone, about 0.01 W, following the crown on both sides of
    // the part, one between and one under the highlight streaks; crisp, not blurred
    if (!back) { g.save(); g.lineCap = "round"; g.strokeStyle = mul(col, 0.68); g.lineWidth = 0.013 * W;   // each about 0.4 W long, as on c14; none from behind
    streak(Math.max(lo, ap - 0.8), ap - 0.08, 0.105 * W, 0.95); streak(ap + 0.08, Math.min(hi, ap + 0.75), 0.105 * W, 0.95);
    streak(Math.max(lo, ap - 0.65), ap - 0.18, 0.17 * W, 0.8); streak(ap + 0.2, Math.min(hi, ap + 0.6), 0.17 * W, 0.8);
    g.restore(); }
  }
  if (!patchy && pu !== undefined) {
    const x0 = off + pu * half * sq, y0 = headTop(x0) - 0.01 * W, depth = yAt(x0) - headTop(x0), len = 0.68 * depth, dir = -Math.sign(pu) || 1;
    const lean = pu === 0 ? 0 : dir * 0.02 * W;
    g.lineCap = "round";
    taper(g, [x0, y0], [x0 + lean * 0.45, y0 + len * 0.5], [x0 + lean, y0 + len], 0.019 * W * Math.min(INKK, 1.15), 0.9, 0.25);
  }
  if (cut === "combover" && !back) {   // a few long strands laid across the bald top
    g.restore();   // out of the hair clip (the strands lie on the bald top), still inside the head
    for (let k = 0; k < 4; k++) { const y = top + (0.12 + 0.05 * k) * H; g.beginPath(); g.moveTo(-0.45 * W + off, y + 0.12 * H); g.quadraticCurveTo(off, y - 0.06 * H, 0.42 * W + off, y + 0.1 * H); g.strokeStyle = mul(col, 0.85); g.lineWidth = 0.018 * W; g.lineCap = "round"; g.stroke(); g.strokeStyle = mix(col, "#ffffff", 0.3); g.lineWidth = 0.006 * W; g.stroke(); }
    g.save(); g.clip(region);
  }
  if (cut === "afro") { g.strokeStyle = mul(col, 0.6); g.lineWidth = 0.014 * W; g.lineCap = "round";   // curl marks all over the mass
    for (let i = 0; i < 26; i++) { const x = off + (rnd(lk.seed ?? 1, i) - 0.5) * 1.1 * W, y = top - vol * 0.7 + (rnd(lk.seed ?? 1, i + 40) * 0.55) * H; g.beginPath(); g.arc(x, y, 0.03 * W, 0.3, Math.PI * 1.4); g.stroke(); }
    g.strokeStyle = "rgba(228,238,255,0.75)"; g.lineWidth = 0.008 * W;
    for (let i = 0; i < 12; i++) { const x = off - LS * (0.35 - rnd(lk.seed ?? 1, i + 80) * 0.45) * W, y = top - vol * 0.6 + rnd(lk.seed ?? 1, i + 90) * 0.25 * H; g.beginPath(); g.arc(x, y, 0.025 * W, Math.PI * (LS > 0 ? 1.1 : 1.45), Math.PI * (LS > 0 ? 1.55 : 1.9)); g.stroke(); }
  }
  if (cut === "curly") { g.strokeStyle = mul(col, 0.55); g.lineWidth = 0.016 * W; g.lineCap = "round";
    for (let i = 0; i < 9; i++) { const x = off - 0.36 * W + i * 0.09 * W, y = top + H * (0.1 + 0.11 * (i % 3)); g.beginPath(); g.arc(x, y, 0.035 * W, 0.2, Math.PI * 1.3); g.stroke(); }
    g.strokeStyle = "rgba(228,238,255,0.9)"; g.lineWidth = 0.008 * W;   // thin white crescents on the curl tops
    for (let i = 0; i < 9; i++) { const x = off - 0.36 * W + i * 0.09 * W, y = top + H * (0.1 + 0.11 * (i % 3)) - 0.012 * W; g.beginPath(); g.arc(x, y, 0.028 * W, Math.PI * (LS > 0 ? 1.1 : 1.45), Math.PI * (LS > 0 ? 1.55 : 1.9)); g.stroke(); } }
  g.restore();
  // the hairline: measured ~0.04 W on the reference brown head (ours was 0.027), heavier than the outline over the hair
  g.strokeStyle = INK; g.lineWidth = 0.034 * W * Math.min(INKK, 1.15); g.lineJoin = "round"; g.lineCap = "round";
  if (patchy) g.stroke(region); else { g.beginPath(); line.forEach((p2, i) => (i ? g.lineTo(...p2) : g.moveTo(...p2))); g.stroke(); }
  g.restore();
};
const SKULL_PTS: P[] = (() => {
  const o: P[] = [], rx = 0.49 * W, ry = 0.5 * W;
  for (let i = 0; i < 72; i++) {
    const th = (i / 72) * Math.PI * 2, s = Math.sin(th);
    const rd = 1 / Math.sqrt((Math.cos(th) / rx) ** 2 + (s / ry) ** 2), rf = rayPoly(FACE_PTS, SK_C, th);
    const k = clamp((s + 0.15) / 0.3, 0, 1);   // 0 = dome above, 1 = traced jaw below
    const r = rf > 0 ? (1 - k) * Math.max(rd, rf) + k * rf : rd;
    o.push([SK_C[0] + r * Math.cos(th), SK_C[1] + r * s]);
  }
  return o;
})();
/** the head silhouette of a template: the union of its traced hair cap and face (Kyle's tuft included), sampled
 *  round the skull centre; turned and back views use it as the head, so the hair keeps the traced shape the user picked */
const SIL_CACHE: Partial<Record<Tmpl, P[]>> = {};
const silOf = (tm: Tmpl): P[] => {
  if (SIL_CACHE[tm]) return SIL_CACHE[tm]!;
  const cap = toLocal(TMPL[tm].cap), head = toLocal(TMPL[tm].head), o: P[] = []; let last = 0.5 * W;
  for (let i = 0; i < 160; i++) {
    const th = (i / 160) * Math.PI * 2, r = Math.max(rayPoly(cap, SK_C, th), rayPoly(head, SK_C, th));
    if (r > 0) last = r; o.push([SK_C[0] + last * Math.cos(th), SK_C[1] + last * Math.sin(th)]);
  }
  return (SIL_CACHE[tm] = o);
};
const facePts = (turn: number): P[] => FACE_PTS.map(([x, y]): P => [x * (1 - 0.45 * Math.abs(turn)) + turn * 0.24 * W, y]);
const CAP_TOP = RY - 0.97 * W;
/** the top edge of the face (the hairline) as y(x), from the traced face; x in head-local units */
const FACE_TOP = (() => {
  const xs = FACE_PTS.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), n = 48, top: number[] = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, near = FACE_PTS.filter((p) => Math.abs(p[0] - x) < ((x1 - x0) / n) * 1.5); top.push(Math.min(...near.map((p) => p[1]))); }
  const sm = top.map((_, i) => (top[Math.max(0, i - 1)] + 2 * top[i] + top[Math.min(n, i + 1)]) / 4);
  return { x0, x1, n, y: sm };
})();
const faceTopY = (x: number) => { const { x0, x1, n, y } = FACE_TOP, u = clamp((x - x0) / (x1 - x0), 0, 1) * n, i = Math.min(n - 1, Math.floor(u)); return y[i] + (y[i + 1] - y[i]) * (u - i); };
const drawHead = (g: CanvasRenderingContext2D, lk: Look, po: Pose, turn: number) => {
  const back = !!po.back, sd = lk.seed ?? 1, col = lk.hair ?? "#7c4821", t = TMPL[tmplOf(lk)], at = Math.abs(turn);
  // the hair is a cap: everything in the skull above one hairline curve. Front: the traced face's top edge. Turned: that
  // edge squeezed and slid to the facing side (as the face is), then running back at nape height (reference side walks:
  // no seam on the lower head, all one white). Back: down to the nape.
  const napeY = RY - (back ? 0.16 : 0.5) * W, dx = turn * 0.06 * W, sq = 1 - 0.45 * at, off = turn * 0.24 * W;
  const line: P[] = [];
  for (let i = 0; i <= 80; i++) {
    const x = -0.6 * W + (1.2 * W * i) / 80;
    if (back) { line.push([x, napeY + 0.05 * W * (1 - (x / (0.5 * W)) ** 2)]); continue; }
    const xf = (x - off) / sq, xc = clamp(xf, FACE_TOP.x0, FACE_TOP.x1), d = Math.abs(xf - xc) / (0.12 * W);
    const yf = faceTopY(xc);
    const y = d > 0 ? yf + (napeY - yf) * clamp(d, 0, 1) : Math.min(yf, napeY + 0.02 * W);
    line.push([x, lk.hat ? Math.min(y, BRIM_Y + 0.05 * W) : y]);
  }
  const capArea = new Path2D(); capArea.moveTo(-W, -2 * W); capArea.lineTo(W, -2 * W); line.slice().reverse().forEach((p) => capArea.lineTo(...p)); capArea.closePath();
  const edge = new Path2D(); line.forEach((p, i) => (i ? edge.lineTo(...p) : edge.moveTo(...p)));
  // the head: the traced hair cap (only ABOVE the hairline: below it the cap would poke out beside the cheeks and the
  // chin as white lumps) joined to the traced face; both inks first, then both fills, so there is no line inside
  let skull: Path2D;
  if (lk.hairStyle === "bald") skull = baldHead(g, lk, 0, 1 - 0.06 * at, turn, back);
  else {
    // same winding for both, so the union path (nonzero) has no hole where they overlap
    const ccw = (p: P[]) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length]; a += x0 * y1 - x1 * y0; } return a < 0 ? p.slice().reverse() : p; };
    const cap = ccw(toLocal(t.cap)), head = ccw(toLocal(t.head)), skin = headFill(g, lk.skin);
    g.save(); g.clip(capArea); inkedVar(g, cap, skin, HEAD_LIT, HEAD_SHADE, "ink"); g.restore();
    inkedVar(g, head, skin, HEAD_LIT, HEAD_SHADE, "ink");
    g.save(); g.clip(capArea); const a = inkedVar(g, cap, skin, HEAD_LIT, HEAD_SHADE, "fill"); g.restore();
    const b = inkedVar(g, head, skin, HEAD_LIT, HEAD_SHADE, "fill");
    skull = new Path2D(); skull.addPath(a); skull.addPath(b);
  }
  if (lk.hairStyle === "bald") return;
  g.save(); g.clip(skull); g.clip(capArea);
  const gr = linG(g, -RX * 0.6, CAP_TOP, RX * 0.7, napeY);
  gr.addColorStop(0, mix(col, "#ffffff", 0.12)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.62));
  g.fillStyle = gr; g.fillRect(-W, -2 * W, 2 * W, 4 * W);
  // brush texture following the dome: darker strand strokes, broad lighter bands on the lit side
  const cx = dx, cy = SK_C[1] + 0.02 * W, R = 0.5 * W;
  g.lineCap = "round";
  for (let k = 0; k < 7; k++) {
    const r = 0.72 + 0.27 * (k / 6), a0 = Math.PI * (1.08 + 0.08 * rnd(sd, 20 + k)), a1 = Math.PI * (1.55 + 0.3 * rnd(sd, 30 + k));
    g.strokeStyle = mul(col, 0.55); g.globalAlpha = 0.45 + 0.3 * rnd(sd, 40 + k); g.lineWidth = 3 + 3 * rnd(sd, 50 + k);
    g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.95, 0, a0, a1); g.stroke();
  }
  g.strokeStyle = mix(col, "#fff2e0", 0.5);
  for (const [a0, a1, r, w, al] of [[1.12, 1.32, 0.88, 14, 0.45], [1.34, 1.5, 0.93, 10, 0.38], [1.18, 1.27, 0.76, 8, 0.3]]) {
    g.globalAlpha = al; g.lineWidth = w; g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.95, 0, Math.PI * (LS > 0 ? a0 : 3 - a1), Math.PI * (LS > 0 ? a1 : 3 - a0)); g.stroke();
  }
  g.globalAlpha = 1;
  hairCurls(g, col, -0.6 * W, CAP_TOP, 0.6 * W, napeY, sd);
  if (!back && at < 0.6 && hexLum(col) < 0.6) {   // the parting: from the crown toward the fringe (hidden in profile)
    const px = t.part * W * sq + off;
    g.strokeStyle = INK; g.lineWidth = 0.02 * W;
    g.beginPath(); g.moveTo(px - 6, CAP_TOP - 10); g.quadraticCurveTo(px + 2, CAP_TOP + 0.12 * W, px + 8, CAP_TOP + 0.26 * W); g.stroke();
  }
  g.restore();
  // the hairline: one ink line along the cap's lower edge
  g.save(); g.clip(skull); g.strokeStyle = INK; g.lineJoin = "round"; g.lineCap = "round"; g.lineWidth = 0.05 * W; g.stroke(edge); g.restore();
};/** front view (|turn| < 0.3): the hair cap traced off Kyle's frame (tuft and all), then the traced face on top, its ink
 *  being the fringe line. This is the look the user picked (2026-12-18); turned and back views use drawHead below. */
const drawHairFront = (g: CanvasRenderingContext2D, lk: Look, turn: number) => {
  const t = TMPL[tmplOf(lk)], dx = turn * 0.06 * W, sd = lk.seed ?? 1, top = RY - 1.06 * W;
  if (lk.hairStyle !== "bald") {
    const col = lk.hair ?? "#7c4821", capPts = toLocal(t.cap, dx);
    const gr = linG(g, -RX * 0.6, top, RX * 0.7, 0);
    gr.addColorStop(0, mix(col, "#ffffff", 0.12)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.62));
    const path = inkedVar(g, capPts, gr, HEAD_LIT, HEAD_SHADE);
    g.save(); g.clip(path);
    const cx = dx, cy = RY - 0.5 * W, R = 0.56 * W;
    g.lineCap = "round";
    for (let k = 0; k < 7; k++) {
      const r = 0.72 + 0.27 * (k / 6), a0 = Math.PI * (1.08 + 0.08 * rnd(sd, 20 + k)), a1 = Math.PI * (1.55 + 0.3 * rnd(sd, 30 + k));
      g.strokeStyle = mul(col, 0.55); g.globalAlpha = 0.45 + 0.3 * rnd(sd, 40 + k); g.lineWidth = 3 + 3 * rnd(sd, 50 + k);
      g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.92, 0, a0, a1); g.stroke();
    }
    g.strokeStyle = mix(col, "#fff2e0", 0.5);
    for (const [a0, a1, r, w, al] of [[1.12, 1.32, 0.9, 14, 0.45], [1.34, 1.5, 0.95, 10, 0.38], [1.18, 1.27, 0.78, 8, 0.3]]) {
      g.globalAlpha = al; g.lineWidth = w; g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.92, 0, Math.PI * (LS > 0 ? a0 : 3 - a1), Math.PI * (LS > 0 ? a1 : 3 - a0)); g.stroke();
    }
    g.globalAlpha = 1;
    hairCurls(g, col, -0.55 * W + dx, top, 0.55 * W + dx, RY - 0.5 * W, sd);
    if (hexLum(col) < 0.6) {
      const px = t.part * W + dx;
      g.strokeStyle = INK; g.lineWidth = 0.02 * W;
      g.beginPath(); g.moveTo(px - 6, top - 10); g.quadraticCurveTo(px + 2, top + 0.12 * W, px + 8, top + 0.24 * W); g.stroke();
    }
    g.restore();
  }
  // bald (the plain white study figure): the whole traced head - cap and face as one white shape, no hairline
  if (lk.hairStyle === "bald") { baldHead(g, lk, dx, 1, turn); return; }
  inkedVar(g, toLocal(t.head), headFill(g, lk.skin), HEAD_LIT, HEAD_SHADE);
};
const rnd = (s: number, k: number) => { const x = Math.sin(s * 91.7 + k * 47.3 + 3.1) * 43758.5453; return x - Math.floor(x); };
/** light (grey / white / blond) hair reads as a smooth helmet with strokes alone: give it a permed texture of small
 *  curl arcs, darker underneath and lighter on top, so it stays hair even when the head is small */
const hexLum = (c: string) => { const n = parseInt(c.replace("#", "").slice(0, 6), 16); return ((n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255; };
const hairCurls = (g: CanvasRenderingContext2D, col: string, x0: number, y0: number, x1: number, y1: number, sd: number) => {
  if (hexLum(col) < 0.6) return;
  g.lineCap = "round";
  for (let i = 0; i < 46; i++) {
    const x = x0 + (x1 - x0) * rnd(sd, 200 + i), y = y0 + (y1 - y0) * rnd(sd, 300 + i), r = 0.035 * W + 0.025 * W * rnd(sd, 400 + i), a = rnd(sd, 500 + i) * 6.28;
    g.strokeStyle = mul(col, 0.66); g.globalAlpha = 0.75; g.lineWidth = 0.014 * W; g.beginPath(); g.arc(x, y, r, a, a + 3.6); g.stroke();
    g.strokeStyle = "#ffffff"; g.globalAlpha = 0.35; g.lineWidth = 0.01 * W; g.beginPath(); g.arc(x - 2, y - 3, r * 0.7, a + 3.5, a + 5); g.stroke();
  }
  g.globalAlpha = 1;
};const drawBun = (g: CanvasRenderingContext2D, lk: Look, turn: number) => {
  if (lk.hairStyle !== "bun") return;
  const col = lk.hair ?? "#7c4821", bun: P[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; bun.push([-turn * 0.18 * W + 52 * Math.cos(a), RY - 1.02 * W - 20 + 46 * Math.sin(a)]); }
  const gr = radG(g, -turn * 0.18 * W - 15, RY - 1.02 * W - 36, 4, -turn * 0.18 * W, RY - 1.02 * W - 20, 60); gr.addColorStop(0, mix(col, "#ffffff", 0.15)); gr.addColorStop(1, mul(col, 0.7));
  inkedVar(g, bun, gr, HEAD_LIT, HEAD_SHADE);
};

// face marks: brows 3.1 %, eye marks 3.2 %, mouth 3.6 % of head width (ink_report.md); FL is the line weight
let FL = 0.03 * W;   // set per drawing (x INKK) in drawRick
/** a brush-like mark along a quadratic curve a -> c (control b): width wMax in the middle, tapering to a fraction
 *  end0 / end1 of it at the two ends (reference brows, lids and mouths are tapered strokes, not even bars) */
const taper = (g: CanvasRenderingContext2D, a: P, b: P, c: P, wMax: number, end0 = 0.3, end1 = 0.3) => {
  const n = 18, L: P[] = [], R: P[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
    const tx = 2 * u * (b[0] - a[0]) + 2 * t * (c[0] - b[0]), ty = 2 * u * (b[1] - a[1]) + 2 * t * (c[1] - b[1]), m = Math.hypot(tx, ty) || 1;
    const prof = Math.sin(Math.PI * t) ** 0.6, e = t < 0.5 ? end0 : end1, hw = (wMax / 2) * (e + (1 - e) * prof);
    L.push([x - (ty / m) * hw, y + (tx / m) * hw]); R.push([x + (ty / m) * hw, y - (tx / m) * hw]);
  }
  g.beginPath(); L.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); for (let i = R.length - 1; i >= 0; i--) g.lineTo(...R[i]); g.closePath();
  g.fillStyle = INK; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
};
const eyeBlink = (g: CanvasRenderingContext2D, x: number, y: number, s: number) => { g.beginPath(); g.moveTo(x - 26 * s, y); g.lineTo(x + 26 * s, y); g.lineWidth = FL; g.stroke(); };
/** brow: a thick slanted bar with blunt ends, inner end thicker (0.056 W -> 0.036 W), 0.19 W long, a slight arch;
 *  a > 0 drops the inner end (angry), a < 0 lifts it */
const brow = (g: CanvasRenderingContext2D, x: number, y: number, s: number, side: number, a: number) => {
  const L = (0.19 * W * s) / 2, dy = L * Math.tan(a * DEG);
  const ix = x - side * L, iy = y + dy, ox = x + side * L, oy = y - dy;
  taper(g, [ix, iy], [x - side * 0.1 * L, y - 9], [ox, oy + 1], 0.042 * W * Math.min(INKK, 1.15), 0.7, 0.18);   // blunt inside, pointed outside
};/** face style d: the expression sheet the user sent (study/work/facesheet_user.png), drawn on our heads. Measured on it
 *  (head widths W): wide eye whites 0.18 x 0.11 with a dark pupil (0.05) and a catchlight, a flat dark lid bar over the
 *  top third with a thin lash line just past it, no brows on calm faces; round eyes 0.15 with thin brow arcs when
 *  startled; a thin dash mouth ~0.23 below the eyes; open mouths dark with a pink tongue; ^ arcs when happy */
const featuresD = (g: CanvasRenderingContext2D, po: Pose, sx: number, dx: number, far: (s: number) => number, ey: number, my: number, look: number, shut: boolean) => {
  const face = po.face ?? "deadpan", lw = 0.013 * W * Math.min(INKK, 1.15), LID = "#3b3340", TONGUE = "#e9798a", MOUTH = "#3a1f2a";
  g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
  const lidded = (x: number, s: number, ang: number, pup: number) => {   // eye white, pupil, lid bar rotated by ang (+ = outer end down)
    g.save(); g.translate(x, ey); g.scale(s, 1);
    g.beginPath(); g.ellipse(0, 0, 0.09 * W, 0.056 * W, 0, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = lw; g.stroke();
    g.save(); g.clip(); g.fillStyle = INK; g.beginPath(); g.arc(pup, 0.008 * W, 0.026 * W, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(pup + 0.009 * W, -0.002 * W, 0.008 * W, 0, Math.PI * 2); g.fill(); g.restore();
    g.rotate(ang); g.fillStyle = LID; g.fillRect(-0.098 * W, -0.068 * W, 0.196 * W, 0.046 * W);
    g.beginPath(); g.moveTo(-0.112 * W, -0.022 * W); g.lineTo(0.112 * W, -0.022 * W); g.lineWidth = lw * 1.15; g.stroke();
    g.restore(); g.fillStyle = INK;
  };
  const round = (x: number, s: number, r: number) => {
    g.beginPath(); g.ellipse(x, ey, r * s, r, 0, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = lw; g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(x + look * 0.4, ey + 0.004 * W, 0.022 * W, 0, Math.PI * 2); g.fill();
  };
  const arcEye = (x: number, s: number, up: boolean) => {   // happy ^ (up) or a closed lid line sagging a little
    g.beginPath(); if (up) { g.moveTo(x - 0.08 * W * s, ey + 0.025 * W); g.quadraticCurveTo(x, ey - 0.045 * W, x + 0.08 * W * s, ey + 0.025 * W); }
    else { g.moveTo(x - 0.08 * W * s, ey - 0.005 * W); g.quadraticCurveTo(x, ey + 0.02 * W, x + 0.08 * W * s, ey - 0.005 * W); }
    g.lineWidth = lw * 1.6; g.stroke();
  };
  const browArc = (x: number, y: number, s: number, tilt: number) => {   // tilt: + = inner end up
    g.beginPath(); g.moveTo(x - 0.08 * W * s, y + tilt * 0.02 * W * Math.sign(x - sx || 1) * -1 + 0.006 * W); g.quadraticCurveTo(x, y - 0.012 * W, x + 0.08 * W * s, y + tilt * 0.02 * W * Math.sign(x - sx || 1) + 0.006 * W);
    g.lineWidth = lw * 1.5; g.stroke();
  };
  for (const side of [-1, 1]) {
    const x = sx + side * dx, s = far(side), pup = look * 0.5 + 0.022 * W;
    if (shut || face === "closed") { arcEye(x, s, false); continue; }
    switch (face) {
      case "happy": case "grin": arcEye(x, s, true); break;
      case "smug": if (side > 0) { arcEye(x, s, false); browArc(x, ey - 0.2 * W, s, 0); } else lidded(x, s, 0, pup); break;
      case "angry": case "gritted": lidded(x, s, -side * 0.2, pup * 0.4); break;   // inner ends down
      case "frown": lidded(x, s, side * 0.16, pup * 0.4); break;                    // inner ends up: sad
      case "shock": round(x, s, 0.078 * W); browArc(x, ey - 0.16 * W, s, 0); break;
      case "worried": round(x, s, 0.074 * W); browArc(x, ey - 0.15 * W, s, 1); break;
      case "dots": round(x, s, 0.066 * W); break;
      default: lidded(x, s, 0, pup);   // deadpan, talk
    }
  }
  // mouth
  const mx = sx * 1.05, open = (rx: number, ry: number) => {
    const q = new Path2D(); q.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = MOUTH; g.fill(q);
    g.save(); g.clip(q); g.fillStyle = TONGUE; g.beginPath(); g.ellipse(mx, my + ry * 0.7, rx * 0.7, ry * 0.55, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.lineWidth = lw; g.strokeStyle = INK; g.stroke(q); g.fillStyle = INK;
  };
  const curve = (w: number, bend: number, tilt = 0) => { g.beginPath(); g.moveTo(mx - w, my - tilt); g.quadraticCurveTo(mx, my + bend, mx + w, my + tilt); g.lineWidth = lw * 1.5; g.stroke(); };
  if (po.mouth !== undefined && po.mouth > 0.05) open(0.045 * W + 0.02 * W * po.mouth, 0.015 * W + 0.04 * W * po.mouth);
  else switch (face) {
    case "talk": open(0.055 * W, 0.04 * W); break;
    case "grin": case "shock": case "worried": open(face === "grin" ? 0.06 * W : 0.05 * W, face === "grin" ? 0.045 * W : 0.038 * W); break;
    case "gritted": open(0.07 * W, 0.052 * W); break;   // shout
    case "happy": case "closed": curve(0.065 * W, 0.04 * W); break;
    case "smug": curve(0.065 * W, 0.035 * W, 0.025 * W); break;
    case "angry": case "frown": curve(0.05 * W, -0.03 * W); break;
    default: g.beginPath(); g.moveTo(mx - 0.06 * W, my); g.lineTo(mx + 0.06 * W, my); g.lineWidth = lw * 1.3; g.stroke();   // deadpan, dots: a dash
  }
  // extras
  const hx = SK_C[0], hy = SK_C[1];
  if (po.mark === "blush") for (const side of [-1, 1]) {
    const x = sx + side * dx * 1.1, y = ey - 0.035 * W; g.fillStyle = "rgba(240,130,150,0.75)"; g.beginPath(); g.ellipse(x, y, 0.1 * W, 0.042 * W, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#d0384c"; g.lineWidth = lw; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 0.03 * W - 0.008 * W, y + 0.02 * W); g.lineTo(x + k * 0.03 * W + 0.008 * W, y - 0.02 * W); g.stroke(); }
    g.strokeStyle = INK; g.fillStyle = INK;
  }
  if (po.mark === "question") { g.save(); g.font = `bold ${(0.24 * W).toFixed(0)}px Georgia, serif`; g.fillStyle = "#e9e6ee"; g.strokeStyle = INK; g.lineWidth = lw; g.textAlign = "center"; g.fillText("?", hx + 0.46 * W, hy - 0.4 * W); g.strokeText("?", hx + 0.46 * W, hy - 0.4 * W); g.restore(); }
  if (po.mark === "vein") { const x = hx + 0.3 * W, y = hy - 0.3 * W, r = 0.07 * W; g.strokeStyle = "#d33a35"; g.lineWidth = 0.022 * W; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); g.strokeStyle = INK; }
  if (po.mark === "sparkle") for (const [x, y, r] of [[hx - 0.46 * W, hy - 0.2 * W, 0.05 * W], [hx + 0.46 * W, hy - 0.4 * W, 0.045 * W]]) {
    g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? r * 0.3 : r; g.lineTo(x + rr * Math.cos(a - Math.PI / 2), y + rr * Math.sin(a - Math.PI / 2)); } g.closePath();
    g.fillStyle = "#f3e7b8"; g.fill(); g.lineWidth = lw * 0.8; g.strokeStyle = "#8a8070"; g.stroke(); g.strokeStyle = INK; g.fillStyle = INK;
  }
};
const drawFace = (g: CanvasRenderingContext2D, lk: Look, po: Pose) => {
  const turn = po.turn ?? 0, face = po.face ?? "deadpan", shut = (po.blink ?? 0) > 0.5;
  const sx = turn * 0.2 * W, dx = 0.135 * W * (1 - 0.22 * Math.abs(turn));
  // under a hat the features sit lower, leaving a clear gap below the brim (reference caps and helmets: ~0.1 W)
  const hd = lk.hat ? 0.06 * W : 0;
  const BY = Math.max(-RY + 0.335 * HH, hairlineY(lk) + (Math.abs(po.turn ?? 0) < 0.3 ? 0.085 : 0.12) * W, lk.hat ? BRIM_Y + 0.13 * W : -Infinity);   // just under the fringe line / the hat brim
  // with glasses the lens top must clear the brows by a visible gap (else hairline, brows and frames merge into one dark
  // band when the head is small): the eyes drop until it does, the mouth follows by half
  const ey0 = -RY + 0.5 * HH + hd, gl = lk.glasses && lk.glasses !== "shades" ? Math.max(0, BY + 0.17 * W - ey0) : 0;
  const EY = ey0 + gl, MY = -RY + 0.72 * HH + hd * 0.6 + gl * 0.5;
  const big = lk.eyes === "b" || lk.eyes === "c" ? 1.25 : 1, white = lk.eyes === "c";
  const BYf = (big > 1 ? Math.max(-RY + 0.2 * HH, BY - 0.03 * W) : BY) - 0.8 * (lk.hairUp ?? 0) * W;   // brows up with a raised hairline (reference: skin between brow and hair)
  const far = (side: number) => (side * turn < 0 ? 1 - 0.15 * Math.abs(turn) : 1);   // the eye on the far side wraps smaller
  const lk2 = (po.look ?? 0) * 6 + turn * 4;
  g.fillStyle = INK; g.strokeStyle = INK; g.lineCap = "round"; g.lineJoin = "round";
  if (lk.eyes === "d") featuresD(g, po, sx, dx, far, EY + 0.04 * W, MY + 0.04 * W, lk2, shut);
  else {
  for (const side of [-1, 1]) {
    const x = sx + side * dx, s = far(side);
    if (shut || face === "closed") { eyeBlink(g, x, EY, s * (face === "closed" ? 1 : 0.9)); continue; }
    switch (face) {
      case "deadpan": case "talk": case "smug": {   // half-lid: lid line + half disc below it (c: a white eyeball with the dark iris inside)
        const sm = face === "smug", rx = (sm ? 0.07 : 0.05) * W * s * big, ry = (sm ? 0.046 : 0.045) * W * big;
        if (white) {
          g.beginPath(); g.ellipse(x, EY - 2, rx * 1.35, ry * 1.25, 0, 0, Math.PI); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = FL * 0.55; g.stroke(); g.fillStyle = INK;
          g.beginPath(); g.ellipse(x + lk2, EY - 2, rx * 0.8, ry * 0.95, 0, 0, Math.PI); g.fill();
        } else if (big > 1) {   // reference half-lidded eye: a tall dark oval with its top third cut off by the lid line
          g.save(); g.beginPath(); g.rect(x - 0.2 * W, EY - 4 + (sm ? 0.012 * W : 0), 0.4 * W, 0.3 * W); g.clip();
          g.beginPath(); g.ellipse(x + lk2, EY + 0.014 * W, 0.05 * W * s, 0.07 * W, 0, 0, Math.PI * 2); g.fill(); g.restore();
        } else { g.beginPath(); g.ellipse(x + lk2, EY - 2, rx, ry, 0, 0, Math.PI); g.fill(); }
        const tw = 0.1 * W * s * (white ? 1.12 : 1) * (big > 1 ? 1.08 : 1), tilt = sm ? side * 2 : 0;
        taper(g, [x - tw, EY - 1 + tilt], [x, EY - 6], [x + tw, EY - 2 - tilt], FL * 1.25, 0.35, 0.35); break;
      }
      case "shock": {
        g.beginPath(); g.arc(x, EY - 4, 0.115 * W * s, 0, Math.PI * 2); g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = 0.03 * W; g.stroke(); g.fillStyle = INK;
        g.beginPath(); g.arc(x + lk2 * 0.6 - side * 5, EY + 4, 0.025 * W * s, 0, Math.PI * 2); g.fill(); break;
      }
      case "happy": case "grin": {
        taper(g, [x - 25 * s, EY + 7], [x, EY - 22], [x + 25 * s, EY + 7], FL * 1.2, 0.3, 0.3);
        g.beginPath(); g.moveTo(x + side * 25 * s, EY + 5); g.lineTo(x + side * 34 * s, EY - 1); g.lineWidth = FL * 0.55; g.stroke(); break;   // the lash flick
      }
      default: {
        g.beginPath(); g.ellipse(x + lk2, EY, 0.047 * W * s * big, 0.064 * W * big, 0, 0, Math.PI * 2); g.fill();
        if (white) { g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x + lk2 - 0.016 * W * s, EY - 0.024 * W, 0.013 * W, 0, Math.PI * 2); g.fill(); g.fillStyle = INK; }
      }
    }
  }
  // a soft blush under the eyes when happy (seen on smiling reference faces)
  if (face === "happy" || face === "grin") for (const side of [-1, 1]) {
    const x = sx + side * dx * 1.15, y = EY + 0.1 * W, gr = radG(g, x, y, 0, x, y, 0.07 * W);
    gr.addColorStop(0, "rgba(240,120,140,0.32)"); gr.addColorStop(1, "rgba(240,120,140,0)"); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 0.08 * W, 0.05 * W, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = INK;
  // brows
  const bAng: Partial<Record<Face, [number, number]>> = { shock: [-14, -14], worried: [-18, -18], angry: [22, 22], gritted: [20, 20], frown: [12, 12], smug: [0, -10], talk: [6, -4], deadpan: [0, 0] };
  const bRaise: Partial<Record<Face, [number, number]>> = { shock: [-10, -10], worried: [-6, -6], smug: [6, -10], dots: [-4, -4], happy: [-6, -6], grin: [-8, -8] };
  for (const side of [-1, 1]) {
    const i = side < 0 ? 0 : 1, s = far(side), a = (bAng[face] ?? [0, 0])[i], r = (bRaise[face] ?? [0, 0])[i];
    brow(g, sx + side * dx * 1.02, BYf + r, s, side, a);
  }
  // mouth
  const mx = sx * 1.05, mw = (k: number) => k * W;
  g.lineWidth = FL;
  if (po.mouth !== undefined) { drawTalkMouth(g, mx, MY, po.mouth); g.fillStyle = INK; g.strokeStyle = INK; }
  else switch (face) {
    case "deadpan": case "dots": case "closed": taper(g, [mx - mw(0.062), MY + 1], [mx, MY - 3], [mx + mw(0.062), MY - 1], FL * 1.35, 0.2, 0.2); break;   // a small leaf
    case "smug": taper(g, [mx - mw(0.04), MY + 2], [mx + mw(0.04), MY + 12], [mx + mw(0.1), MY - 6], FL * 1.2, 0.3, 0.15); break;
    case "happy": taper(g, [mx - mw(0.09), MY - 6], [mx, MY + 20], [mx + mw(0.09), MY - 6], FL * 1.25, 0.2, 0.2); break;
    case "shock": case "worried": {
      const w2 = face === "shock" ? mw(0.145) : mw(0.08); g.beginPath();
      for (let i = 0; i <= 24; i++) { const u = i / 24, x = mx - w2 + 2 * w2 * u, y = MY + 6 * Math.sin(u * Math.PI * 4); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.lineWidth = FL * 0.9; g.stroke(); break;
    }
    case "frown": taper(g, [mx - mw(0.075), MY + 8], [mx, MY - 16], [mx + mw(0.075), MY + 8], FL * 1.2, 0.25, 0.25); break;
    case "angry": taper(g, [mx - mw(0.07), MY + 6], [mx, MY - 6], [mx + mw(0.07), MY + 6], FL * 1.2, 0.25, 0.25); break;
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
  }   // end of face styles a-c
  if (po.sweat || face === "shock" || face === "worried") {   // blue sweat drop on the shade side of the brow
    const x = sx + 0.36 * W, y = BY - 4; g.beginPath(); g.moveTo(x, y - 26); g.quadraticCurveTo(x + 16, y, x, y + 10); g.quadraticCurveTo(x - 16, y, x, y - 26);
    g.fillStyle = "#8fc8f0"; g.fill(); g.lineWidth = 6; g.stroke(); g.fillStyle = INK;
  }
  if (lk.mustache) {   // a brush moustache between the eyes and the mouth: two lobes, own ink
    const my = MY - 0.08 * W, mx2 = sx * 1.05, p: P[] = [];
    for (let i = 0; i <= 20; i++) { const u = -1 + (2 * i) / 20; p.push([mx2 + u * 0.2 * W, my - 0.045 * W * (1 - u * u) - 0.014 * W * Math.cos(u * Math.PI * 2)]); }
    for (let i = 20; i >= 0; i--) { const u = -1 + (2 * i) / 20; p.push([mx2 + u * 0.2 * W, my + 0.06 * W * (1 - Math.abs(u) ** 1.5) + 0.012 * W * Math.abs(Math.sin(u * Math.PI * 2))]); }
    inkedVar(g, p, lk.mustache, 0.012 * W, 0.018 * W);
    g.fillStyle = INK; g.strokeStyle = INK;
  }
  if (lk.glasses === "shades") {   // sunglasses: dark rounded lenses with a glint, a bridge
    for (const side of [-1, 1]) { const x = sx + side * dx, s = far(side); g.beginPath(); g.roundRect(x - 0.1 * W * s, EY - 0.07 * W, 0.2 * W * s, 0.12 * W, 0.04 * W); g.fillStyle = "#1c1a22"; g.fill(); g.lineWidth = 0.03 * W; g.strokeStyle = INK; g.stroke(); g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.ellipse(x - 0.045 * W * s, EY - 0.035 * W, 0.025 * W, 0.012 * W, -0.4, 0, 7); g.fill(); }
    g.beginPath(); g.moveTo(sx - dx + 0.1 * W, EY - 0.03 * W); g.lineTo(sx + dx - 0.1 * W, EY - 0.03 * W); g.lineWidth = 0.03 * W; g.stroke(); g.fillStyle = INK;
  } else if (lk.glasses) {
    g.lineWidth = 0.024 * W * Math.min(INKK, 1.15);   // thin frames: lighter than the brows
    for (const side of [-1, 1]) {
      const x = sx + side * dx, s = far(side); g.beginPath();
      if (lk.glasses === "round") g.ellipse(x, EY - 2, 0.09 * W * s, 0.085 * W, 0, 0, Math.PI * 2);
      else { const o = side; g.moveTo(x - o * 0.085 * W * s, EY - 0.05 * W); g.lineTo(x + o * 0.13 * W * s, EY - 0.1 * W); g.lineTo(x + o * 0.1 * W * s, EY + 0.03 * W); g.quadraticCurveTo(x, EY + 0.08 * W, x - o * 0.08 * W * s, EY + 0.04 * W); g.closePath(); }
      g.fillStyle = "rgba(255,255,255,0.15)"; g.fill(); g.stroke();
    }
    g.beginPath(); g.moveTo(sx - dx + 0.09 * W, EY - 12); g.lineTo(sx + dx - 0.09 * W, EY - 12); g.lineWidth = 4; g.stroke(); g.fillStyle = INK;
  }
};

// ---------------- the whole figure ----------------
/** run fn with the body measures of this look (poses are worked out from the shoulder, chin and arm length) */
export const forLook = <T>(lk: Look, fn: () => T): T => { setBuild(lk.build); CLEAN = !!lk.clean; try { return fn(); } finally { setBuild(); CLEAN = false; } };
export const restHand = (side: number, turn = 0): P => CLEAN ? [side * (Math.abs(turn) > 0.25 && side === Math.sign(turn) ? (Math.abs(turn) > 0.6 ? 0.2 : 0.47) : 0.5) * W * Math.max(1, 0.2 + 0.8 * BW) * (1 - 0.25 * Math.abs(turn)) + turn * 14, CHIN + 0.96 * T_LEN] : [side * (Math.abs(turn) > 0.25 && side === Math.sign(turn) ? 0.24 : 0.45) * W * Math.max(1, 0.2 + 0.8 * BW) * (1 - 0.25 * Math.abs(turn)) + turn * 14, CHIN + 0.76 * W * Math.min(BL, 1.15)];   // references: arms rarely hang dead straight; a slight bend, the hand just clear of the torso side   // references: the hand just clear of the torso side, at the torso bottom   // the arm hangs almost straight, the hand beside the torso's bottom (cop, blue-shirt man)
/** shoulder: on the torso edge just under the chin, so the arm leaves the side of the bean (never crosses it) */
export const shoulder = (side: number, turn = 0): P => {
  if (CLEAN) { const [lo, hi] = torsoSpan(CHIN + 0.09 * W), m = (lo + hi) / 2; return [m + side * 0.66 * ((hi - lo) / 2) * (1 - 0.55 * Math.abs(turn)) + turn * 0.03 * W, CHIN + 0.085 * W]; }   // a round root inside the body, just under the chin line
  const [lo, hi] = torsoSpan(SH_Y); return [(side < 0 ? lo : hi) * 0.92 * (1 - 0.75 * Math.abs(turn)) + turn * 0.04 * W, SH_Y]; };   // in profile both shoulders sit near the middle
/** named hand targets (units from the sole centre); side -1 = screen-left hand */
export const GEST = {
  hip: (s: number): P => [s * 0.28 * W, CHIN + 0.62 * W],
  point: (s: number): P => [s * 1.0 * W, CHIN + 13],
  raise: (s: number): P => [s * 0.62 * W, CHIN - 37],
  chin: (s: number): P => [s * 0.1 * W, CHIN + 8],
  shrug: (s: number): P => [s * 0.6 * W, CHIN + 53],
  present: (s: number): P => [s * 0.85 * W, CHIN + 103],
  holdUp: (s: number): P => [s * 0.62 * W, CHIN - 267],
  behindHead: (s: number): P => [s * 0.42 * W, CHIN - 217],
  hold: (s: number): P => [s * 0.62 * W, CHIN + 0.88 * W],   // carrying a prop at the side, below the head
  belly: (s: number): P => [s * 0.16 * W, CHIN + 0.3 * W],   // a hand resting in front of the body, as if holding a cup (c17)
};
export const H_HEIGHT = HH;

/** standing poses that read as relaxed, not stiff (studied on the references: figures rarely stand square to the lens
 *  or symmetric; the weight sits on one leg, the hips move over it, the body and head tip the other way, the free foot
 *  rests on its toe with the knee in, and one hand is busy while the other hangs a little bent).
 *  side = the leg that carries the weight; turn = how far the figure faces screen-right (0.35 = a light 3/4). */
export type StanceKind = "relaxed" | "hip" | "hips" | "shrug" | "point" | "think" | "present" | "square";
export const stance = (kind: StanceKind, side: 1 | -1 = 1, turn = 0.35): Pose => {
  if (kind === "square") return { turn };
  const free = -side, sh = side * 0.13 * W, d = Math.sign(turn) || 1;
  // the standing foot sits under the shifted hip; the free foot stays on its own side (legs never cross), a little in
  // world x: the standing foot under the shifted hip (straight leg), the free foot out to its side on the toe
  const foot = (s: number, lift: number): P => s === side ? [s * 0.17 * W + turn * 12 - sh, lift] : [s * 0.21 * W + turn * 12 - sh, lift];
  const legs = side < 0 ? { footL: foot(-1, 0), footR: foot(1, 22) } : { footL: foot(-1, 22), footR: foot(1, 0) };
  const hang = (s: number): P => { const r = restHand(s, turn); return [r[0] * 0.92, r[1] - 0.07 * W]; };   // a hanging arm a little bent
  const hands = (l: P | null, r: P | null) => ({ handL: l ?? hang(-1), handR: r ?? hang(1) });
  const set = (s: number, h: P) => (s < 0 ? hands(h, null) : hands(null, h));
  // the busy arm is the near one (opposite the way the figure faces): elbow low beside the body, forearm folded in (c17)
  const n = -d;
  const fold = (e: P, h: P): Pose => ({ ...set(n, [h[0] * W, CHIN + h[1] * W]), [n < 0 ? "elbowL" : "elbowR"]: [e[0] * W, CHIN + e[1] * W] });
  const base: Pose = { turn, shiftX: sh, lean: -side * 4.5, headTilt: -side * 3, ...legs };   // the head tips the same way as the body (references: head and body go one way)
  switch (kind) {
    case "relaxed": return { ...base, ...fold([n * 0.25, 0.43], [n * -0.02, 0.35]) };   // one hand busy in front, the other hanging bent
    case "hip": return { ...base, ...set(n, GEST.hip(n)) };
    case "hips": return { ...base, lean: 0, headTilt: side * 3, ...hands(GEST.hip(-1), GEST.hip(1)) };
    case "shrug": return { ...base, lean: 0, headTilt: -side * 7, ...hands(GEST.shrug(-1), GEST.shrug(1)) };
    case "point": return { ...base, ...set(d, GEST.point(d)) };
    case "present": return { ...base, ...set(d, GEST.present(d)) };
    case "think": return { ...base, headTilt: -side * 5, ...fold([n * 0.24, 0.42], [d * 0.15, -0.01]) };   // hand under the chin, elbow down
  }
};

/** draw one figure with the sole centre at (0,0) */
/** inkK: line weight multiplier (1 = the weights measured on ~450 px heads); RickCard.autoInk sets it from screen size */
export const drawRick = (g: CanvasRenderingContext2D, lk: Look, po: Pose, inkK = 1) => {
  setBuild(lk.build); try { drawRickB(g, lk, po, inkK); } finally { setBuild(); }
};
const drawRickB = (g: CanvasRenderingContext2D, lk: Look, po: Pose, inkK = 1) => {
  setLight(po.light ?? lk.light); CLEAN = !!lk.clean;
  INKK = inkK; FL = 0.03 * W * Math.min(inkK, 1.15);   // face marks grow less than the contour, or brows and lids merge on small heads
  ANGER = po.tint?.kind === "anger" ? clamp(po.tint.k, 0, 1) : 0;
  if (po.tint) lk = { ...lk, skin: tintSkin(lk.skin ?? "#fcf6f1", po.tint) };
  if (po.shiftX) { g.save(); g.translate(po.shiftX, 0); drawRick(g, lk, { ...po, shiftX: 0 }, inkK); g.restore(); return; }
  if (po.jitter) { g.save(); g.translate(po.jitter[0], po.jitter[1]); drawRick(g, lk, { ...po, jitter: undefined }, inkK); g.restore(); return; }
  const hatFly = !!(po.hatOff && lk.hat), lkHat = lk;
  if (hatFly) lk = { ...lk, hat: undefined };   // the head underneath shows its own hair
  const turn = clamp(po.turn ?? 0, -1, 1), lean = (po.lean ?? 0) * DEG;
  // seated: the hips land on the seat (the bob drops the whole body), the feet rest on the floor in front of the seat,
  // the knees fold forward (side) or splay out (front); hands rest on the thighs unless posed
  const sitting = po.sit != null, sitDrop = sitting ? Math.max(0, -po.sit! - HIP_Y) : 0, bob = (po.bob ?? 0) + sitDrop;
  // on the floor (a seat lower than a shin): the knees come up, the near foot is drawn in, the far leg reaches further out
  const floorSit = sitting && po.sit! < 0.28 * LEG;
  if (sitting) {
    const side = Math.abs(turn) > 0.5, d = Math.sign(turn) || 1, reach = Math.max(0, Math.min(LEG * 0.92, Math.hypot(LEG / 2, LEG / 2)) - po.sit! * 0.55);
    const ft = (s: number): P => floorSit ? [d * LEG * (s === -d ? 0.6 : 0.8) * (0.45 + 0.55 * Math.min(1, Math.abs(turn) * 1.8)), 0] : side ? [d * (0.2 * W + reach * 0.75) + s * 0.05 * W, 0] : [s * (0.17 * W + 0.1 * W * Math.abs(turn)) + turn * 0.25 * W, 0];
    const kneeHand = (s: number): P => floorSit ? [d * LEG * (s === -d ? 0.3 : 0.4), -0.44 * LEG] : side ? [d * (0.28 * W + reach * 0.35) + s * 0.03 * W, -po.sit! - 0.12 * W] : [s * 0.42 * W + turn * 0.15 * W, -po.sit! - 0.08 * W];
    po = { ...po, footL: po.footL ?? ft(-1), footR: po.footR ?? ft(1), handL: po.handL === undefined ? kneeHand(-1) : po.handL, handR: po.handR === undefined ? kneeHand(1) : po.handR };
  }
  if (lk.cape && !po.back) drawCape(g, lk.cape, turn, bob, false);
  // legs first (behind the torso), hips ride the bob; the far leg is drawn first
  const hip = (s: number): P => [s * HIP_X * (1 - 0.8 * turn * turn), HIP_Y + bob];
  const footDef = (s: number): P => [s * (0.19 - 0.12 * clamp((Math.abs(turn) - 0.35) / 0.4, 0, 1)) * Math.max(1, BW) * W + turn * 10, 0];   // references: straight legs, hips a quarter of a head apart, ankles about 0.37; in profile they close up
  const legs: [number, P][] = [[-1, po.footL ?? [footDef(-1)[0], 0]], [1, po.footR ?? [footDef(1)[0], 0]]];
  const farLeg = lk.farLegInk && Math.abs(turn) > 0.25 ? po.farLeg ?? Math.sign(turn) : 0;   // a paler far leg sits behind the near one
  const order = farLeg ? [...legs].sort((q) => (q[0] === farLeg ? -1 : 1)) : turn > 0 ? legs : [...legs].reverse();
  for (const [s, f] of order) {
    const legCol = s === farLeg ? lk.farLegInk! : INK;
    // the leg ends at the ankle (half a stroke above the sole) and bends straight into the foot: one ink line, same
    // thickness, round toe (reference feet are an L, not a separate bar); a lifted foot points its toe down
    const H = hip(s), F: P = [f[0], -f[1] - LW / 2 - Math.sin(8 * DEG) * FOOT], dirT = Math.abs(turn) > 0.4 ? Math.sign(turn) : po.kneeIn === s ? -s : s;
    // seated and seen from the front, the thighs point at the lens and are foreshortened away: the leg drops from the
    // hip to the foot with only a slight outward knee
    const dHF = Math.hypot(F[0] - H[0], F[1] - H[1]), fore = sitting && !floorSit && Math.abs(turn) <= 0.5;
    // reference legs are straight lines when standing: a near-stretched leg is drawn straight, a bent one keeps its knee
    const LL = fore ? dHF * 0.56 : !po.kneeIK && dHF > Math.min(0.86 * LEG, LEG - 46) ? dHF / 2 + (lk.limbInk?.angular ? -0.48 : 0.5) : LEG / 2;
    const E: P = floorSit ? joint(H, F, LEG / 2, LEG / 2 + 1, (j) => -j[1]) : !fore && !po.kneeIK && dHF > Math.min(0.86 * LEG, LEG - 46) ? [(H[0] + F[0]) / 2 + dirT * 0.006 * W, (H[1] + F[1]) / 2] : joint(H, F, LL, LL + 1, (j) => j[0] * dirT);   // knee forward (side) / outward (front)
    if(po.kneeShift) E[0]+=po.kneeShift[s<0?0:1];
    const tq = Math.abs(turn) > 0.15 && Math.abs(turn) <= 0.4, near = s === Math.sign(turn);
    const fd = Math.abs(turn) > 0.4 ? Math.sign(turn) : tq ? (near ? Math.sign(turn) : Math.sign(turn) * 0.35) : s * 0.85, FT = CLEAN ? FOOT * 1.16 : FOOT, fl = tq && !near ? FT * 0.6 : FT, tilt = ((CLEAN ? 4 : 8) + clamp(f[1] / 60, 0, 1) * 47) * DEG;   // toe a little down
    const toe: P = [F[0] + fd * fl * Math.cos(tilt), F[1] + fl * Math.sin(tilt)];
    const legInk = LW * INKK * (lk.limbInk?.leg ?? 1);
    if (lk.suit) suitLimb(g, [H, E, F], 0.13 * W, lk.suit.color, lk.suit.kind); else limb(g, [H, E, F], legInk, lk.limbInk?.angular, legCol);
    g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = legCol; g.lineWidth = legInk; g.beginPath(); g.moveTo(...F); g.lineTo(...toe); g.stroke();
    if (CLEAN && lk.rim && !lk.suit) { const q = legInk * 0.24; g.save(); g.translate(LS * q, 0); limb(g, [H, E, [F[0], F[1] + q * 0.4]], legInk * 0.17, lk.limbInk?.angular, lk.rim); g.restore(); }
    const shoe = lk.shoes ?? (lk.suit ? { kind: "boots" as const, color: lk.suit.color } : undefined);
    if (shoe) drawShoe(g, shoe, H, F, toe);
    if (lk.suit?.kind === "plate") metalDisc(g, E, 0.085 * W, lk.suit.color);   // the knee cop
  }
  // body group: lean about the hips
  g.save(); g.translate(0, bob); g.translate(0, HIP_Y); g.rotate(lean); g.translate(0, -HIP_Y);
  const arm = (s: number, t?: P | null) => {
    const S = shoulder(s, turn); let Hd: P = t ?? restHand(s, turn);
    Hd = [Hd[0], Hd[1] - bob]; Hd = reachTo(S, Hd, CLEAN ? ARM * 1.12 : ARM);
    const dSH = Math.hypot(Hd[0] - S[0], Hd[1] - S[1]), LA = dSH > 0.8 * ARM ? dSH / 2 + (CLEAN ? 5 : 0.5) : ARM / 2;   // a hanging arm is a straight line
    // As the cup rises past the shoulder, keep the same downward bend.
    const cup = lk.limbInk?.angular && po.prop?.hand === s && po.prop.kind === 'takeaway';
    const eb = s < 0 ? po.elbowL : po.elbowR;
    const E: P = eb ? [eb[0], eb[1] - bob] : joint(S, Hd, LA, LA, (j) => cup ? j[1] : po.elbowsOut ? j[0]*s + j[1]*.85 : Math.abs(turn) > 0.5 ? -j[0] * Math.sign(turn) : j[0] * s + 0.6 * j[1]);
    if (lk.suit) { suitLimb(g, [S, E, Hd], 0.12 * W, lk.suit.color, lk.suit.kind); if (lk.suit.kind === "plate") { metalDisc(g, E, 0.075 * W, lk.suit.color); metalDisc(g, [S[0], S[1] + 0.03 * W], 0.1 * W, lk.suit.color); } }   // elbow and shoulder cops
    else limb(g, [S, E, Hd], AW * INKK * (lk.limbInk?.arm ?? 1), lk.limbInk?.angular);
    const ps = Hd[0] * s < -0.1 * W ? -s : s;   // a hand that crossed to the other side holds the prop the way that side's hand would
    const one = po.prop && po.prop.hand === s && !po.back ? po.prop : undefined, grip = one ? PROP_GRIP[one.kind] : undefined;
    if (one && grip === "fist") drawProp(g, one, Hd, ps);   // the handle goes under the hand ball: it passes through the fist
    if (lk.suit) metalDisc(g, Hd, HAND * 1.35, lk.suit.kind === "plate" ? lk.suit.color : mul(lk.suit.color, 0.92));   // gauntlet / glove
    else {
    g.beginPath(); g.arc(Hd[0], Hd[1], CLEAN ? HAND * 1.3 : HAND, 0, Math.PI * 2); g.fillStyle = INK; g.fill();
    if (!CLEAN) {
    g.beginPath(); g.ellipse(Hd[0] - LS * 0.28 * HAND, Hd[1] - 0.3 * HAND, 0.24 * HAND, 0.17 * HAND, -LS * 0.6, 0, Math.PI * 2); g.fillStyle = "rgba(236,226,232,0.75)"; g.fill();   // the light spot on the reference hand balls
    } }
    if (one && grip !== "fist") drawProp(g, one, Hd, ps);   // flat things are drawn over the hand (it holds them from behind)
    hdAt[s] = Hd;
    
  };
  const hdAt: Record<number, P> = {};
  const farSide = Math.abs(turn) <= 0.25 ? 0 : po.frontArm ? -po.frontArm : Math.sign(turn);   // references (c03 c08 c12 c15 c17 c23): facing right, the arm on the LEFT of the picture crosses in front of the body
  const hands: Record<number, P | null | undefined> = { [-1]: po.handL, [1]: po.handR };
  // an arm comes out from behind the bean (its root is hidden by the torso outline) unless the hand is in front of
  // the body (chin, hip, holding something): then it is drawn over the torso
  // arms are drawn in front of the torso from a round root under the chin, and the head goes over the roots (reference
  // joins); only a hand raised over the face is drawn after the head; the far arm of a turned figure goes behind
  // a hand raised to head height is drawn after the head (else the head hides it), whatever its x
  // (between the chin and the middle of the head: beside the cheek, at the chin); held higher (above the head, behind
  // it) the arm passes behind the head instead of across the face
  // the far arm is behind the body, unless it holds a prop or its hand rests on the front of the torso
  const behind = (s: number) => { const h = hands[s]; return s === farSide && !po.armsFront && !(h && (po.prop?.hand === s || (!po.frontArm && Math.abs(turn) <= 0.5 && Math.abs(h[0]) < 0.34 * W * Math.max(1, BW) && h[1] > CHIN + 0.1 * W))); };
  const overFace = (s: number) => { const h = hands[s]; return !!h && (po.armsFront || !(po.elbowsOut && Math.abs(h[0])>180) && !behind(s) && h[1] < CHIN + 0.1 * W && h[1] > HEAD_CY); };
  if (farSide && behind(farSide)) arm(farSide, hands[farSide]);
  drawTorso(g, lk, turn, !!po.back);
  for (const s of [-1, 1]) if (!behind(s) && !overFace(s)) arm(s, hands[s]);
  if (lk.sword && !po.back) {   // a sword at the hip: scabbard slanting forward across the leg, gold guard and pommel
    const sx = (turn >= 0 ? -1 : 1) * 0.34 * W, top = T_BOT - 0.28 * W, d = turn >= 0 ? 1 : -1;
    const a: P = [sx, top], b: P = [sx + d * 0.32 * W, top + 0.95 * W];
    g.lineCap = "round"; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.strokeStyle = INK; g.lineWidth = 0.075 * W; g.stroke(); g.strokeStyle = "#7a4e2a"; g.lineWidth = 0.05 * W; g.stroke();
    g.beginPath(); g.moveTo(a[0] - d * 0.03 * W, a[1] - 0.02 * W); g.lineTo(a[0] - d * 0.08 * W, a[1] - 0.2 * W); g.strokeStyle = INK; g.lineWidth = 0.05 * W; g.stroke(); g.strokeStyle = "#5a3a22"; g.lineWidth = 0.03 * W; g.stroke();   // the grip
    g.beginPath(); g.moveTo(a[0] - 0.09 * W, a[1] + 0.03 * W * d); g.lineTo(a[0] + 0.09 * W, a[1] - 0.03 * W * d); g.strokeStyle = INK; g.lineWidth = 0.045 * W; g.stroke(); g.strokeStyle = "#e2b84a"; g.lineWidth = 0.028 * W; g.stroke();   // the guard
    metalDisc(g, [a[0] - d * 0.085 * W, a[1] - 0.22 * W], 0.035 * W, "#e2b84a"); metalDisc(g, b, 0.03 * W, "#b0b8c2");
  }
  // head: tilt about the chin, startle throws it back
  g.save(); g.translate(0, HEAD_CY); g.translate(0, RY); g.rotate(((po.headTilt ?? 0) - (po.headBack ?? 0) * 15 * Math.sign(turn || 1)) * DEG); g.translate(0, -RY - (po.headBack ?? 0) * 10);
  if (lk.portrait) lk.portrait(g, po, turn);
  else {
    if (lk.hat) drawHatBack(g, lk, po, turn);
    const longHair = (lk.cut === "long" || lk.cut === "mullet") && !lk.hat;
    if (longHair && !po.back) drawLongHair(g, lk, turn, false);   // seen from the front it hangs behind the head
    drawBun(g, lk, turn);
    if (!po.back && Math.abs(turn) < 0.3) drawHairFront(g, lk, turn); else drawHead(g, lk, po, turn);
    if (longHair && po.back) drawLongHair(g, lk, turn, true);    // from behind it covers the back of the head
    if (lk.cut === "topknot" && !lk.hat) {   // Edo chonmage: a small oiled tail folded forward onto the shaved top (outside the head line)
      const { cy } = BALD_GEO, top = cy - BALD_GEO.ri[270] * BALD_GEO.S, kx = po.back ? 0 : turn * 0.12 * W, ky = top + 0.01 * W, d = po.back ? 0 : 1;
      inkedVar(g, [[kx - 0.04 * W, ky + 0.03 * W], [kx - 0.05 * W, ky - 0.05 * W], [kx + 0.03 * W, ky - 0.08 * W], [kx + (0.1 + 0.06 * d) * W, ky - 0.06 * W], [kx + (0.12 + 0.06 * d) * W, ky - 0.02 * W], [kx + 0.03 * W, ky + 0.02 * W]], lk.hair ?? "#1c1a1a", 0.012 * W, 0.02 * W);
    }
    if (!po.back) drawFace(g, lk, po);
    if (lk.hat) drawHat(g, lk, po, turn);
  }
  g.restore();
  if (lk.gorget && !po.back) for (let k = 2; k >= 0; k--) {   // stacked rings under the chin, the lowest widest
    const y = CHIN + 0.0 * W + k * 0.07 * W, rx = (0.25 + 0.045 * k) * W, ry = 0.07 * W, cx = turn * 0.08 * W, col = lk.suit?.color ?? "#b4bcc6";   // narrow bulbous rings (reference c26)
    g.beginPath(); g.ellipse(cx, y, rx + HEAD_LIT * INKK, ry + HEAD_LIT * INKK, 0, 0, 7); g.fillStyle = INK; g.fill();
    const gr = linG(g, cx - rx, y - ry, cx + rx, y + ry); gr.addColorStop(0, mix(col, "#ffffff", 0.5)); gr.addColorStop(0.45, col); gr.addColorStop(1, mul(col, 0.55));
    g.beginPath(); g.ellipse(cx, y, rx, ry, 0, 0, 7); g.fillStyle = gr; g.fill();
    g.beginPath(); g.ellipse(cx - LS * rx * 0.25, y - ry * 0.45, rx * 0.45, ry * 0.22, 0, 0, 7); g.fillStyle = "rgba(255,255,255,0.7)"; g.fill();
  }

  if (po.shakeLines && !po.back) {   // two short curved strokes each side of the head (V10)
    g.save(); g.translate(0, HEAD_CY); g.strokeStyle = INK; g.lineCap = "round"; g.lineWidth = 0.022 * W * INKK;
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s * (0.6 + i * 0.09) * W; g.beginPath(); g.arc(x - s * 0.25 * W, -0.05 * W, 0.25 * W, s > 0 ? -0.35 : Math.PI - 0.35, s > 0 ? 0.35 : Math.PI + 0.35); g.stroke(); }
    g.restore();
  }
  if (hatFly) {   // research P085: up, sideways and spinning, then it lands on the floor beside the figure and stays
    const { t, dir = 1 } = po.hatOff!, land = -HEAD_CY - BRIM_Y, vy = -0.15 * W, gr = 0.012 * W;
    const tl = (-vy + Math.sqrt(vy * vy + 2 * gr * land)) / gr, tt = Math.min(t, tl);
    const dx = dir * 0.035 * W * tt, dy = vy * tt + 0.5 * gr * tt * tt, ang = t < tl ? dir * 15 * t * DEG : 0;
    g.save(); g.translate(dx, HEAD_CY + dy); g.translate(0, BRIM_Y); g.rotate(ang); g.translate(0, -BRIM_Y);
    drawHatBack(g, lkHat, { ...po, back: false }, 0); drawHat(g, lkHat, { ...po, back: false }, 0); g.restore();
  }
  for (const s of [-1, 1]) if (overFace(s)) arm(s, hands[s]);
  if (po.prop?.hand === 0 && !po.back && hdAt[-1] && hdAt[1]) {   // two-handed: over both hands, level between them
    const a = hdAt[-1], b = hdAt[1]; drawProp(g, { angle: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, ...po.prop }, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], 1);
  }
  g.restore();
};

/** a walk cycle pose: phase 0..1 per two steps, dir = facing (-1, 0, 1); feet planted while in contact */
/** side-walk stride: the feet are ~1.1 head widths apart at full stride (motion_report.md, walk strips) */
export const WALK_STRIDE = 0.6 * W;   // long steps: the legs open to a wide V at contact
/** a walk cycle pose: phase 0..1 per two steps, turn = facing; feet planted while in contact (shading_walk_report.md):
 *  wide stride, head bob 0.18 W peak to peak (highest at the wide stride, lowest at passing), the rear foot kicks up
 *  behind, the arms swing ~38 deg opposite the legs (the back arm straight, the front one a little bent), lean 7 deg */
export const walkPose = (phase: number, turn: number, stride = WALK_STRIDE, legK = 1, kick = 0.5): Pose => {   // kick: how high the rear foot comes up (0.3 = an easy stroll)
  // studied frame by frame on a side walk (cowboy, Second Draw 22.3-23.9 s, 30 fps, 11-12 f per step): the body stays
  // upright, the stride is long and the front foot lands on a straight leg; the swinging foot first kicks up behind
  // (heel near knee height) and then reaches forward; the arms swing from the shoulder with the elbow bent, beside the
  // body, opposite the legs. legK scales stride and kick for short- or long-legged builds.
  const ph = ((phase % 1) + 1) % 1, side = Math.abs(turn) > 0.5, st = stride * legK;
  const foot = (p: number): P => {
    if (!side) { const l = Math.max(0, Math.sin(p * Math.PI * 2)) * 40 * legK; return [0, l]; }
    const d = Math.sign(turn);
    if (p < 0.5) return [d * st * (1 - 4 * p), 0];                               // planted: slides back as the body moves on
    const u = (p - 0.5) * 2, e = u * u * (3 - 2 * u);
    return [d * st * (-1 + 2 * e), kick * W * legK * Math.sin(Math.PI * u ** 0.45)];   // kicks up behind early, then reaches
  };
  const a = foot(ph), b = foot((ph + 0.5) % 1);
  const fx = (s: number) => (side ? 0 : s * 0.15 * W);
  // measured with study/scripts/track_head.py: side walk (cowboy, Second Draw 21.6 s) bob 0.177 W p-p, smooth sine,
  // 11 f per step, body surging 0.22 W p-p along the walk; front walk (guard, Prisoner Who Tunneled 45.7 s) bob only
  // 0.054 W, side-to-side sway 0.096 W p-p, 12 f per step
  const bob = (side ? 0.175 : 0.054) * W * legK * Math.sin(ph * Math.PI * 2) ** 2 - (side ? 0.04 : 0.012) * W;
  const shift = side ? Math.sign(turn) * 0.11 * W * Math.sin(ph * Math.PI * 4) : 0.025 * W * Math.sin(ph * Math.PI * 2);   // + the rock below = 0.096 W p-p at the head (0.048 + 3 deg gave 0.254)
  const d = Math.sign(turn) || 1;
  const hand = (s: number, ang: number): P => {   // upper arm swung by ang (deg, + forward), forearm bent forward
    const S = shoulder(s, turn), L = ARM / 2, a1 = (ang * Math.PI) / 180, bend = ((55 + 30 * Math.max(0, ang) / 38) * Math.PI) / 180;
    return [S[0] + d * (L * Math.sin(a1) + L * Math.sin(a1 + bend)), S[1] + L * Math.cos(a1) + L * Math.cos(a1 + bend) + bob];
  };
  const swing = 36 * Math.cos(ph * Math.PI * 2);   // + = forward; the left arm goes back while the left foot is forward
  return {
    turn, bob, lean: side ? d * 2 : 0.8 * Math.sin(ph * Math.PI * 2), shiftX: shift,
    footL: [a[0] + fx(-1) - (a[1] > 0 ? shift * 0.5 : shift), a[1]], footR: [b[0] + fx(1) - (b[1] > 0 ? shift * 0.5 : shift), b[1]],
    handL: side ? hand(-1, -swing) : undefined,
    handR: side ? hand(1, swing) : undefined,
  };
};

/** run cycle: phase 0..1 = two steps (about 16 frames at 30 fps: 7-8 f per step, faster than the 11-12 f walk).
 *  Studied on a running shot (Levels of Pirate Cannonballs, 8.9-10.1 s): the knees come up high (thigh near level),
 *  the rear foot kicks up behind, both feet leave the ground between steps, the elbows stay bent about square and the
 *  arms pump hard opposite the legs (hands between chest and waist), the body leans a little forward and bobs more
 *  than in the walk. legK scales stride, kick and knee lift for short- or long-legged builds. */
export const RUN_STRIDE = 0.55 * W;
export const runPose = (phase: number, turn: number, stride = RUN_STRIDE, legK = 1): Pose => {
  const ph = ((phase % 1) + 1) % 1, side = Math.abs(turn) > 0.5, st = stride * legK, d = Math.sign(turn) || 1;
  const foot = (p: number): P => {
    if (!side) {   // seen from the front: a knee comes straight up, the other foot pushes off
      const u = (p % 0.5) / 0.5, up = p < 0.5 ? Math.sin(Math.PI * u) : 0;
      return [0, 0.62 * W * legK * up ** 0.7];
    }
    if (p < 0.32) return [d * st * (1 - 2 * p / 0.32), 0];                     // short contact: slides back fast
    const u = (p - 0.32) / 0.68, v = Math.min(1, u * 1.3), e = v * v * (3 - 2 * v);
    // first the heel kicks up behind, then the foot is carried forward high under a raised knee (thigh near level)
    const kick = 0.55 * Math.sin(Math.PI * Math.min(1, u * 2.2)) * (1 - u), knee = Math.sin(Math.PI * u ** 1.36);
    return [d * st * (-1 + 2 * e), 0.78 * W * legK * Math.max(kick, knee)];
  };
  const a = foot(ph), b = foot((ph + 0.5) % 1);
  const fx = (s: number) => (side ? 0 : s * 0.13 * W);
  // body: lowest at contact, up in the flight between steps
  const bob = -0.09 * W * legK * Math.abs(Math.sin(ph * Math.PI * 2)) + 0.03 * W;
  const swing = 40 * Math.cos(ph * Math.PI * 2);   // + = forward
  const hand = (s: number, ang: number): P => {   // upper arm swung by ang, forearm bent ~95 deg forward and up
    const S = shoulder(s, turn), L = ARM / 2, a1 = (ang * Math.PI) / 180, bend = ((80 + 15 * Math.max(0, -ang) / 40) * Math.PI) / 180;
    if (!side) {   // front: the fists pump in front of the body, one up at the chest while the other drops to the waist
      const up = (Math.sin(a1) + 1) / 2;
      return [s * (0.2 - 0.06 * up) * W, S[1] + L * (1.15 - 0.55 * up) + bob];
    }
    return [S[0] + d * (L * Math.sin(a1) + L * Math.sin(a1 + bend)), S[1] + L * Math.cos(a1) + L * Math.cos(a1 + bend) + bob];
  };
  return {
    turn, bob, lean: side ? d * 9 : 0, headTilt: side ? 0 : 3 * Math.sin(ph * Math.PI * 2),
    footL: [a[0] + fx(-1), a[1]], footR: [b[0] + fx(1), b[1]],
    handL: hand(-1, -swing), handR: hand(1, swing),
  };
};// ---- talking mouths (research P151/P164; shapes read frame by frame off a speaking character in Why Astronauts
// Can't Flush in Space, 27-29 s): only quoted character lines move the mouth, and the shape changes every 1-3 frames.
// Dark maroon inside, ink outline as heavy as the face marks, teeth as separate white blocks with gaps (top row; both
// rows when wide open), a pink tongue in the widest shapes. 0 slot, 1 small o, 2 narrow lens + top teeth, 3 wide lens +
// both rows + tongue, 4 tall O + top teeth, 5 wide open D + top teeth + tongue.
const MOUTH_IN = "#4a1424", TONGUE = "#e58a98";
const drawTalkMouth = (g: CanvasRenderingContext2D, x: number, y: number, m: number) => {
  const w = (k: number) => k * W, out = new Path2D();
  // lens: upper edge peaks hh above the corners, lower edge bottoms out lo below them (quadratic control at twice that)
  let lo = 0;
  const lens = (hw: number, hh: number) => { out.moveTo(x - hw, y); out.quadraticCurveTo(x, y - 2 * hh, x + hw, y); out.quadraticCurveTo(x, y + 2 * lo, x - hw, y); out.closePath(); };
  let top = 0, bot = 0, tongue = false, hw = 0, hh = 0;
  switch (m) {
    case 0: g.beginPath(); g.moveTo(x - w(0.06), y); g.lineTo(x + w(0.06), y); g.lineWidth = FL; g.strokeStyle = INK; g.stroke(); return;
    case 1: hw = w(0.04); hh = w(0.05); out.ellipse(x, y + hh * 0.3, hw, hh, 0, 0, Math.PI * 2); break;
    case 2: hw = w(0.12); hh = w(0.035); lo = w(0.05); lens(hw, hh); top = 5; break;
    case 3: hw = w(0.16); hh = w(0.05); lo = w(0.075); lens(hw, hh); top = 6; bot = 5; tongue = true; break;
    case 4: hw = w(0.07); hh = w(0.09); out.ellipse(x, y + hh * 0.35, hw, hh, 0, 0, Math.PI * 2); top = 3; break;
    default: { hw = w(0.15); hh = w(0.13); out.moveTo(x - hw, y - hh * 0.25); out.lineTo(x + hw, y - hh * 0.25); out.quadraticCurveTo(x + hw * 0.95, y + hh, x, y + hh); out.quadraticCurveTo(x - hw * 0.95, y + hh, x - hw, y - hh * 0.25); out.closePath(); top = 6; tongue = true; }
  }
  g.fillStyle = MOUTH_IN; g.fill(out);
  g.save(); g.clip(out);
  const box = out, teeth = (n: number, yy: number, th: number) => { const span = hw * 1.6, tw = span / n; for (let i = 0; i < n; i++) { g.fillStyle = "#ffffff"; g.beginPath(); g.roundRect(x - span / 2 + i * tw + tw * 0.12, yy, tw * 0.76, th, th * 0.25); g.fill(); } };
  const isLens = m === 2 || m === 3;
  if (tongue) { g.fillStyle = TONGUE; g.beginPath(); g.ellipse(x, isLens ? y + lo * 0.95 : y + hh, hw * 0.55, (isLens ? lo : hh) * 0.5, 0, 0, Math.PI * 2); g.fill(); }
  if (top) teeth(top, isLens ? y - hh * 1.05 : y - hh * (m === 5 ? 0.25 : 0.62), isLens ? w(0.035) : hh * (m === 4 ? 0.35 : 0.5));
  if (bot) teeth(bot, y + lo - w(0.03), w(0.03));
  g.restore();
  g.lineWidth = 0.022 * W; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(box);
};
/** the shape sequence for a quoted line: a new shape every 2 frames (1-3 in the reference), never the same twice in a row */
export const talkMouth = (f: number, seed: number) => {
  const k = Math.floor(f / 2), h = (n: number) => { const s = Math.sin(n * 12.9898 + seed * 78.233) * 43758.5453; return s - Math.floor(s); };
  const a = Math.floor(h(k) * 6), b = Math.floor(h(k - 1) * 6);
  return a === b ? (a + 1 + Math.floor(h(k + 99) * 5)) % 6 : a;
};
// ---- hats (P063). Drawn in the figure style (own ink, painted shading), low on the head: the brim line covers the top
// ~third of the head (anatomy_report: hats cover the top 25-35 %, 1.05-1.2 head widths wide). Shapes read off the
// originals: beanie with a ribbed cuff, baseball cap front and backwards, bowler, striped flat cap, peaked cap with a
// badge, top hat, cowboy hat, green visor.
export type HatKind = "beanie" | "cap" | "capBack" | "bowler" | "flatcap" | "peaked" | "tophat" | "cowboy" | "visor" | "nightcap" | "toque" | "hardhat" | "fedora" | "boater" | "beret" | "bucket" | "knight" | "crown" | "tricorn" | "bandana" | "space";
const BRIM_Y = RY - 0.67 * W;
const dome = (cx: number, base: number, rx: number, ry: number, sag = 0.03 * W): P[] => {
  const p: P[] = [];
  for (let i = 0; i <= 28; i++) { const th = Math.PI + (Math.PI * i) / 28; p.push([cx + rx * Math.cos(th), base + ry * Math.sin(th)]); }
  for (let i = 1; i < 10; i++) { const u = i / 10; p.push([cx + rx - 2 * rx * u, base + sag * Math.sin(Math.PI * u)]); }
  return p;
};
const rrect = (x0: number, y0: number, x1: number, y1: number, r: number): P[] => {
  const p: P[] = [], c: [number, number, number][] = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
  for (const [cx, cy, a0] of c) for (let i = 0; i <= 6; i++) { const a = ((a0 + (90 * i) / 6) * Math.PI) / 180; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  const e: P[] = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; for (let k = 0; k < 4; k++) e.push([a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4]); }   // even spacing for the ink normals
  return Object.assign(e, { sharp: true });
};
const ellPts = (cx: number, cy: number, rx: number, ry: number): P[] => { const p: P[] = []; for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p; };
const crescent = (cx: number, y: number, hw: number, depth: number, thick: number): P[] => {
  const p: P[] = [];
  for (let i = 0; i <= 16; i++) { const u = -1 + (2 * i) / 16; p.push([cx + u * hw, y + depth * (1 - u * u)]); }
  for (let i = 16; i >= 0; i--) { const u = -1 + (2 * i) / 16; p.push([cx + u * hw * 0.96, y + (depth - thick) * (1 - u * u) - thick * 0.15]); }
  return p;
};
/** hats are drawn as solid objects seen from a little above (studied on reference hats: the top surface and the brim
 *  show as ellipses, the brim passes behind the head and in front of it, crowns are lit like cylinders or domes with
 *  a crisp highlight, brims have a visible edge thickness, bands carry a light line) */
const brimPts = (cx: number, y: number, rx: number, ry: number, curl: number, n = 48): P[] => {
  const o: P[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, u = Math.cos(a); o.push([cx + rx * u, y + ry * Math.sin(a) - curl * Math.abs(u) ** 2.5]); } return o; };
const lowerArc = (cx: number, y: number, rx: number, ry: number, n = 16): P[] => { const o: P[] = []; for (let i = 0; i <= n; i++) { const a = Math.PI - (Math.PI * i) / n; o.push([cx + rx * Math.cos(a), y + ry * Math.sin(a)]); } return o; };   // left to right, through the front
const upperArc = (cx: number, y: number, rx: number, ry: number, n = 16): P[] => { const o: P[] = []; for (let i = 0; i <= n; i++) { const a = Math.PI + (Math.PI * i) / n; o.push([cx + rx * Math.cos(a), y + ry * Math.sin(a)]); } return o; };   // left to right, over the back
const hatVolume = (g: CanvasRenderingContext2D, path: Path2D, x0: number, y0: number, x1: number, y1: number, kind: "cyl" | "dome" | "flat", tex: "felt" | "cloth" | "knit" | "none") => {
  g.save(); g.clip(path);
  if (kind === "cyl") { const gr = linG(g, x0, 0, x1, 0);
    gr.addColorStop(0, "rgba(255,255,255,0.05)"); gr.addColorStop(0.2, "rgba(255,255,255,0.3)"); gr.addColorStop(0.38, "rgba(255,255,255,0)");
    gr.addColorStop(0.78, "rgba(15,8,25,0.22)"); gr.addColorStop(0.93, "rgba(15,8,25,0.32)"); gr.addColorStop(1, "rgba(255,240,220,0.2)");
    g.fillStyle = gr; g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); }
  else if (kind === "dome") { const w = x1 - x0, h = y1 - y0, gr = radG(g, x0 + (0.5 - LS * 0.17) * w, y0 + 0.28 * h, 0, x0 + (0.5 - LS * 0.17) * w, y0 + 0.28 * h, Math.max(w, h) * 0.85);
    gr.addColorStop(0, "rgba(255,255,255,0.28)"); gr.addColorStop(0.4, "rgba(255,255,255,0)"); gr.addColorStop(0.85, "rgba(15,8,25,0.25)"); gr.addColorStop(1, "rgba(15,8,25,0.35)");
    g.fillStyle = gr; g.fillRect(x0 - 1, y0 - 1, w + 2, h + 2); }
  else { const gr = linG(g, x0, y0, x1, y1); gr.addColorStop(0, "rgba(255,255,255,0.2)"); gr.addColorStop(1, "rgba(15,8,25,0.18)"); g.fillStyle = gr; g.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2); }
  // material
  if (tex === "felt") { g.fillStyle = "rgba(255,255,255,0.06)"; for (let i = 0; i < 90; i++) { const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.678; g.fillRect(x0 + (a - Math.floor(a)) * (x1 - x0), y0 + (b - Math.floor(b)) * (y1 - y0), 0.006 * W, 0.006 * W); } }
  if (tex === "cloth") { g.strokeStyle = "rgba(0,0,0,0.06)"; g.lineWidth = 0.004 * W; for (let x = x0 - (y1 - y0); x < x1; x += 0.02 * W) { g.beginPath(); g.moveTo(x, y1); g.lineTo(x + (y1 - y0), y0); g.stroke(); } }
  if (tex === "knit") { g.strokeStyle = "rgba(0,0,0,0.12)"; g.lineWidth = 0.006 * W; for (let y = y0 + 0.03 * W; y < y1; y += 0.035 * W) for (let x = x0; x < x1; x += 0.035 * W) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.0175 * W, y + 0.02 * W); g.lineTo(x + 0.035 * W, y); g.stroke(); } }
  // soft occlusion just inside the outline: makes the part read as round
  g.filter = "blur(5px)"; g.strokeStyle = "rgba(15,8,25,0.3)"; g.lineWidth = 0.05 * W; g.stroke(path); g.filter = "none";
  g.restore();
};
const streak = (g: CanvasRenderingContext2D, pts: P[], w: number, a = 0.6) => { g.save(); g.filter = "blur(1.5px)"; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w; g.lineCap = "round"; g.stroke(); g.restore(); };
/** the far half of a wide brim, drawn before the head so the head covers its middle */
export {drawHatBack,drawHat,drawLongHair,drawFace}
const drawHatBack = (g: CanvasRenderingContext2D, lk: Look, po: Pose, turn: number) => {
  const h = lk.hat; if (!h) return;
  const cx = turn * 0.05 * W, col = h.color, B = BRIM_Y;
  const spec = h.kind === "tophat" ? { y: RY - 0.78 * W, rx: 0.56 * W, ry: 0.1 * W, curl: 0.05 * W } : h.kind === "bowler" ? { y: RY - 0.83 * W, rx: 0.5 * W, ry: 0.09 * W, curl: 0.035 * W } : h.kind === "cowboy" ? { y: B + 0.02 * W, rx: 0.92 * W, ry: 0.17 * W, curl: 0.15 * W } : h.kind === "fedora" ? { y: B + 0.0 * W, rx: 0.7 * W, ry: 0.13 * W, curl: 0.05 * W } : h.kind === "boater" ? { y: B - 0.02 * W, rx: 0.72 * W, ry: 0.13 * W, curl: 0 } : null;
  if (!spec) return;
  const pts = brimPts(cx, spec.y, spec.rx, spec.ry, spec.curl);
  const path = inkedVar(g, pts, mul(col, 0.8), HEAD_LIT * 0.8, HEAD_SHADE * 0.7);
  hatVolume(g, path, cx - spec.rx, spec.y - spec.ry - spec.curl, cx + spec.rx, spec.y + spec.ry, "flat", h.kind === "cowboy" ? "felt" : "felt");
  void po;
};
const drawHat = (g: CanvasRenderingContext2D, lk: Look, po: Pose, turn: number) => {
  const h = lk.hat!, col = h.color, acc = h.accent ?? mul(col, 0.7), back = !!po.back, cx = turn * 0.05 * W, fx = back ? cx : turn * 0.16 * W;
  const shade = (y0: number, y1: number) => { const gr = linG(g, -0.4 * W, y0, 0.45 * W, y1); gr.addColorStop(0, mix(col, "#ffffff", 0.18)); gr.addColorStop(0.5, col); gr.addColorStop(1, mul(col, 0.66)); return gr; };
  const ink = (p: P[], fill: Fill) => inkedVar(g, p, fill, HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
  const line = (pts: P[], w: number, c2: string) => { g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.lineWidth = w; g.strokeStyle = c2; g.lineCap = "round"; g.stroke(); };
  const B = BRIM_Y;
  // detail helpers (technique studied on reference hats: a crown highlight stripe, a rim light on the shade edge, a
  // band with a thin highlight line, a light line along brim edges, stitch rows, glossy buttons and badges)
  const hl = (pts: P[], w = 0.02 * W, a = 0.35) => line(pts, w, `rgba(255,255,255,${a})`);
  const stitch = (pts: P[], c2 = "rgba(255,255,255,0.45)") => { g.setLineDash([0.018 * W, 0.014 * W]); line(pts, 0.008 * W, c2); g.setLineDash([]); };
  const crownSheen = (clip: Path2D, x0: number, y0: number, y1: number) => {   // soft vertical light stripe on the lit side
    g.save(); g.clip(clip); const gr = linG(g, x0 - 0.08 * W, 0, x0 + 0.08 * W, 0);
    gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.22)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(x0 - 0.1 * W, y0, 0.2 * W, y1 - y0); g.restore(); };
  const rim = (clip: Path2D, xs: number) => { g.save(); g.clip(clip); g.strokeStyle = "rgba(255,240,220,0.35)"; g.lineWidth = 0.016 * W; g.stroke(clip); g.restore(); void xs; };
  const button = (x: number, y: number, r: number, c2: string) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c2; g.fill(); g.lineWidth = 0.012 * W; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.arc(x - LS * r * 0.35, y - r * 0.35, r * 0.32, 0, 7); g.fillStyle = "rgba(255,255,255,0.8)"; g.fill(); };
  const arcPts = (x: number, y: number, hw: number, sag: number, n = 16): P[] => { const o: P[] = []; for (let i = 0; i <= n; i++) { const u = -1 + (2 * i) / n; o.push([x + u * hw, y + sag * (1 - u * u)]); } return o; };
  const frontBrim = (y: number, rx: number, ry: number, curl: number, fill: Fill) => {
    const clip = new Path2D(); clip.moveTo(cx - rx - W, y + 2 * W); for (let i = 0; i <= 40; i++) { const u = -1 + (2 * i) / 40; clip.lineTo(cx + u * (rx + 2), y - curl * Math.abs(u) ** 2.5); } clip.lineTo(cx + rx + W, y + 2 * W); clip.closePath();
    g.save(); g.clip(clip);
    g.save(); g.translate(0, 0.028 * W); inkedVar(g, brimPts(cx, y, rx, ry, curl), mul(col, 0.5), HEAD_LIT * 0.8, HEAD_SHADE * 0.8); g.restore();   // the edge seen below the top surface
    const top = inkedVar(g, brimPts(cx, y, rx, ry, curl), fill, HEAD_LIT * 0.8, HEAD_SHADE * 0.8);
    hatVolume(g, top, cx - rx, y - curl, cx + rx, y + ry, "flat", "felt");
    g.restore();
    streak(g, litX(cx, lowerArc(cx - 0.05 * rx, y + 0.015 * W, rx * 0.8, ry * 0.85, 14).slice(3, 10)), 0.012 * W, 0.45);
  };
  // a cylinder crown from a band line yb up to yt, its top an ellipse seen from above
  const cylinder = (yb: number, yt: number, rb: number, rt: number, ryE: number, fill: Fill, topFill: Fill | null, tex: "felt" | "cloth") => {
    const pts: P[] = [[cx - rt, yt], [cx - rb, yb], ...lowerArc(cx, yb, rb, ryE).slice(1, -1), [cx + rb, yb], [cx + rt, yt], ...upperArc(cx, yt, rt, ryE).reverse().slice(1, -1)];
    const path = inkedVar(g, pts, fill, HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
    hatVolume(g, path, cx - rb, yt - ryE, cx + rb, yb + ryE, "cyl", tex);
    if (topFill) { const t = inkedVar(g, ellPts(cx, yt, rt, ryE), topFill, HEAD_LIT * 0.6, HEAD_SHADE * 0.6); hatVolume(g, t, cx - rt, yt - ryE, cx + rt, yt + ryE, "flat", tex); }
    return path;
  };
  const band = (yb: number, hgt: number, r: number, ryE: number, fill: Fill) => {   // a band hugging the crown: two front arcs
    const lo = lowerArc(cx, yb, r, ryE), up = lowerArc(cx, yb - hgt, r, ryE).reverse();
    inkedVar(g, [...lo, ...up], fill, HEAD_LIT * 0.6, HEAD_SHADE * 0.6);
    streak(g, litX(cx, lowerArc(cx, yb - hgt * 0.72, r * 0.92, ryE).slice(2, 10)), 0.008 * W, 0.5);
  };
  switch (h.kind) {
    case "nightcap": {   // a soft striped cone flopping over to one side, a pom-pom at the tip, a rolled cuff
      const q: P[] = [], tipX = cx + 0.55 * W, tipY = B - 0.18 * W;
      for (let i = 0; i <= 16; i++) { const t = i / 16; q.push([cx - 0.46 * W + t * 0.5 * W, B - 0.1 * W - Math.sin(t * Math.PI * 0.5) * 0.42 * W]); }
      q.push([cx + 0.2 * W, B - 0.56 * W], [cx + 0.45 * W, B - 0.42 * W], [tipX, tipY], [cx + 0.38 * W, B - 0.3 * W], [cx + 0.46 * W, B - 0.1 * W]);
      const cone = ink(q, shade(B - 0.56 * W, B - 0.06 * W));
      g.save(); g.clip(cone); for (let k = 0; k < 7; k++) { const x = cx - 0.5 * W + k * 0.16 * W; g.beginPath(); g.moveTo(x, B); g.quadraticCurveTo(x + 0.12 * W, B - 0.35 * W, x + 0.32 * W, B - 0.6 * W); g.strokeStyle = acc; g.lineWidth = 0.055 * W; g.stroke(); } g.restore();
      hatVolume(g, cone, cx - 0.46 * W, B - 0.56 * W, cx + 0.5 * W, B - 0.1 * W, "dome", "cloth"); rim(cone, 1);
      ink(ellPts(tipX + 0.02 * W, tipY + 0.05 * W, 0.075 * W, 0.075 * W), "#fbf7ef");
      const cuff = ink(rrect(cx - 0.5 * W, B - 0.15 * W, cx + 0.5 * W, B - 0.03 * W, 0.045 * W), mix(col, "#ffffff", 0.55));
      hl(litX(cx, [[cx - 0.42 * W, B - 0.13 * W], [cx + 0.25 * W, B - 0.13 * W]]), 0.012 * W, 0.35); void cuff;
      break;
    }
    case "beanie": {
      const crown = ink(dome(cx, B - 0.1 * W, 0.46 * W, 0.3 * W), shade(B - 0.4 * W, B - 0.06 * W));
      g.save(); g.clip(crown); for (let x = -0.46 * W; x < 0.46 * W; x += 0.05 * W) line([[cx + x * 0.6, B - 0.42 * W], [cx + x, B - 0.1 * W]], 0.008 * W, mul(col, 0.8)); g.restore();   // knit ribs gathering to the top
      crownSheen(crown, cx - LS * 0.2 * W, B - 0.42 * W, B - 0.1 * W); rim(crown, 1); hatVolume(g, crown, cx - 0.46 * W, B - 0.4 * W, cx + 0.46 * W, B - 0.1 * W, "dome", "knit");
      const cuff = ink(rrect(cx - 0.5 * W, B - 0.16 * W, cx + 0.5 * W, B - 0.03 * W, 0.045 * W), acc);
      g.save(); g.clip(cuff); for (let x = -0.5 * W; x < 0.5 * W; x += 0.06 * W) line([[cx + x, B - 0.17 * W], [cx + x, B - 0.02 * W]], 3, mul(acc, 0.7)); g.restore();
      hl(litX(cx, [[cx - 0.42 * W, B - 0.145 * W], [cx + 0.2 * W, B - 0.145 * W]]), 0.012 * W, 0.3);   // light along the cuff fold
      break;
    }
    case "cap": case "capBack": {
      const d = ink(dome(cx, B, 0.52 * W, 0.36 * W), shade(B - 0.36 * W, B));
      g.save(); g.clip(d);
      for (const k of [-0.22, 0.22]) line([[cx, B - 0.36 * W], [cx + k * 0.6 * W, B - 0.2 * W], [cx + k * W, B]], 4, mul(col, 0.65));
      for (const k of [-0.62, 0.62]) for (const v of [0.24, 0.16]) { g.beginPath(); g.arc(cx + k * 0.5 * W * (0.6 + v), B - v * W - 0.06 * W, 0.012 * W, 0, 7); g.fillStyle = mul(col, 0.55); g.fill(); }   // vent eyelets
      g.restore();
      crownSheen(d, cx - LS * 0.22 * W, B - 0.36 * W, B); rim(d, 1); hatVolume(g, d, cx - 0.52 * W, B - 0.36 * W, cx + 0.52 * W, B, "dome", "cloth");
      button(cx, B - 0.36 * W, 0.03 * W, mul(col, 0.85));
      if (h.kind === "cap" && !back) { const v = crescent(fx, B - 0.02 * W, 0.48 * W, 0.11 * W, 0.08 * W); ink(v, acc); stitch(arcPts(fx, B + 0.005 * W, 0.4 * W, 0.075 * W), mul(acc, 0.65)); stitch(arcPts(fx, B + 0.03 * W, 0.34 * W, 0.06 * W), mul(acc, 0.65)); hl(arcPts(fx, B + 0.075 * W, 0.42 * W, 0.02 * W), 0.012 * W, 0.4); }
      if (h.kind === "capBack" && !back) { const hole: P[] = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + (Math.PI * i) / 12; hole.push([fx + 0.12 * W * Math.cos(a), B + 0.02 * W + 0.12 * W * Math.sin(a)]); } ink(hole, mix(lk.skin ?? "#fcf6f1", "#e1d9d0", 0.5));
        line([[fx - 0.1 * W, B - 0.02 * W], [fx + 0.1 * W, B - 0.02 * W]], 0.025 * W, mul(col, 0.6)); }   // the adjuster strap across the opening
      break;
    }
    case "bowler": {
      const y = RY - 0.83 * W;
      frontBrim(y, 0.5 * W, 0.09 * W, 0.035 * W, shade(y - 0.04 * W, y + 0.09 * W));
      const pts: P[] = [...dome(cx, y, 0.34 * W, 0.32 * W, 0).slice(0, 29), ...lowerArc(cx, y, 0.34 * W, 0.05 * W).reverse().slice(1, -1)];
      const d = inkedVar(g, pts, shade(y - 0.32 * W, y), HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
      hatVolume(g, d, cx - 0.34 * W, y - 0.32 * W, cx + 0.34 * W, y + 0.05 * W, "dome", "felt");
      band(y - 0.005 * W, 0.065 * W, 0.335 * W, 0.05 * W, mul(col, 0.55));
      if (!back) { const bx = cx + 0.22 * W; inkedVar(g, ellPts(bx, y - 0.0 * W, 0.04 * W, 0.022 * W), mul(col, 0.45), 0.008 * W, 0.01 * W); }   // a small bow on the band
      streak(g, litX(cx, upperArc(cx - 0.05 * W, y - 0.12 * W, 0.24 * W, 0.17 * W, 12).slice(1, 6)), 0.02 * W, 0.55);   // the glossy curve over the dome
      break;
    }
    case "flatcap": {
      const d = ink(dome(cx, B, 0.53 * W, 0.3 * W), col);
      g.save(); g.clip(d); for (let x = -0.53 * W; x < 0.53 * W; x += 0.11 * W) { g.fillStyle = acc; g.beginPath(); g.ellipse(cx + x, B, 0.026 * W, 0.36 * W, x / W * 0.6, 0, 7); g.fill(); }
      const sh = linG(g, -0.5 * W, 0, 0.6 * W, 0); sh.addColorStop(0, "rgba(255,255,255,0.15)"); sh.addColorStop(1, "rgba(20,10,30,0.3)"); g.fillStyle = sh; g.fill(d);
      for (const k of [-0.5, 0, 0.5]) line([[cx, B - 0.3 * W], [cx + k * 0.6 * W, B - 0.12 * W], [cx + k * W, B]], 0.009 * W, mul(col, 0.55));   // panel seams
      g.restore(); rim(d, 1); hatVolume(g, d, cx - 0.53 * W, B - 0.3 * W, cx + 0.53 * W, B, "dome", "cloth");
      if (!back) { const v = crescent(fx, B - 0.01 * W, 0.4 * W, 0.08 * W, 0.06 * W); ink(v, mul(col, 0.6)); stitch(arcPts(fx, B + 0.02 * W, 0.32 * W, 0.045 * W)); }
      button(cx, B - 0.3 * W, 0.028 * W, col);
      break;
    }
    case "peaked": {
      const yb = B + 0.01 * W, ybt = B - 0.11 * W, yp = B - 0.3 * W;
      // the crown flares from the band up to a wide top plate seen from above
      const side: P[] = [[cx - 0.46 * W, ybt], [cx - 0.58 * W, yp], ...lowerArc(cx, yp, 0.58 * W, 0.1 * W).slice(1, -1), [cx + 0.58 * W, yp], [cx + 0.46 * W, ybt], ...lowerArc(cx, ybt, 0.46 * W, 0.05 * W).reverse().slice(1, -1)];
      const crown = inkedVar(g, side, shade(yp, ybt), HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
      hatVolume(g, crown, cx - 0.58 * W, yp, cx + 0.58 * W, ybt + 0.05 * W, "cyl", "cloth");
      const plate = inkedVar(g, ellPts(cx, yp, 0.58 * W, 0.1 * W), mul(col, 1.18), HEAD_LIT * 0.7, HEAD_SHADE * 0.7);
      hatVolume(g, plate, cx - 0.58 * W, yp - 0.1 * W, cx + 0.58 * W, yp + 0.1 * W, "flat", "cloth");
      band(yb, 0.12 * W, 0.46 * W, 0.05 * W, acc);
      if (!back) {
        line(lowerArc(cx, yb - 0.035 * W, 0.44 * W, 0.05 * W), 0.016 * W, "#f2d36a");   // the chin cord over the band, a button at each end
        button(cx - 0.44 * W, yb - 0.035 * W, 0.022 * W, "#e8c45a"); button(cx + 0.44 * W, yb - 0.035 * W, 0.022 * W, "#e8c45a");
        g.save(); g.translate(0, 0.022 * W); ink(crescent(fx, B + 0.005 * W, 0.42 * W, 0.07 * W, 0.05 * W), "#0e0d12"); g.restore();   // the peak's edge
        const v = ink(crescent(fx, B + 0.005 * W, 0.42 * W, 0.07 * W, 0.05 * W), "#1e1c24");
        hatVolume(g, v, fx - 0.42 * W, B - 0.05 * W, fx + 0.42 * W, B + 0.08 * W, "flat", "none");
        streak(g, litX(fx, arcPts(fx - 0.1 * W, B + 0.04 * W, 0.18 * W, 0.015 * W)), 0.014 * W, 0.6);   // gloss on the peak
        const s2: P[] = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.022 * W : 0.052 * W, a = -Math.PI / 2 + (i * Math.PI) / 5; s2.push([fx + r * Math.cos(a), B - 0.21 * W + r * Math.sin(a)]); }
        inkedVar(g, s2, "#f2c230", 0.008 * W, 0.012 * W); g.beginPath(); g.arc(fx - 0.012 * W, B - 0.225 * W, 0.009 * W, 0, 7); g.fillStyle = "rgba(255,255,255,0.8)"; g.fill();
      }
      break;
    }
    case "tophat": {
      const y = RY - 0.78 * W;
      frontBrim(y, 0.56 * W, 0.1 * W, 0.05 * W, shade(y - 0.05 * W, y + 0.1 * W));
      cylinder(y - 0.01 * W, y - 0.58 * W, 0.3 * W, 0.31 * W, 0.055 * W, shade(y - 0.58 * W, y), mul(col, 1.3), "felt");
      band(y - 0.02 * W, 0.11 * W, 0.3 * W, 0.055 * W, acc);
      streak(g, litX(cx, [[cx - 0.2 * W, y - 0.52 * W], [cx - 0.21 * W, y - 0.18 * W]]), 0.022 * W, 0.5);   // the crisp highlight down the crown
      break;
    }
    case "cowboy": {
      const yb = B - 0.0 * W, yt = B - 0.44 * W;
      frontBrim(B + 0.02 * W, 0.92 * W, 0.17 * W, 0.15 * W, shade(B - 0.15 * W, B + 0.17 * W));
      // the crown tapers to a top with a dent down the middle and a pinch either side at the front
      const top: P[] = []; for (let i = 0; i <= 16; i++) { const u = -1 + (2 * i) / 16; top.push([cx + u * 0.27 * W, yt + 0.03 * W * u * u + 0.035 * W * Math.exp(-((u / 0.45) ** 2))]); }   // a soft dent, not a crown of points
      const pts: P[] = [[cx - 0.35 * W, yb], ...top.map(([x, y]): P => [x, y]).slice(0), [cx + 0.35 * W, yb], ...lowerArc(cx, yb, 0.35 * W, 0.06 * W).reverse().slice(1, -1)];
      const crown = inkedVar(g, pts, shade(yt, yb), HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
      hatVolume(g, crown, cx - 0.35 * W, yt, cx + 0.35 * W, yb + 0.06 * W, "cyl", "felt");
      line([[cx - 0.12 * W, yt + 0.06 * W], [cx - 0.05 * W, yt + 0.24 * W]], 0.012 * W, mul(col, 0.62)); line([[cx + 0.12 * W, yt + 0.06 * W], [cx + 0.05 * W, yt + 0.24 * W]], 0.012 * W, mul(col, 0.62));   // the pinches
      band(yb - 0.005 * W, 0.08 * W, 0.35 * W, 0.06 * W, acc);
      if (!back) inkedVar(g, rrect(cx + 0.2 * W, yb - 0.075 * W, cx + 0.28 * W, yb + 0.005 * W, 0.01 * W), "#d9c27a", 0.008 * W, 0.01 * W);   // a small band ornament
      streak(g, litX(cx, [[cx - 0.2 * W, yt + 0.08 * W], [cx - 0.24 * W, yb - 0.12 * W]]), 0.018 * W, 0.45);
      break;
    }
    case "toque": {   // chef's hat: a pleated white band and a tall soft puff above it
      const yb = B + 0.0 * W, yt = B - 0.22 * W;
      const puff: P[] = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = Math.PI + Math.PI * t; puff.push([cx + 0.5 * W * Math.cos(a), yt - 0.42 * W * Math.sin(-a) * (1 + 0.06 * Math.sin(t * Math.PI * 6))]); }
      puff.push([cx + 0.4 * W, yt + 0.04 * W], [cx - 0.4 * W, yt + 0.04 * W]);
      const p1 = ink(puff, shade(yt - 0.45 * W, yt)); hatVolume(g, p1, cx - 0.5 * W, yt - 0.45 * W, cx + 0.5 * W, yt, "dome", "cloth");
      g.save(); g.clip(p1); for (const k of [-0.25, 0, 0.25]) line([[cx + k * W, yt], [cx + k * 1.3 * W, yt - 0.4 * W]], 0.009 * W, mul(col, 0.8)); g.restore();
      rim(p1, 1);
      const b2 = cylinder(yb, yt, 0.42 * W, 0.42 * W, 0.05 * W, shade(yt, yb), null, "cloth");
      g.save(); g.clip(b2); for (let x = -0.4 * W; x <= 0.41 * W; x += 0.08 * W) line([[cx + x, yt], [cx + x, yb + 0.05 * W]], 0.008 * W, mul(col, 0.78)); g.restore();   // the pleats
      break;
    }
    case "hardhat": {   // a glossy dome with a centre ridge and a short brim all round
      const d = ink(dome(cx, B, 0.5 * W, 0.4 * W), shade(B - 0.4 * W, B));
      hatVolume(g, d, cx - 0.5 * W, B - 0.4 * W, cx + 0.5 * W, B, "dome", "none");
      g.save(); g.clip(d); line([[cx - 0.05 * W, B - 0.4 * W], [cx - 0.03 * W, B]], 0.06 * W, mul(col, 0.85)); line([[cx - 0.08 * W, B - 0.38 * W], [cx - 0.07 * W, B - 0.02 * W]], 0.012 * W, "rgba(255,255,255,0.5)"); g.restore();   // the ridge
      if (!back) frontBrim(B + 0.01 * W, 0.6 * W, 0.08 * W, 0.02 * W, shade(B - 0.02 * W, B + 0.08 * W));
      streak(g, litX(cx, upperArc(cx - 0.08 * W, B - 0.1 * W, 0.34 * W, 0.24 * W, 12).slice(1, 6)), 0.022 * W, 0.6);   // gloss
      break;
    }
    case "fedora": {   // a pinched crown with a centre dent, a band, a medium brim turned up a little at the sides
      const yb = B - 0.04 * W, yt = B - 0.42 * W;
      frontBrim(B + 0.0 * W, 0.7 * W, 0.13 * W, 0.05 * W, shade(B - 0.05 * W, B + 0.13 * W));
      const topL: P[] = []; for (let i = 0; i <= 16; i++) { const u = -1 + (2 * i) / 16; topL.push([cx + u * 0.3 * W, yt + 0.05 * W * u * u + 0.045 * W * Math.exp(-((u / 0.35) ** 2))]); }
      const pts: P[] = [[cx - 0.36 * W, yb], ...topL, [cx + 0.36 * W, yb], ...lowerArc(cx, yb, 0.36 * W, 0.06 * W).reverse().slice(1, -1)];
      const crown = inkedVar(g, pts, shade(yt, yb), HEAD_LIT * 0.9, HEAD_SHADE * 0.9);
      hatVolume(g, crown, cx - 0.36 * W, yt, cx + 0.36 * W, yb + 0.06 * W, "cyl", "felt");
      line([[cx - 0.14 * W, yt + 0.07 * W], [cx - 0.08 * W, yt + 0.22 * W]], 0.012 * W, mul(col, 0.6)); line([[cx + 0.14 * W, yt + 0.07 * W], [cx + 0.08 * W, yt + 0.22 * W]], 0.012 * W, mul(col, 0.6));   // front pinches
      band(yb - 0.005 * W, 0.08 * W, 0.36 * W, 0.06 * W, acc);
      streak(g, litX(cx, [[cx - 0.22 * W, yt + 0.1 * W], [cx - 0.25 * W, yb - 0.1 * W]]), 0.016 * W, 0.45);
      break;
    }
    case "boater": {   // straw: a flat brim, a flat-topped low crown, a striped band
      const yb = B - 0.04 * W, yt = B - 0.3 * W;
      frontBrim(B - 0.02 * W, 0.72 * W, 0.13 * W, 0, shade(B - 0.06 * W, B + 0.12 * W));
      const c2 = cylinder(yb, yt, 0.36 * W, 0.36 * W, 0.06 * W, shade(yt, yb), mix(col, "#ffffff", 0.2), "cloth");
      g.save(); g.clip(c2); for (let y = yt; y < yb + 0.06 * W; y += 0.03 * W) line(lowerArc(cx, y, 0.36 * W, 0.06 * W), 0.006 * W, mul(col, 0.75)); g.restore();   // woven straw rows
      band(yb - 0.005 * W, 0.09 * W, 0.36 * W, 0.06 * W, acc);
      g.save(); g.clip(c2); line(lowerArc(cx, yb - 0.05 * W, 0.36 * W, 0.06 * W), 0.025 * W, mix(acc, "#ffffff", 0.75)); g.restore();   // a light stripe in the band
      break;
    }
    case "beret": {   // a soft flat disc worn tilted to one side, a short stalk on top
      const q: P[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, x = 0.56 * W * Math.cos(a), y = 0.17 * W * Math.sin(a) - (Math.sin(a) < 0 ? 0.08 * W * Math.sin(a) : 0); const r = -0.17; q.push([cx + 0.06 * W + x * Math.cos(r) - y * Math.sin(r), B - 0.2 * W + x * Math.sin(r) + y * Math.cos(r)]); }
      const d = ink(q, shade(B - 0.4 * W, B - 0.05 * W)); hatVolume(g, d, cx - 0.5 * W, B - 0.42 * W, cx + 0.62 * W, B, "dome", "felt"); rim(d, 1);
      line([[cx + 0.06 * W, B - 0.29 * W], [cx + 0.08 * W, B - 0.36 * W]], 0.025 * W, INK);
      break;
    }
    case "bucket": {   // a soft round crown and a short brim sloping down all round, stitched rows
      const yb = B - 0.02 * W;
      const crown = ink(dome(cx, yb, 0.42 * W, 0.34 * W), shade(yb - 0.34 * W, yb)); hatVolume(g, crown, cx - 0.42 * W, yb - 0.34 * W, cx + 0.42 * W, yb, "dome", "cloth");
      if (!back) { const br: P[] = [[cx - 0.42 * W, yb - 0.02 * W], [cx - 0.62 * W, yb + 0.12 * W], ...lowerArc(cx, yb + 0.12 * W, 0.62 * W, 0.08 * W).slice(1, -1), [cx + 0.62 * W, yb + 0.12 * W], [cx + 0.42 * W, yb - 0.02 * W], ...lowerArc(cx, yb - 0.02 * W, 0.42 * W, 0.05 * W).reverse().slice(1, -1)];
        const b3 = ink(br, shade(yb, yb + 0.2 * W)); hatVolume(g, b3, cx - 0.62 * W, yb, cx + 0.62 * W, yb + 0.2 * W, "flat", "cloth");
        stitch(lowerArc(cx, yb + 0.05 * W, 0.5 * W, 0.07 * W)); stitch(lowerArc(cx, yb + 0.09 * W, 0.56 * W, 0.08 * W)); }
      stitch(lowerArc(cx, yb - 0.08 * W, 0.4 * W, 0.05 * W));
      break;
    }
    case "knight": {   // (study/knight, reference c26) a round helmet enclosing the whole head, the face showing through an oval
      // opening, a flat visor raised on top with breathing slits and a gold hinge, rivets round the opening, polished
      // steel (light band upper left, dark lower right, a hard white glint); optional plume (accent)
      const hc = BALD_GEO.cy + 0.02 * W, rx = 0.56 * W, ry = 0.6 * W, ox = fx * 0.9, oy = BALD_GEO.cy + 0.06 * W, orx = 0.43 * W * (1 - 0.22 * Math.abs(turn)), ory = 0.46 * W;   // hugs the head; a big face opening
      if (h.accent) { const pl: P[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pl.push([cx - 0.05 * W + t * 0.55 * W, hc - ry - 0.02 * W - Math.sin(t * Math.PI) * 0.22 * W]); } for (let i = 12; i >= 0; i--) { const t = i / 12; pl.push([cx - 0.02 * W + t * 0.45 * W, hc - ry + 0.06 * W - Math.sin(t * Math.PI) * 0.12 * W]); } ink(pl, h.accent); }
      const shell = new Path2D(); shell.ellipse(cx, hc, rx, ry, 0, 0, Math.PI * 2);
      if (!back) shell.ellipse(ox, oy, orx, ory, 0, Math.PI * 2, 0, true);
      const rim = new Path2D(); rim.ellipse(cx, hc, rx + HEAD_SHADE * 0.9 * INKK, ry + HEAD_SHADE * 0.9 * INKK, 0, 0, Math.PI * 2); if (!back) rim.ellipse(ox, oy, orx - HEAD_LIT * INKK, ory - HEAD_LIT * INKK, 0, Math.PI * 2, 0, true);
      g.fillStyle = INK; g.fill(rim, "evenodd");
      const gr = linG(g, cx - rx, hc - ry, cx + rx, hc + ry);
      gr.addColorStop(0, mix(col, "#ffffff", 0.55)); gr.addColorStop(0.3, mix(col, "#ffffff", 0.15)); gr.addColorStop(0.55, col); gr.addColorStop(0.8, mul(col, 0.7)); gr.addColorStop(1, mul(col, 0.55));
      g.fillStyle = gr; g.fill(shell, "evenodd");
      g.save(); g.clip(shell, "evenodd");
      g.beginPath(); g.ellipse(cx - LS * 0.12 * W, hc - 0.12 * W, rx * 0.95, ry * 0.95, 0, Math.PI * (LS > 0 ? 1.05 : 1.45), Math.PI * (LS > 0 ? 1.55 : 1.95)); g.strokeStyle = "rgba(255,255,255,0.85)"; g.lineWidth = 0.03 * W; g.stroke();   // the hard glint
      g.beginPath(); g.ellipse(cx, hc, rx - 0.03 * W, ry - 0.03 * W, 0, Math.PI * (LS > 0 ? 0.05 : 0.55), Math.PI * (LS > 0 ? 0.45 : 0.95)); g.strokeStyle = "rgba(170,200,235,0.45)"; g.lineWidth = 0.04 * W; g.stroke();   // a cool reflection low right
      if (back) { g.beginPath(); g.moveTo(cx, hc - ry); g.lineTo(cx, hc + ry); g.strokeStyle = mul(col, 0.7); g.lineWidth = 0.035 * W; g.stroke(); }
      g.restore();
      if (!back) {
        for (const a of [-2.5, -2.0, 0.55, 1.0, 2.6]) { const x = ox + Math.cos(a) * (orx + 0.06 * W), y = oy + Math.sin(a) * (ory + 0.06 * W); g.beginPath(); g.arc(x, y, 0.022 * W, 0, 7); g.fillStyle = "#f4f6f8"; g.fill(); g.lineWidth = 0.01 * W; g.strokeStyle = INK; g.stroke(); }   // rivets
        const vy = oy - ory + 0.0 * W, vis: P[] = [[ox - 0.34 * W, vy + 0.02 * W], [ox - 0.26 * W, vy - 0.1 * W], [ox + 0.36 * W, vy - 0.2 * W], [ox + 0.37 * W, vy - 0.05 * W]];   // raised and tipped forward
        const v = inkedVar(g, vis, mix(col, "#ffffff", 0.25), HEAD_LIT * 0.9, HEAD_SHADE * 0.9); hatVolume(g, v, ox - 0.36 * W, vy - 0.17 * W, ox + 0.4 * W, vy, "flat", "none");
        for (let k = 0; k < 3; k++) line([[ox - 0.18 * W + k * 0.13 * W, vy - 0.06 * W - k * 0.01 * W], [ox - 0.11 * W + k * 0.13 * W, vy - 0.075 * W - k * 0.01 * W]], 0.018 * W, INK);   // slits
        button(ox + 0.34 * W, vy - 0.06 * W, 0.028 * W, "#e2b84a");   // the gold hinge
      }
      break;
    }
    case "space": {   // an astronaut's glass bubble round the whole head: faint blue glass, ink rim, two white glints, a metal neck ring
      const hc = BALD_GEO.cy + 0.03 * W, rx = 0.62 * W, ry = 0.64 * W;
      g.beginPath(); g.ellipse(cx, hc, rx, ry, 0, 0, 7); g.fillStyle = "rgba(190,225,255,0.22)"; g.fill(); g.lineWidth = HEAD_LIT * 1.2 * INKK; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.ellipse(cx - LS * 0.05 * W, hc - 0.05 * W, rx * 0.86, ry * 0.86, 0, Math.PI * (LS > 0 ? 1.08 : 1.5), Math.PI * (LS > 0 ? 1.5 : 1.92)); g.strokeStyle = "rgba(255,255,255,0.9)"; g.lineWidth = 0.035 * W; g.lineCap = "round"; g.stroke();
      g.beginPath(); g.ellipse(cx, hc, rx * 0.86, ry * 0.86, 0, Math.PI * (LS > 0 ? 0.12 : 0.7), Math.PI * (LS > 0 ? 0.3 : 0.88)); g.strokeStyle = "rgba(255,255,255,0.6)"; g.lineWidth = 0.02 * W; g.stroke();
      const ny2 = hc + ry - 0.1 * W, nr = 0.46 * W; g.beginPath(); g.ellipse(cx, ny2, nr + HEAD_LIT * INKK, 0.07 * W + HEAD_LIT * INKK, 0, 0, 7); g.fillStyle = INK; g.fill();   // a neck ring just under the chin
      const gr2 = linG(g, cx - nr, ny2, cx + nr, ny2); gr2.addColorStop(0, mix(col, "#ffffff", 0.5)); gr2.addColorStop(0.5, col); gr2.addColorStop(1, mul(col, 0.55));
      g.beginPath(); g.ellipse(cx, ny2, nr, 0.07 * W, 0, 0, 7); g.fillStyle = gr2; g.fill();
      break;
    }
    case "crown": {   // a gold band with five points, a jewel on each, sitting on the head top
      const yb = B - 0.12 * W, yt = B - 0.26 * W, rb = 0.32 * W;
      const pts: P[] = [[cx - rb, yb]]; for (let i = 0; i <= 10; i++) { const u = -1 + (2 * i) / 10, up2 = i % 2 === 0 ? 0.22 * W : 0.07 * W; pts.push([cx + u * rb, yt - up2 + 0.12 * W]); }
      pts.push([cx + rb, yb], ...lowerArc(cx, yb, rb, 0.05 * W).reverse().slice(1, -1));
      const c3 = inkedVar(g, pts, shade(yt - 0.22 * W, yb), HEAD_LIT * 0.8, HEAD_SHADE * 0.8); hatVolume(g, c3, cx - rb, yt - 0.12 * W, cx + rb, yb + 0.05 * W, "cyl", "none");
      if (!back) { for (let i = 0; i <= 10; i += 2) { const u = -1 + (2 * i) / 10; button(cx + u * rb * 0.9, yt - 0.08 * W, 0.022 * W, i % 4 ? "#3a7ad9" : "#d63a3a"); } button(cx, yb - 0.05 * W, 0.03 * W, "#d63a3a"); }
      streak(g, litX(cx, [[cx - 0.2 * W, yb - 0.04 * W], [cx + 0.1 * W, yb - 0.03 * W]]), 0.012 * W, 0.7);
      break;
    }
    case "tricorn": {   // a pirate's three-cornered felt hat: wings turned up left and right, a point at the front; a white emblem (accent)
      const cr = ink(dome(cx, B - 0.08 * W, 0.4 * W, 0.3 * W), shade(B - 0.38 * W, B)); hatVolume(g, cr, cx - 0.4 * W, B - 0.38 * W, cx + 0.4 * W, B, "dome", "felt");
      const brim: P[] = [[cx - 0.66 * W, B - 0.3 * W], [cx - 0.5 * W, B - 0.02 * W], [fx, B + 0.08 * W], [cx + 0.5 * W, B - 0.02 * W], [cx + 0.66 * W, B - 0.3 * W], [cx + 0.3 * W, B - 0.14 * W], [fx, B - 0.08 * W], [cx - 0.3 * W, B - 0.14 * W]];
      const b4 = ink(brim, shade(B - 0.3 * W, B + 0.08 * W)); hatVolume(g, b4, cx - 0.66 * W, B - 0.3 * W, cx + 0.66 * W, B + 0.08 * W, "flat", "felt");
      line([[cx - 0.6 * W, B - 0.26 * W], [cx - 0.45 * W, B - 0.03 * W], [fx, B + 0.05 * W]], 0.012 * W, "#d9c27a");   // gold trim
      if (h.accent && !back) { button(fx, B - 0.2 * W, 0.045 * W, h.accent); }
      break;
    }
    case "bandana": {   // a cloth tied over the head, a knot with two tails at the side; dots in the accent colour
      const d = ink(dome(cx, B + 0.02 * W, 0.5 * W, 0.4 * W), shade(B - 0.4 * W, B));
      g.save(); g.clip(d); for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(cx - 0.4 * W + (i % 5) * 0.2 * W + (Math.floor(i / 5) % 2) * 0.1 * W, B - 0.32 * W + Math.floor(i / 5) * 0.12 * W, 0.025 * W, 0, 7); g.fillStyle = acc === mul(col, 0.7) ? "#f6f1e6" : acc; g.fill(); } g.restore();
      hatVolume(g, d, cx - 0.5 * W, B - 0.4 * W, cx + 0.5 * W, B, "dome", "cloth");
      const kx = cx + 0.5 * W; ink(ellPts(kx, B - 0.06 * W, 0.06 * W, 0.05 * W), col); ink([[kx, B - 0.04 * W], [kx + 0.2 * W, B + 0.1 * W], [kx + 0.12 * W, B + 0.14 * W], [kx - 0.02 * W, B]], col); ink([[kx, B - 0.06 * W], [kx + 0.22 * W, B - 0.06 * W], [kx + 0.2 * W, B + 0.02 * W], [kx, B - 0.02 * W]], mul(col, 0.85));
      break;
    }
    case "visor": {
      const band = ink(rrect(cx - 0.5 * W, B - 0.05 * W, cx + 0.5 * W, B + 0.03 * W, 0.03 * W), acc);
      hl(litX(cx, [[cx - 0.44 * W, B - 0.035 * W], [cx + 0.2 * W, B - 0.035 * W]]), 0.008 * W, 0.45); void band;
      if (!back) { const v = crescent(fx, B - 0.01 * W, 0.44 * W, 0.075 * W, 0.06 * W); inkedVar(g, v, "rgba(60,190,110,0.72)", HEAD_LIT * 0.6, HEAD_SHADE * 0.6); hl(litX(fx, arcPts(fx - 0.08 * W, B + 0.03 * W, 0.22 * W, 0.02 * W)), 0.012 * W, 0.5); }
      break;
    }
  }
  // the hat throws a soft shadow onto the forehead just under it (kept inside the head)
  if (!back && h.kind !== "visor" && h.kind !== "knight" && h.kind !== "space") { g.save(); g.beginPath(); g.ellipse(0, BALD_GEO.cy, 0.48 * W, 0.47 * W, 0, 0, Math.PI * 2); g.clip();
    const yb = (h.kind === "bowler" ? RY - 0.84 * W : h.kind === "tophat" ? RY - 0.8 * W : h.kind === "beret" || h.kind === "crown" ? B - 0.12 * W : B) + 0.04 * W;
    const gr = linG(g, 0, yb, 0, yb + 0.1 * W); gr.addColorStop(0, "rgba(70,40,80,0.16)"); gr.addColorStop(1, "rgba(70,40,80,0)"); g.fillStyle = gr; g.fillRect(-W, yb, 2 * W, 0.1 * W); g.restore(); }
};
// ---- props held in the hand (research P072/P176; grips read off the originals, study/props/grips.jpg + holds.jpg).
// Drawn in the figure style: ink outline, painted 2-tone shading. Sizes (in head widths W) from hand-held specimens:
// Kyle's scratch ticket 0.32 x 0.51 W, the Vault Buster ticket held at the chin 0.37 x 0.70 W, dynamite 0.57 x 0.12 W,
// a newspaper held in two hands 1.37 W wide, a desk box 1.1 W wide. (The 0.94-head median of P176 includes table-top
// things like a piggy bank; small things in the hand are half to three quarters of a head.)
// Grips seen in the originals:
//   "front": flat things (tickets, phone, cash, wallet, card, camera) are held up in front of the chest or chin, upright,
//            and drawn OVER the hand: the hand ball hides behind the lower outer corner, the thing reaches inward/up.
//   "fist":  things with a handle or a stick (magnifier, mug handle, dynamite, tools) pass through the fist: the hand
//            ball is drawn over the handle and the handle sticks out on both sides.
//   "both":  big flat things (clipboard, newspaper, box) are held with both hands at their lower sides, in front.
export type PropKind = "ticket" | "clipboard" | "phone" | "mug" | "takeaway" | "magnifier" | "wallet" | "camera" | "money" | "dynamite" | "newspaper" | "box" | "umbrella" | "umbrellaOpen";
export const PROP_GRIP: Record<PropKind, "front" | "fist" | "both"> = {
  ticket: "front", phone: "front", money: "front", wallet: "front", camera: "front",
  takeaway: "fist", mug: "fist", magnifier: "fist", dynamite: "fist", clipboard: "both", newspaper: "both", box: "both",
  umbrella: "fist", umbrellaOpen: "fist",
};
/** where the hand(s) go to show or carry a prop: in front of the chest, the item rising to the chin */
export const propHands = (kind: PropKind, s: 1 | -1 = 1): { handL?: P; handR?: P } => {
  const grip = PROP_GRIP[kind];
  if (grip === "both") { const y = CHIN + (kind === "box" ? 0.72 : kind === "newspaper" ? 1.05 : 0.82) * W, x = (kind === "newspaper" ? 0.52 : kind === "box" ? 0.5 : 0.3) * W; return { handL: [-x, y], handR: [x, y] }; }
  if (kind === "umbrellaOpen") return s > 0 ? { handR: [0.42 * W, CHIN + 0.35 * W] } : { handL: [-0.42 * W, CHIN + 0.35 * W] };   // held up beside the head
  if (kind === "umbrella") return s > 0 ? { handR: [0.5 * W, CHIN + 0.62 * W] } : { handL: [-0.5 * W, CHIN + 0.62 * W] };   // carried by the hook, tip down
  const h: P = grip === "front" ? [s * 0.3 * W, CHIN + 0.55 * W] : [s * 0.55 * W, CHIN + 0.72 * W];   // chest height: the item rises to the chin
  return s > 0 ? { handR: h } : { handL: h };
};
const drawProp = (g: CanvasRenderingContext2D, pr: NonNullable<Pose["prop"]>, at: P, s: number) => {
  const ang = ((pr.angle ?? (PROP_GRIP[pr.kind] === "both" ? 0 : -5 * s)) * Math.PI) / 180, L = HEAD_LIT * 0.55 * INKK, D = HEAD_SHADE * 0.55 * INKK;
  g.save(); g.translate(at[0], at[1]); if (pr.size) g.scale(pr.size, pr.size); g.rotate(ang);
  const paint = (c0: string, w = 0.5) => { const gr = linG(g, -w * W, -w * W, w * W, w * W); gr.addColorStop(0, mix(c0, "#ffffff", 0.2)); gr.addColorStop(0.5, c0); gr.addColorStop(1, mul(c0, 0.74)); return gr; };
  // a box in W units; for "front" grips x runs inward (toward the body centre) from the hand: ix(x) flips with the hand
  const ix = (x: number) => -s * x * W;
  const box = (x0: number, y0: number, x1: number, y1: number, r: number, fill: Fill, k = 1) =>
    inkedVar(g, rrect(Math.min(ix(x0), ix(x1)), y0 * W, Math.max(ix(x0), ix(x1)), y1 * W, r * W), fill, L * k, D * k);
  const line = (x0: number, y0: number, x1: number, y1: number, w: number, c0: string) => { g.beginPath(); g.moveTo(ix(x0), y0 * W); g.lineTo(ix(x1), y1 * W); g.lineWidth = w * W; g.strokeStyle = c0; g.lineCap = "round"; g.stroke(); };
  const ell = (x: number, y: number, rx: number, ry: number, fill: Fill, k = 1) => inkedVar(g, ellPts(ix(x), y * W, rx * W, ry * W), fill, L * k, D * k);
  switch (pr.kind) {
    case "takeaway": {
      // The grip is on the near edge of the cardboard sleeve.
      const cn: P[] = [[ix(.025),-.19*W],[ix(-.25),-.19*W],[ix(-.225),.19*W],[ix(-.005),.19*W]];
      // extra points beside each corner keep the smoothed outline a straight tapered cup, not a barrel
      inkedVar(g, cn.flatMap((a, i): P[] => { const b = cn[(i + 1) % 4]; return [.06, .35, .65, .94].map((u): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }),paint("#f6e9cb",.23),L,D);
      box(-.244,-.067,.018,.071,.006,paint(pr.color ?? "#97583c",.18),.65);
      box(-.273,-.218,.044,-.166,.013,"#463139",.72);
      break;
    }
    // ---- front grips: the hand is at (0,0), behind the lower outer corner
    case "umbrella": case "umbrellaOpen": {   // our story umbrella: mustard yellow, one red band, a wooden J handle, a paper price tag
      const Y = pr.color ?? "#f2c230", R = "#d2463a", WOOD = "#8a5530", open = pr.kind === "umbrellaOpen";
      const J = (dir: number) => { g.beginPath(); g.moveTo(0, -0.04 * W * dir); g.lineTo(0, 0.1 * W * dir); g.arc(-s * 0.07 * W, 0.1 * W * dir, 0.07 * W, 0, Math.PI * (dir > 0 ? 1 : -1), dir < 0); g.lineWidth = 0.05 * W; g.strokeStyle = INK; g.lineCap = "round"; g.stroke(); g.lineWidth = 0.03 * W; g.strokeStyle = WOOD; g.stroke(); };
      const tag = (x: number, y: number) => {   // the tag hangs on a string from the handle
        g.beginPath(); g.moveTo(0, 0.02 * W); g.quadraticCurveTo(x * 0.5, y * 0.4, x, y - 0.06 * W); g.lineWidth = 0.008 * W; g.strokeStyle = "#7a6a58"; g.stroke();
        g.save(); g.translate(x, y); g.rotate(0.25 * s); inkedVar(g, rrect(-0.06 * W, -0.06 * W, 0.06 * W, 0.1 * W, 0.012 * W), "#f6efdc", L * 0.6, D * 0.6);
        g.fillStyle = "#c9433a"; g.font = `bold ${(0.04 * W).toFixed(0)}px sans-serif`; g.textAlign = "center"; g.fillText("$9", 0, 0.03 * W); g.restore();
      };
      if (!open) {   // closed: carried by the hook, the furled canopy hanging tip down
        J(-1);
        const cp: P[] = [[-0.06 * W, 0.04 * W], [0.06 * W, 0.04 * W], [0.075 * W, 0.2 * W], [0.04 * W, 0.95 * W], [0, 1.08 * W], [-0.04 * W, 0.95 * W], [-0.075 * W, 0.2 * W]];
        const body = inkedVar(g, cp, paint(Y, 0.15), L, D);
        g.save(); g.clip(body); g.fillStyle = R; g.fillRect(-0.1 * W, 0.62 * W, 0.2 * W, 0.08 * W);
        for (const k of [-0.025, 0.02]) { g.beginPath(); g.moveTo(k * W, 0.06 * W); g.quadraticCurveTo(k * 1.6 * W, 0.5 * W, k * 0.3 * W, 1.0 * W); g.strokeStyle = mul(Y, 0.72); g.lineWidth = 0.008 * W; g.stroke(); }   // folds
        g.restore();
        inkedVar(g, rrect(-0.085 * W, 0.3 * W, 0.085 * W, 0.36 * W, 0.02 * W), mul(Y, 0.85), L * 0.6, D * 0.6);   // the strap
        ell(0, 0.33, 0.018, 0.018, "#e8e2d2", 0.5);
        line(0, 1.06, 0, 1.16, 0.018, "#4a4440");   // the ferrule
        tag(s * 0.14 * W, 0.16 * W);
      } else {   // open: the hand low on the shaft, the canopy above the head
        // the hand sits beside the chest, so the shaft leans in and is long enough that the hem clears the head top
        const top = -1.9 * W, rx = 0.82 * W, ry = 0.42 * W, n = 8, ox = -s * 0.38 * W;
        g.beginPath(); g.moveTo(0, 0.05 * W); g.lineTo(ox, top + 0.05 * W); g.lineWidth = 0.026 * W; g.strokeStyle = "#3a3436"; g.lineCap = "round"; g.stroke(); J(1);
        g.translate(ox, 0);
        const edge: P[] = [];
        for (let i = 0; i <= n; i++) { const a0 = Math.PI + (Math.PI * i) / n, x = rx * Math.cos(a0); edge.push([x, top + ry]); }
        const cn: P[] = []; for (let i = 0; i <= 40; i++) { const a0 = Math.PI + (Math.PI * i) / 40; cn.push([rx * Math.cos(a0), top + ry + ry * Math.sin(a0)]); }
        for (let i = n; i > 0; i--) { const xa = edge[i][0], xb = edge[i - 1][0]; const xm = (xa + xb) / 2; cn.push([xm, top + ry - 0.06 * W]); cn.push([xb, top + ry]); }   // scalloped hem between ribs
        const can = inkedVar(g, cn, paint(Y, 0.8), L, D);
        g.save(); g.clip(can);
        g.fillStyle = R; g.beginPath(); g.ellipse(0, top + ry, rx * 1.02, ry * 0.55, 0, Math.PI, 0); g.ellipse(0, top + ry, rx * 0.86, ry * 0.34, 0, 0, Math.PI, true); g.fill();   // the red band near the hem
        for (let i = 1; i < n; i++) { const x = edge[i][0]; g.beginPath(); g.moveTo(0, top); g.quadraticCurveTo(x * 0.55, top + ry * 0.1, x, top + ry); g.strokeStyle = mul(Y, 0.62); g.lineWidth = 0.01 * W; g.stroke(); }   // ribs
        const sh = radG(g, -0.3 * W, top + 0.12 * W, 0.02 * W, 0, top + 0.3 * W, rx); sh.addColorStop(0, "rgba(255,255,255,0.45)"); sh.addColorStop(0.45, "rgba(255,255,255,0)"); sh.addColorStop(1, "rgba(80,40,10,0.25)");
        g.fillStyle = sh; g.fillRect(-rx, top - 0.1 * W, 2 * rx, ry * 1.4);
        g.restore();
        ell(0, top / W - 0.03, 0.03, 0.04, "#3a3436", 0.6);   // the finial
        for (let i = 0; i <= n; i++) ell(edge[i][0] / W, (top + ry) / W + 0.01, 0.012, 0.012, "#3a3436", 0.4);   // rib tips
      }
      break;
    }
    case "ticket": {   // 0.34 x 0.56
      const c0 = pr.color ?? "#3f8fe0"; box(-0.06, -0.48, 0.28, 0.08, 0.02, paint(c0));
      box(-0.02, -0.44, 0.24, -0.3, 0.015, "#ffd84a", 0.6);
      for (let i = 0; i < 3; i++) line(0.0, -0.22 + i * 0.07, 0.22, -0.22 + i * 0.07, 0.016, "rgba(255,255,255,0.85)");
      break;
    }
    case "phone": {   // 0.24 x 0.44
      box(-0.05, -0.38, 0.19, 0.06, 0.04, paint(pr.color ?? "#2c2c34"));
      box(-0.015, -0.33, 0.155, 0.0, 0.015, "#9fd3f4", 0.5);
      break;
    }
    case "money": {   // a fan of three notes, 0.5 x 0.24
      for (let i = 2; i >= 0; i--) { g.save(); g.rotate(-s * i * 0.12); box(-0.05, -0.2, 0.45, 0.04, 0.015, paint(pr.color ?? "#7cc37a"), 0.8); ell(0.2, -0.08, 0.055, 0.055, "#a8dca6", 0.5); g.restore(); }
      break;
    }
    case "wallet": {   // 0.4 x 0.28, held by its outer end
      box(-0.06, -0.22, 0.34, 0.06, 0.04, paint(pr.color ?? "#7a4a2a"));
      line(0.14, -0.22, 0.14, 0.06, 0.016, INK);
      break;
    }
    case "camera": {   // 0.48 x 0.32
      box(-0.06, -0.26, 0.42, 0.06, 0.05, paint(pr.color ?? "#3a3a42"));
      box(0.0, -0.32, 0.12, -0.25, 0.015, "#2a2a30", 0.6);
      ell(0.2, -0.1, 0.11, 0.11, "#1c1c22"); ell(0.2, -0.1, 0.05, 0.05, "#6fa8d8", 0.5);
      break;
    }
    // ---- fist grips: the handle passes through the hand at (0,0); drawn before the hand ball
    case "mug": {   // body 0.34 x 0.4 beside the fist, the handle in the fist
      const bx = 0.13;
      inkedVar(g, ellPts(ix(0.07), -0.04 * W, 0.08 * W, 0.11 * W), "rgba(0,0,0,0)", L, D);   // handle ring between fist and mug
      box(bx, -0.24, bx + 0.34, 0.16, 0.05, paint(pr.color ?? "#f2b33d"));
      box(bx - 0.015, -0.3, bx + 0.355, -0.18, 0.06, "#fbf4e2", 0.7);   // foam
      break;
    }
    case "magnifier": {   // handle 0.3 through the fist, ring r 0.19 above
      line(0, 0.1, 0, -0.26, 0.075, INK); line(0, 0.08, 0, -0.24, 0.045, "#8a5228");
      ell(0, -0.44, 0.19, 0.19, paint("#e3b54a", 0.25)); ell(0, -0.44, 0.145, 0.145, "rgba(215,238,250,0.85)", 0.5);
      line(0.07, -0.52, 0.02, -0.56, 0.02, "rgba(255,255,255,0.9)");
      break;
    }
    case "dynamite": {   // a red stick 0.57 x 0.12 across the fist, fuse at the far end
      g.rotate(s * 0.35);
      box(-0.2, -0.06, 0.37, 0.06, 0.03, paint("#c8322c", 0.3));
      box(0.27, -0.065, 0.33, 0.065, 0.01, "#e9d7a8", 0.5);
      line(0.37, 0, 0.46, -0.06, 0.02, "#ece6da");
      break;
    }
    // ---- two hands: (0,0) is the midpoint of the hands; the thing is drawn over both
    case "clipboard": {   // 0.6 x 0.8
      box(-0.3, -0.72, 0.3, 0.1, 0.035, paint(pr.color ?? "#b07a45"));
      box(-0.24, -0.62, 0.24, 0.04, 0.01, "#f8f6f0", 0.6);
      box(-0.09, -0.77, 0.09, -0.64, 0.02, paint("#b8bcc4", 0.1), 0.6);
      for (let i = 0; i < 5; i++) line(-0.18, -0.5 + i * 0.1, 0.18, -0.5 + i * 0.1, 0.014, "#9aa2b0");
      break;
    }
    case "newspaper": {   // 1.3 x 1.5, held open
      box(-0.66, -1.2, 0.66, 0.16, 0.01, paint("#efe8d6", 0.7));
      for (let i = 0; i < 2; i++) box(-0.54, -1.08 + i * 0.13, 0.54, -0.99 + i * 0.13, 0.005, "#3a3330", 0.3);
      box(-0.25, -0.74, 0.25, -0.29, 0.01, "#cfc6b0", 0.5);
      for (let i = 0; i < 6; i++) { line(-0.54, -0.19 + i * 0.06, -0.08, -0.19 + i * 0.06, 0.012, "#9d958a"); line(0.08, -0.19 + i * 0.06, 0.54, -0.19 + i * 0.06, 0.012, "#9d958a"); }
      break;
    }
    case "box": {   // a cardboard box 1.1 x 0.7 carried in front
      box(-0.55, -0.62, 0.55, 0.1, 0.02, paint(pr.color ?? "#c99a5b", 0.6));
      line(-0.55, -0.48, 0.55, -0.48, 0.02, INK);
      break;
    }
  }
  g.restore();
};/** a prop drawn on its own (dropped, thrown, lying on a table): origin at its grip / hands point, units as the figure */
export const drawLooseProp = (g: CanvasRenderingContext2D, pr: { kind: PropKind; color?: string; angle?: number }) => { INKK = 1; setLight(); drawProp(g, { hand: 0, ...pr }, [0, 0], 1); };
/** figure dimensions in drawing units (1 unit = SU metres): head width, chin and head-centre heights (y up is negative) */
export const RICK_DIMS = { W, HH, CHIN, HEAD_CY };
/** research P093: a shocked, angry or straining figure vibrates in place by a few pixels per frame (2-4 px on a ~450 px
 *  head, V09) while the pose holds. k 0..1 scales it; a new random offset every frame. */
export const shakeAt = (f: number, k = 1): P => {
  const h = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) - 0.5; };
  const a = 0.0075 * W * 2 * k; return [a * h(f), a * 0.6 * h(f + 71.3)];
};
/** blink (research P080): the eyes shut for 1-3 frames (here 2), sparsely: every 2-5 s depending on the character;
 *  long blink-free holds are normal. Face swaps are single-frame cuts (P077); an extra frame index can still be blinked. */
export const blink4 = (f: number, seed: number, extra: number[] = []) => {
  const period = 60 + ((seed * 37) % 90), k = (f + seed * 13) % period;
  let v = k < 2 ? 1 : 0;
  for (const e of extra) if (f === e) v = 1;
  return v;
};
/** idle hold (research P081): between actions the figure is near-static with a slight sway and a head tilt of a few
 *  degrees, not frozen; a slow drift with a per-character phase, add it to a standing pose */
export const idle = (f: number, seed: number) => {
  const a = (f / 30) * Math.PI * 2;
  const sw = Math.sin(a / (2.6 + (seed % 5) * 0.2) + seed);   // one sway: head and body tip together
  return { headTilt: 1.2 * sw, lean: 0.7 * sw, bob: 0.006 * W * Math.sin(a / 2.2 + seed) };
};

// ---------------- the card in the 3D set ----------------
export const SU = 1.75 / 1010;         // metres per unit: the figure (to the head top) is ~1.75 m
const CW = 1000, CH = 1260, SOLE = 1220;
/** how a figure meets the ground (research P071/P178, 60 judged shots): none 62 %, soft cast shadow 25 %, contact pool
 *  13 %, a hard silhouette now and then. Drawn in 72 % of sunlit exteriors, 23 % of bright interiors, 2 of 16 dark
 *  interiors and no night exterior. Set objects keep their own shadows even when the figure has none. */
export type ShadowMode = "none" | "pool" | "cast" | "hard";
export type LightKind = "sun" | "interior" | "dark" | "night";
/** the reference's usual treatment for a light state; pass your own per shot to vary it as the originals do */
export const shadowFor = (light: LightKind): ShadowMode => (light === "sun" ? "cast" : "none");
let blobTex: THREE.CanvasTexture | undefined;
export class RickCard {
  shadow: ShadowMode = "none";
  /** none: floats on the set; pool: a soft blue-dark patch under the feet only; cast: the silhouette from the key light
   *  (soft, plus a faint pool); hard: the silhouette only (the scene light's shadow edge decides how hard it reads) */
  setShadow(mode: ShadowMode, pool = "#24294a") {
    this.shadow = mode;
    this.mesh.castShadow = mode === "cast" || mode === "hard";
    const m = this.blob.material as THREE.MeshBasicMaterial; m.color.set(pool);
    this.blob.visible = mode === "pool" || mode === "cast"; m.opacity = mode === "pool" ? 0.38 : 0.16;
    return this;
  }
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
      const r = radG(g, 32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.55, "rgba(0,0,0,0.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
    }
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.26), new THREE.MeshBasicMaterial({ color: "#2a1c30", alphaMap: blobTex, transparent: true, opacity: 0.4, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.006;
    this.group.add(this.mesh, this.blob);
    this.setShadow("none");
  }
  inkK = 1;
  /** line weight from the figure's size on screen (research P070, and 57 reference heads: ink px ~ head px ^ 0.72):
   *  a small, distant figure keeps relatively thicker lines, a close-up relatively thinner ones; 1 at a 450 px head */
  autoInk(cam: THREE.PerspectiveCamera, viewH: number) {
    const head = new THREE.Vector3(); this.mesh.getWorldPosition(head); head.y += (-HEAD_CY) * SU;
    const d = Math.max(0.1, head.distanceTo(cam.position)), px = (W * SU * viewH) / (2 * d * Math.tan(((cam.fov / 2) * Math.PI) / 180));
    this.inkK = clamp((px / 450) ** (0.72 - 1), 0.75, 1.8);
    return px;
  }
  draw(lk: Look, po: Pose) {
    const g = this.cv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    g.setTransform(this.res, 0, 0, this.res, (CW / 2) * this.res, SOLE * this.res);
    drawRick(g, lk, po, this.inkK);
    const t = po.tint;
    if (t && t.k > 0 && (t.kind === "fire" || t.kind === "grey")) {   // whole-figure states: tint every drawn pixel
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (t.kind === "grey") {   // redraw the figure through a greyscale filter (keeps its own alpha)
        const tmp = document.createElement("canvas"); tmp.width = this.cv.width; tmp.height = this.cv.height; tmp.getContext("2d")!.drawImage(this.cv, 0, 0);
        g.clearRect(0, 0, this.cv.width, this.cv.height); g.filter = `grayscale(${Math.min(1, t.k)})`; g.drawImage(tmp, 0, 0); g.filter = "none";
      } else { g.globalCompositeOperation = "source-atop"; g.fillStyle = `rgba(255,140,60,${0.3 * Math.min(1, t.k)})`; g.fillRect(0, 0, this.cv.width, this.cv.height); g.globalCompositeOperation = "source-over"; }
    }
    this.tex.needsUpdate = true;
  }
  /** stand at (x, z) turned to the camera */
  place(x: number, z: number, cam: THREE.Vector3, visible = true) {
    this.group.visible = visible; this.group.position.set(x, 0, z);
    this.mesh.rotation.y = Math.atan2(cam.x - x, cam.z - z);
  }
}
