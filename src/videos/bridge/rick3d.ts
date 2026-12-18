// Rick-style 3D character (engine piece). Built from the measured reference anatomy (D:\Ricks Clips\study\anatomy_report.md):
// a real 3D body, not a card. Sphere head (H/W 0.95) with the face painted on it (features wrap round the head when it
// turns), a bean torso hanging under the head (no neck), long thin ink-plum stilt legs and arms on a 2-bone IK rig, ink
// ball hands, short out-turned ink feet, a hair shell cap, and an inverted-hull plum outline that is thin on the lit side
// and thick on the shade side. Everything sits on the NOINK layer (it carries its own outline).
// Units: W = head width (outline included). Adult W = 0.5 m -> 3.1 head heights = 1.47 m tall.
import * as THREE from "three";
import { NOINK } from "./ink";
import { SHADE_FILL } from "./look3d";

export const INK3 = "#261922";
export type V3 = [number, number, number];
export type Face = "deadpan" | "dots" | "smug" | "shock" | "worried" | "closed" | "happy" | "grin" | "gritted" | "frown" | "talk" | "angry" | "sad" | "smile";
export type HairStyle = "short" | "side" | "bun" | "bob" | "bald" | "curl";
export type TopStyle = "plain" | "shirt" | "suit" | "stripes" | "vest" | "zip";
export type Look = {
  skin?: string; hair?: string; hairStyle?: HairStyle; top: string; topStyle?: TopStyle; accent?: string; tie?: string;
  buttons?: number; badge?: string; glasses?: "round" | "cat"; moustache?: boolean; W?: number;
};
/** a pose in body space: x = screen-right when the character faces the camera (+z), y up, z forward; metres */
export type Pose = {
  x: number; z: number; yaw: number;           // ground position and body facing (0 = toward +z)
  bob?: number; lean?: number; tip?: number;    // body: up/down (m), sideways roll (rad, + leans to screen-right), forward pitch (rad)
  twist?: number;                               // torso turn on the hips (rad)
  head?: { yaw?: number; pitch?: number; roll?: number; squash?: number };
  hand?: { L?: V3 | null; R?: V3 | null };      // hand targets (body space); null/undefined = hang
  foot?: { L?: V3; R?: V3; Lyaw?: number; Ryaw?: number };   // sole targets (body space); default = standing
  face?: Face; blink?: number; brow?: [number, number]; look?: [number, number];   // look: pupil offset x/y in W
};

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------- materials ----------------
/** two-tone lit material (same shadow fill as the world), + emissive lift, optional soft rim (round) and gloss */
const toonMat = (o: THREE.MeshLambertMaterialParameters, look: { round?: number; gloss?: number; lift?: number } = {}) => {
  const m = new THREE.MeshLambertMaterial(o);
  const uRound = { value: look.round ?? 0 }, uGloss = { value: look.gloss ?? 0 }, uLift = { value: look.lift ?? 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShadeFill = SHADE_FILL; sh.uniforms.uRound = uRound; sh.uniforms.uGloss = uGloss; sh.uniforms.uLift = uLift;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uShadeFill;\nuniform float uRound;\nuniform float uGloss;\nuniform float uLift;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
  reflectedLight.indirectDiffuse = diffuseColor.rgb * mix(uShadeFill, vec3(1.0), uLift);
  {
    vec3 nV = normalize(normal), vV = normalize(vViewPosition);
    float ndv = clamp(dot(nV, vV), 0.0, 1.0);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * uRound * 0.55 * smoothstep(0.55, 0.0, ndv);
    vec3 L = normalize(vec3(-0.45, 0.75, 0.5));
    float sp = pow(max(dot(reflect(-L, nV), vV), 0.0), 14.0);
    reflectedLight.directSpecular += vec3(1.0, 0.97, 0.94) * uGloss * 0.5 * smoothstep(0.2, 0.8, sp);
  }`);
  };
  m.customProgramCacheKey = () => "rick3d";
  return m;
};
const inkHull = () => new THREE.MeshBasicMaterial({ color: INK3, side: THREE.BackSide });

// ---------------- painted head (equirect face decal) ----------------
const CW = 2048, CH = 1024;
/** front-plane point (x right, y down, in W from the head centre; head is 1 W wide, 0.95 W tall) -> canvas px */
const toCanvas = (x: number, y: number): [number, number] => {
  const X = clamp(x / 0.5, -0.999, 0.999), Y = clamp(-y / 0.475, -0.999, 0.999), Z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
  const th = Math.acos(Y), ph = Math.atan2(Z, -X);
  return [(ph / (Math.PI * 2)) * CW, (th / Math.PI) * CH];
};
const EYE_Y = -0.01, BROW_Y = -0.2, MOUTH_Y = 0.2, EYE_DX = 0.135;
class FacePainter {
  cv = document.createElement("canvas"); tex: THREE.CanvasTexture; key = "";
  constructor(public skin: string, public lk: Look) {
    this.cv.width = CW; this.cv.height = CH;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
  }
  private g() { return this.cv.getContext("2d")!; }
  /** fill or stroke a polygon given in front-plane W units */
  private poly(pts: [number, number][], fill?: string, stroke?: string, lw = 0) {
    const g = this.g(); g.beginPath();
    pts.forEach(([x, y], i) => { const [cx, cy] = toCanvas(x, y); if (i) g.lineTo(cx, cy); else g.moveTo(cx, cy); });
    if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
    if (stroke) { g.lineWidth = lw * CW / Math.PI / 2 * 2; g.strokeStyle = stroke; g.lineJoin = "round"; g.lineCap = "round"; g.stroke(); }
  }
  private ellipse(cx: number, cy: number, rx: number, ry: number, fill?: string, stroke?: string, lw = 0, a0 = 0, a1 = Math.PI * 2) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * (i / 40); pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    this.poly(pts, fill, stroke, lw);
  }
  private line(pts: [number, number][], lw: number, col = INK3) { this.poly(pts, undefined, col, lw); }
  /** a tapered brow: thick in the middle, pointed ends; tilt + = outer end up */
  private brow(cx: number, cy: number, side: number, raise: number, tilt: number) {
    const L = 0.165, T = 0.04, pts: [number, number][] = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16, x = cx + side * (u - 0.5) * L, y = cy - raise - tilt * (u - 0.5) * L * 1.2 - 0.012 * Math.sin(u * Math.PI); pts.push([x, y - T * 0.5 * Math.sin(u * Math.PI)]); }
    for (let i = 16; i >= 0; i--) { const u = i / 16, x = cx + side * (u - 0.5) * L, y = cy - raise - tilt * (u - 0.5) * L * 1.2 - 0.012 * Math.sin(u * Math.PI); pts.push([x, y + T * 0.5 * Math.sin(u * Math.PI)]); }
    this.poly(pts, INK3);
  }
  draw(face: Face, blink: number, brow: [number, number], look: [number, number]) {
    const k = `${face}|${Math.round(blink * 4)}|${brow.map((b) => b.toFixed(2))}|${look.map((b) => b.toFixed(2))}`;
    if (k === this.key) return; this.key = k;
    const g = this.g(); g.fillStyle = this.skin; g.fillRect(0, 0, CW, CH);
    const [lx, ly] = look, shut = blink > 0.6, half = blink > 0.2 && !shut;
    // ---- brows
    const browPose: Record<Face, [number, number]> = {   // [raise, tilt]
      deadpan: [0, -0.15], dots: [0.01, 0], smug: [0, -0.1], shock: [0.05, -0.55], worried: [0.03, -0.55], closed: [0, 0], happy: [0.02, 0.1],
      grin: [0.02, 0.1], gritted: [-0.01, 0.6], frown: [-0.005, 0.35], talk: [0.01, 0], angry: [-0.015, 0.8], sad: [0.02, -0.6], smile: [0.01, 0.05],
    };
    const [br, bt] = browPose[face];
    for (const s of [-1, 1]) this.brow(s * EYE_DX, BROW_Y, s, br + (s < 0 ? brow[0] : brow[1]), bt);
    // ---- eyes
    for (const s of [-1, 1]) {
      const ex = s * EYE_DX, ey = EYE_Y;
      if (shut || face === "closed") { this.line([[ex - 0.08, ey + 0.01], [ex + 0.08, ey + 0.01]], 0.03); continue; }
      if (face === "happy" || face === "grin") { this.line(Array.from({ length: 13 }, (_, i) => { const a = Math.PI + (i / 12) * Math.PI; return [ex + 0.065 * Math.cos(a), ey + 0.02 + 0.055 * Math.sin(a)] as [number, number]; }), 0.03); continue; }
      if (face === "shock" || face === "worried") {
        const r = face === "shock" ? 0.115 : 0.095;
        this.ellipse(ex, ey, r, r * 1.02, "#fbfaf7", INK3, 0.026);
        this.ellipse(ex + lx * 0.04, ey + ly * 0.04, 0.02, 0.022, INK3);
        continue;
      }
      if (face === "dots" || face === "talk" || face === "smile") { this.ellipse(ex + lx * 0.02, ey + ly * 0.02, 0.043, half ? 0.03 : 0.06, INK3); continue; }
      // lidded half-disc eyes (deadpan, smug, frown, angry, sad, gritted): flat lid + dark half disc under it
      const w = face === "smug" ? 0.075 : 0.05, lid = ey - (half ? -0.01 : 0.0) + (face === "smug" ? 0.01 : 0);
      const tilt = face === "angry" || face === "gritted" ? -s * 0.03 : face === "sad" ? s * 0.03 : 0;
      this.ellipse(ex + lx * 0.02, lid + (half ? 0.015 : 0), w, half ? 0.03 : 0.045, INK3, undefined, 0, 0, Math.PI);
      this.line([[ex - 0.0875, lid + tilt], [ex + 0.0875, lid - tilt]], 0.024);
    }
    // ---- mouth
    const my = MOUTH_Y, mx = face === "smug" ? 0.04 : 0;
    switch (face) {
      case "grin": {
        const pts: [number, number][] = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI; pts.push([0.215 * Math.cos(a), my - 0.02 + 0.13 * Math.sin(a)]); }
        this.poly(pts, "#3a1a22", INK3, 0.022);
        this.poly([[-0.2, my - 0.02], [0.2, my - 0.02], [0.17, my + 0.04], [-0.17, my + 0.04]], "#fbfaf7");
        for (let i = -3; i <= 3; i++) this.line([[i * 0.05, my - 0.02], [i * 0.05, my + 0.035]], 0.008);
        this.poly(pts, undefined, INK3, 0.022); break;
      }
      case "gritted": {
        this.poly([[-0.15, my - 0.05], [0.15, my - 0.05], [0.15, my + 0.05], [-0.15, my + 0.05]], "#fbfaf7", INK3, 0.022);
        this.line([[-0.15, my], [0.15, my]], 0.01); for (let i = -2; i <= 2; i++) this.line([[i * 0.05, my - 0.05], [i * 0.05, my + 0.05]], 0.009); break;
      }
      case "shock": case "worried": {
        const pts: [number, number][] = []; for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push([-0.145 + 0.29 * u, my + 0.012 * Math.sin(u * Math.PI * 4)]); }
        this.line(pts, 0.022); break;
      }
      case "talk": { this.ellipse(0, my + 0.01, 0.13, 0.05, "#3a1a22", INK3, 0.02); this.ellipse(0, my + 0.04, 0.06, 0.018, "#c8505a"); break; }
      case "happy": case "smile": {
        const pts: [number, number][] = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; pts.push([0.09 * Math.cos(a), my - 0.01 + 0.045 * Math.sin(a)]); }
        this.line(pts, 0.022); break;
      }
      case "smug": {
        const pts: [number, number][] = []; for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push([mx - 0.06 + 0.12 * u, my + 0.015 * Math.sin(u * Math.PI) - 0.02 * u]); }
        this.line(pts, 0.022); break;
      }
      case "frown": case "sad": case "angry": {
        const pts: [number, number][] = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; pts.push([0.06 * Math.cos(a), my + 0.02 - 0.03 * Math.sin(a)]); }
        this.line(pts, 0.022); break;
      }
      default: this.line([[-0.06, my], [0.06, my]], 0.022);
    }
    // ---- extras
    if (this.lk.moustache) this.ellipse(0, my - 0.06, 0.1, 0.03, INK3);
    if (this.lk.glasses) for (const s of [-1, 1]) {
      if (this.lk.glasses === "round") this.ellipse(s * EYE_DX, EYE_Y, 0.09, 0.08, undefined, INK3, 0.018);
      else this.poly([[s * EYE_DX - s * 0.09, EYE_Y - 0.055], [s * EYE_DX + s * 0.13, EYE_Y - 0.11], [s * EYE_DX + s * 0.1, EYE_Y + 0.03], [s * EYE_DX + s * 0.02, EYE_Y + 0.07], [s * EYE_DX - s * 0.08, EYE_Y + 0.05]], undefined, INK3, 0.028);
    }
    this.tex.needsUpdate = true;
  }
}

// ---------------- geometry ----------------
/** hair shell: a cap slightly bigger than the head, cut at f(az) head-heights from the top (front 0.27, side 0.42, back 0.65) */
const hairGeo = (style: HairStyle) => {
  const NA = 72, NT = 22, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const f = (a: number) => {
    let v = 0.44 - 0.19 * Math.cos(a) + 0.02 * Math.cos(2 * a);
    if (style === "side") v += 0.05 * Math.sin(a) * (Math.cos(a) > 0 ? 1 : 0.3) - 0.02;
    if (style === "bob") v = 0.3 + 0.38 * (1 - Math.cos(a)) / 2 + 0.25 * Math.abs(Math.sin(a));
    if (style === "bun") v += 0.01;
    return clamp(v, 0.05, 0.92);
  };
  for (let i = 0; i <= NA; i++) {
    const a = (i / NA) * Math.PI * 2, tmax = Math.acos(clamp(1 - 2 * f(a), -0.999, 0.999));
    for (let j = 0; j <= NT; j++) {
      const th = (j / NT) * tmax, ripple = style === "curl" ? 1 + 0.03 * Math.sin(a * 9) * (j / NT) : 1;
      pos.push(Math.sin(th) * Math.sin(a) * ripple, Math.cos(th), Math.sin(th) * Math.cos(a) * ripple); uv.push(i / NA, 1 - j / NT);
    }
  }
  for (let i = 0; i < NA; i++) for (let j = 0; j < NT; j++) { const k = i * (NT + 1) + j, q = k + NT + 1; idx.push(k, q, k + 1, k + 1, q, q + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  geo.computeVertexNormals(); return geo;
};
const hairTex = (col: string) => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = col; g.fillRect(0, 0, 512, 256);
  const dark = new THREE.Color(col).multiplyScalar(0.6).getStyle(), light = new THREE.Color(col).lerp(new THREE.Color("#ffffff"), 0.35).getStyle();
  g.strokeStyle = dark; g.lineWidth = 5; for (let i = 0; i < 46; i++) { const x = (i * 7.3) % 512; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 6, 120, x + 2, 256); g.stroke(); }
  g.strokeStyle = light; g.globalAlpha = 0.5; g.lineWidth = 3; for (let i = 0; i < 30; i++) { const x = (i * 17.1 + 5) % 512; g.beginPath(); g.moveTo(x, 20); g.quadraticCurveTo(x + 5, 90, x + 1, 150); g.stroke(); } g.globalAlpha = 1;   // highlight band
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
/** bean torso profile (lathe), height Ht, max radius Rm at 42 % from the bottom, round bottom, narrower top hidden in the head */
const torsoGeo = (Ht: number, Rm: number) => {
  const pts: THREE.Vector2[] = [], c = 0.42;
  for (let i = 0; i <= 40; i++) {
    const s = i / 40;
    const r = s < c ? Rm * Math.sqrt(Math.max(0, 1 - ((s - c) / c) ** 2)) : Rm * (1 - 0.42 * ((s - c) / (1 - c)) ** 1.7);
    pts.push(new THREE.Vector2(Math.max(0.0005, r), s * Ht));
  }
  return new THREE.LatheGeometry(pts, 48, -Math.PI, Math.PI * 2);   // u = 0.5 faces +z
};
const torsoTex = (lk: Look) => {
  const cw = 1024, ch = 512, c = document.createElement("canvas"); c.width = cw; c.height = ch; const g = c.getContext("2d")!;
  g.fillStyle = lk.top; g.fillRect(0, 0, cw, ch);
  const fx = cw / 2, acc = lk.accent ?? "#f3ead8";
  const dk = new THREE.Color(lk.top).multiplyScalar(0.7).getStyle();
  g.strokeStyle = INK3; g.lineCap = "round";
  if (lk.topStyle === "stripes") { g.fillStyle = acc; for (let y = 60; y < ch; y += 56) g.fillRect(0, y, cw, 18); }
  if (lk.topStyle === "vest") { g.fillStyle = dk; g.fillRect(fx - 150, 0, 300, ch); g.lineWidth = 5; g.beginPath(); g.moveTo(fx - 150, 0); g.lineTo(fx - 150, ch); g.moveTo(fx + 150, 0); g.lineTo(fx + 150, ch); g.stroke(); }
  if (lk.topStyle === "suit") { g.fillStyle = acc; g.beginPath(); g.moveTo(fx - 70, 0); g.lineTo(fx, 170); g.lineTo(fx + 70, 0); g.fill(); g.lineWidth = 5; g.beginPath(); g.moveTo(fx - 110, 0); g.lineTo(fx, 230); g.lineTo(fx + 110, 0); g.stroke(); }
  if (lk.topStyle === "shirt" || lk.topStyle === "vest") { g.fillStyle = acc; g.beginPath(); g.moveTo(fx - 55, 0); g.lineTo(fx, 90); g.lineTo(fx + 55, 0); g.fill(); g.lineWidth = 4; g.stroke(); }
  if (lk.topStyle === "zip") { g.lineWidth = 6; g.beginPath(); g.moveTo(fx, 0); g.lineTo(fx, ch); g.stroke(); g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,0.5)"; g.beginPath(); g.moveTo(fx - 300, 0); g.lineTo(fx - 300, ch); g.moveTo(fx + 300, 0); g.lineTo(fx + 300, ch); g.stroke(); g.strokeStyle = INK3; }
  if (lk.tie) { g.fillStyle = lk.tie; g.beginPath(); g.moveTo(fx - 18, 30); g.lineTo(fx + 18, 30); g.lineTo(fx + 30, 250); g.lineTo(fx, 290); g.lineTo(fx - 30, 250); g.closePath(); g.fill(); g.lineWidth = 4; g.stroke(); }
  const nb = lk.buttons ?? 0; for (let i = 0; i < nb; i++) { g.fillStyle = "#f4f1ea"; g.beginPath(); g.arc(fx + (lk.tie ? 60 : 0), 140 + i * 70, 11, 0, 7); g.fill(); g.lineWidth = 3; g.stroke(); }
  if (lk.badge) { g.fillStyle = lk.badge; g.fillRect(fx + 90, 120, 70, 44); g.lineWidth = 4; g.strokeRect(fx + 90, 120, 70, 44); }
  // a vertical rim stripe each side (the reference's light streak down the torso flank)
  g.fillStyle = "rgba(255,255,255,0.16)"; g.fillRect(fx + 330, 0, 26, ch); g.fillRect(fx - 356, 0, 26, ch);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};

// ---------------- the character ----------------
/** 2-bone IK: from A toward target T with bone lengths L1, L2, bending toward pole; returns [joint, end] */
const ik = (A: THREE.Vector3, T: THREE.Vector3, L1: number, L2: number, pole: THREE.Vector3): [THREE.Vector3, THREE.Vector3] => {
  const d = T.clone().sub(A), len = clamp(d.length(), 1e-4, L1 + L2 - 1e-4), dir = d.normalize();
  const ca = clamp((L1 * L1 + len * len - L2 * L2) / (2 * L1 * len), -1, 1), sa = Math.sqrt(1 - ca * ca);
  const n = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))); if (n.lengthSq() < 1e-8) n.set(0, 0, 1); n.normalize();
  return [A.clone().addScaledVector(dir, L1 * ca).addScaledVector(n, L1 * sa), A.clone().addScaledVector(dir, len)];
};

export class Rick3D {
  root = new THREE.Group(); body = new THREE.Group(); neck = new THREE.Group(); headG = new THREE.Group();
  head: THREE.Mesh; headHull: THREE.Mesh; hair?: THREE.Mesh; hairHull?: THREE.Mesh; torso: THREE.Mesh; torsoHull: THREE.Mesh;
  face: FacePainter; limbs: Record<string, THREE.Mesh> = {}; balls: Record<string, THREE.Mesh> = {}; feet: Record<string, THREE.Mesh> = {};
  contact: THREE.Mesh;
  // proportions (metres)
  W: number; HH: number; legLen: number; armL: number; hipY: number; chinY: number; torsoBot: number; Rm: number; headY: number; r: number;
  constructor(public lk: Look) {
    const W = (this.W = lk.W ?? 0.5), HH = (this.HH = 0.95 * W);
    this.legLen = 1.25 * HH; this.torsoBot = this.legLen; this.chinY = this.torsoBot + 0.96 * HH; this.Rm = 0.345 * W;
    this.headY = this.chinY + 0.5 * HH - 0.12 * HH; this.hipY = this.torsoBot + 0.06 * W; this.armL = 1.0 * HH; this.r = 0.0275 * W;
    const skin = lk.skin ?? "#fbf8f3";
    this.root.add(this.body); this.body.position.y = this.hipY;   // body pivots at the hips
    // torso
    const Ht = 0.96 * HH + 0.2 * HH;
    this.torso = new THREE.Mesh(torsoGeo(Ht, this.Rm), toonMat({ map: torsoTex(lk) }, { round: 0.9, gloss: 0.6, lift: 0.1 }));
    this.torso.position.y = this.torsoBot - this.hipY; this.torso.scale.z = 0.85; this.body.add(this.torso);
    this.torsoHull = new THREE.Mesh(this.torso.geometry, inkHull()); this.torso.add(this.torsoHull);
    // head on a neck pivot at the chin
    this.neck.position.y = this.chinY - this.hipY; this.body.add(this.neck); this.neck.add(this.headG);
    this.headG.position.y = this.headY - this.chinY;
    this.face = new FacePainter(skin, lk);
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.5 * W, 64, 48), toonMat({ map: this.face.tex }, { round: 0.25, lift: 0.42 }));
    this.head.scale.y = 0.95; this.headG.add(this.head);
    this.headHull = new THREE.Mesh(this.head.geometry, inkHull()); this.head.add(this.headHull);
    const hs = lk.hairStyle ?? "short";
    if (hs !== "bald") {
      const R = 0.5 * W * 1.04;
      this.hair = new THREE.Mesh(hairGeo(hs), toonMat({ map: hairTex(lk.hair ?? "#5a3422"), side: THREE.DoubleSide }, { round: 0.4, gloss: 0.5, lift: 0.15 }));
      this.hair.scale.set(R, R * 0.95, R); this.headG.add(this.hair);
      this.hairHull = new THREE.Mesh(this.hair.geometry, inkHull()); this.hair.add(this.hairHull);
      if (hs === "bun") { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), this.hair.material); b.position.set(0, 1.02, -0.18); b.scale.set(1, 0.9, 1); this.hair.add(b); const bh = new THREE.Mesh(b.geometry, inkHull()); bh.scale.setScalar(1.12); b.add(bh); }
    }
    // limbs: ink-plum tubes with a soft rim (round), ball joints, ball hands, capsule feet
    const limbM = toonMat({ color: INK3 }, { round: 1.4, gloss: 0.3 });
    const ball = new THREE.SphereGeometry(1, 14, 10);
    for (const s of ["L", "R"]) {
      for (const k of ["arm", "leg"]) { const m = new THREE.Mesh(new THREE.BufferGeometry(), limbM); m.frustumCulled = false; this.root.add(m); this.limbs[k + s] = m; }
      for (const k of ["shoulder", "hip"]) { const m = new THREE.Mesh(ball, limbM); m.scale.setScalar(this.r); this.root.add(m); this.balls[k + s] = m; }
      const hand = new THREE.Mesh(ball, limbM); hand.scale.setScalar(0.06 * W); this.root.add(hand); this.balls["hand" + s] = hand;
      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(this.r * 1.3, 0.15 * W, 4, 10), limbM); foot.rotation.order = "YXZ"; this.root.add(foot); this.feet[s] = foot;
    }
    // soft contact shadow
    const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
    const rg = g.createRadialGradient(32, 32, 0, 32, 32, 32); rg.addColorStop(0, "rgba(0,0,0,0.5)"); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1.1 * W, 0.7 * W), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: "#2a1f3a" }));
    this.contact.rotation.x = -Math.PI / 2; this.contact.position.y = 0.004; this.root.add(this.contact);
    this.root.traverse((o) => { o.layers.set(NOINK); const m = o as THREE.Mesh; if (m.isMesh && m !== this.contact && (m.material as THREE.Material).side !== THREE.BackSide) m.castShadow = true; });
  }
  /** body-space rest positions */
  shoulder(s: number) { return V(s * this.Rm * 0.86, this.chinY - 0.1 * this.HH, 0); }
  hip(s: number) { return V(s * 0.145 * this.W, this.hipY, 0); }
  restHand(s: number) { return V(s * this.Rm * 1.05, this.chinY - 0.1 * this.HH - this.armL * 0.98, 0.02); }
  restFoot(s: number) { return V(s * 0.15 * this.W, 0, 0); }
  /** rubber-hose limb: one smooth tube from a through (near) the joint j to b, no visible elbow or knee */
  private hose(m: THREE.Mesh, a: THREE.Vector3, j: THREE.Vector3, b: THREE.Vector3) {
    const c = j.clone().multiplyScalar(2).sub(a.clone().add(b).multiplyScalar(0.5)).lerp(j, 0.25);
    m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 14, this.r, 8, false);
  }
  /** apply a pose. light: world direction the key light comes FROM (for the thick shade-side outline) */
  set(p: Pose, light = V(-0.5, 0.8, 0.5)) {
    const W = this.W;
    this.root.position.set(p.x, 0, p.z); this.root.rotation.y = p.yaw;
    this.body.position.y = this.hipY + (p.bob ?? 0); this.body.rotation.set(p.tip ?? 0, p.twist ?? 0, -(p.lean ?? 0), "YXZ");
    const h = p.head ?? {};
    this.neck.rotation.set(-(h.pitch ?? 0), h.yaw ?? 0, -(h.roll ?? 0), "YXZ");
    const sq = h.squash ?? 0; this.headG.scale.set(1 / Math.sqrt(1 + sq), 1 + sq, 1 / Math.sqrt(1 + sq));
    this.face.draw(p.face ?? "deadpan", p.blink ?? 0, p.brow ?? [0, 0], p.look ?? [0, 0]);
    // outline: thin on the lit side, thick on the shade side (hull offset away from the light, in each part's own space)
    this.root.updateMatrixWorld(true);
    const thin = 0.02, thick = 0.055, s = 1 + (thin + thick), off = (thick - thin) * 0.5 * W;
    const hullFor = (mesh: THREE.Mesh, hull: THREE.Mesh, k = 1) => {
      const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert(), dir = light.clone().normalize().transformDirection(inv).negate();
      const sc = mesh.getWorldScale(new THREE.Vector3());
      hull.scale.setScalar(1 + (s - 1) * k); hull.position.copy(dir.multiplyScalar(off * k)).divide(sc);
    };
    hullFor(this.head, this.headHull); if (this.hair && this.hairHull) hullFor(this.hair, this.hairHull, 1.1);
    hullFor(this.torso, this.torsoHull, 0.75);
    // limbs in root space: shoulders/hips follow the body
    this.body.updateMatrix();
    const toRoot = (v: THREE.Vector3) => v.clone().sub(V(0, this.hipY, 0)).applyMatrix4(this.body.matrix);
    for (const [side, sg] of [["L", -1], ["R", 1]] as const) {
      const S = toRoot(this.shoulder(sg)), Hp = toRoot(this.hip(sg));
      const ht = p.hand?.[side], hand = ht ? V(...ht) : this.restHand(sg).add(V(0, p.bob ?? 0, 0));
      const [E, Hd] = ik(S, hand, this.armL * 0.5, this.armL * 0.5, V(sg * 1, -0.6, -0.5));
      this.hose(this.limbs["arm" + side], S, E, Hd);
      this.balls["shoulder" + side].position.copy(S); this.balls["hand" + side].position.copy(Hd);
      const ft = p.foot?.[side], sole = ft ? V(...ft) : this.restFoot(sg);
      const ankle = sole.clone().add(V(0, this.r * 1.2, 0));
      const [K, A] = ik(Hp, ankle, (this.legLen + 0.06 * W) * 0.5, (this.legLen + 0.06 * W) * 0.5, V(0, 0, 1));
      this.hose(this.limbs["leg" + side], Hp, K, A); this.balls["hip" + side].position.copy(Hp);
      const fy = (side === "L" ? p.foot?.Lyaw : p.foot?.Ryaw) ?? sg * 0.45;
      const f = this.feet[side]; f.position.copy(A).add(V(Math.sin(fy) * 0.07 * W, 0, Math.cos(fy) * 0.07 * W)); f.rotation.set(Math.PI / 2, fy, 0);
    }
    this.contact.position.set(0, 0.004, 0.02);
  }
}

// ---------------- motion (measured: study\motion_report.md) ----------------
/** walk pose in body space. ph = cycle phase 0..1 (two steps). Step = 10.5 f relaxed. Head bob p-p 0.2 W, HIGHEST at the
 *  wide split (ph 0, .5), LOWEST at passing (.25, .75); rubber-hose legs, rear foot kicks up, feet planted; 7 deg forward
 *  lean; arms swing opposite the legs (+-15 deg). Returns bob/tip and hand/foot targets; the caller moves x/z itself:
 *  distance per step = stride (feet 1.1 W apart at the split). */
export const walkPose = (c: Rick3D, ph: number, o: { stride?: number; lift?: number; swing?: number; busyL?: V3 | null; busyR?: V3 | null } = {}) => {
  const W = c.W, L = (o.stride ?? 1.1) * W, lift = (o.lift ?? 0.28) * W, sw = o.swing ?? 0.26;
  const foot = (p: number): V3 => {   // p: 0..0.5 stance (front -> back), 0.5..1 swing (back -> front, lifted, kicked up behind)
    const u = ((p % 1) + 1) % 1;
    if (u < 0.5) return [0, 0, L / 2 - L * (u / 0.5)];
    const k = (u - 0.5) / 0.5, ease = k * k * (3 - 2 * k);
    return [0, lift * Math.sin(Math.PI * k) * (1 - 0.35 * k), -L / 2 + L * ease];
  };
  const fl = foot(ph), fr = foot(ph + 0.5);
  const hand = (s: number, p: number): V3 => {
    const r = c.restHand(s), a = sw * Math.cos(2 * Math.PI * p);   // forward when the opposite foot is forward
    return [r.x, r.y + Math.abs(Math.sin(a)) * c.armL * 0.25, r.z + Math.sin(a) * c.armL];
  };
  return {
    bob: 0.1 * W * Math.cos(4 * Math.PI * ph) - 0.04 * W, tip: 0.12, lean: 0.03 * Math.sin(2 * Math.PI * ph),
    foot: { L: [-0.15 * W, fl[1], fl[2]] as V3, R: [0.15 * W, fr[1], fr[2]] as V3, Lyaw: -0.25, Ryaw: 0.25 },
    hand: { L: o.busyL !== undefined ? o.busyL : hand(-1, ph + 0.5), R: o.busyR !== undefined ? o.busyR : hand(1, ph) },
    head: { pitch: -0.08, roll: 0.04 * Math.sin(2 * Math.PI * ph) },
  };
};
/** blinks: 4 f (half, shut, shut, half) every 0.5-2.3 s, plus one straddling each swap frame. Returns lid 0..1 */
export const blink3 = (f: number, seed = 1, swaps: number[] = []) => {
  const LID = [0.5, 1, 1, 0.5], hh = (a: number, b: number) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  for (const sf of swaps) { const k = f - sf + 2; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-40 * hh(seed, 9));
  for (let n = 0; s <= f && n < 400; n++) { const k = f - s; if (k >= 0 && k < 4) return LID[k]; s += Math.round(15 + 54 * hh(seed * 31 + n, 13)); }
  return 0;
};
/** reach a pose in `n` frames with a small overshoot that settles in 2-3 frames (measured: 5 f + settle) */
export const reach = (f: number, f0: number, n = 5) => {
  const x = (f - f0) / n; if (x <= 0) return 0; if (x < 1) { const k = x * x * (3 - 2 * x); return k * 1.08; }
  return 1 + 0.08 * Math.exp(-(x - 1) * 2.2) * Math.cos((x - 1) * 4.5);
};
/** gesture hand targets in body space (s = side: -1 screen-left, 1 screen-right) */
export const GEST = {
  hip: (c: Rick3D, s: number): V3 => [s * c.Rm * 1.25, c.torsoBot + 0.22 * c.HH, 0.0],
  point: (c: Rick3D, s: number): V3 => [s * (c.Rm + c.armL * 0.95), c.chinY - 0.15 * c.HH, 0.12 * c.W],
  raise: (c: Rick3D, s: number): V3 => [s * (c.Rm + 0.35 * c.armL), c.chinY + 0.05 * c.HH, 0.25 * c.W],   // hand raised mid-talk
  holdUp: (c: Rick3D, s: number): V3 => [s * (c.Rm * 0.6), c.chinY - 0.05 * c.HH, 0.45 * c.W],           // show a prop at the chest
  reach: (c: Rick3D, s: number): V3 => [s * c.Rm * 0.7, c.chinY - 0.25 * c.HH, c.armL * 1.05],
  shrug: (c: Rick3D, s: number): V3 => [s * (c.Rm + 0.55 * c.armL), c.torsoBot + 0.55 * c.HH, 0.15 * c.W],
  behindHead: (c: Rick3D, s: number): V3 => [s * c.Rm * 0.9, c.headY + 0.1 * c.HH, -0.35 * c.W],
  chin: (c: Rick3D, s: number): V3 => [s * 0.08 * c.W, c.chinY + 0.02 * c.HH, 0.38 * c.W],
  palm: (c: Rick3D, s: number): V3 => [s * (c.Rm + 0.5 * c.armL), c.torsoBot + 0.4 * c.HH, 0.4 * c.W],
};