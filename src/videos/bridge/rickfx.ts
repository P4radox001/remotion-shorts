// Effects in the Rick style (research D5, P094-P110, P154, P156, P159): a common core of glows, four-point star
// glints, sweat drops, sparks, debris, dust and light trails, in two drawing registers used side by side:
//   soft volumes (dust, smoke) = soft-edged, translucent, unoutlined, tan / grey-white (P096a)
//   flat drawn accents (glints, bursts, cracks, rings) = flat shapes with a hard edge, not lit by the set (P096b)
// Most are small (median 1.6 % of the frame, P101). Lifetimes (P099): flash ~0.44 s, ring 0.5 s, glint 0.8 s,
// sparks 0.9 s, cracks 0.9 s to appear, dust 1.4 s, debris 1.5 s. Impacts come as bundles: light first, matter
// 2-5 frames later (P103). Colours: white and warm; blue only for the sweat drop and cold light (P109).
// Every effect is a pure function of the frame, so renders are deterministic.
import * as THREE from "three";
import { canvasTex, rnd } from "./rickset";
import { RickCard, SU, RICK_DIMS, drawLooseProp, PropKind } from "./rick2d";

const INK = "#302128";
type V3 = [number, number, number];
let T: Record<string, THREE.CanvasTexture> = {};
const tex = (k: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => (T[k] ??= canvasTex(w, h, paint));
const sprite = (map: THREE.Texture, add = false, op = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: op, depthWrite: false, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
  s.visible = false; return s;
};
// textures
const starTex = () => tex("star", 128, 128, (g) => {   // a white four-point star: thin crossed rays, bright centre, small halo (P104)
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 30); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#ffffff"; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, rr = i % 2 ? 7 : 62; g.lineTo(64 + rr * Math.cos(a), 64 + rr * Math.sin(a)); } g.closePath(); g.fill();
});
const puffTex = () => tex("puff", 128, 128, (g) => {   // soft round cloud, no outline
  const r = g.createRadialGradient(64, 60, 4, 64, 64, 62); r.addColorStop(0, "rgba(255,255,255,0.95)"); r.addColorStop(0.55, "rgba(255,255,255,0.6)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const dotTex = () => tex("dot", 64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,0.9)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const chipTex = (i: number) => tex("chip" + i, 64, 64, (g) => {   // a small flat chip with an ink edge
  g.beginPath(); const n = 5 + (i % 3); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, rr = 16 + 12 * rnd(i * 9 + k); g.lineTo(32 + rr * Math.cos(a), 32 + rr * Math.sin(a)); } g.closePath();
  g.fillStyle = "#ffffff"; g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke();
});
const burstTex = () => tex("burst", 256, 256, (g) => {   // a flat jagged burst: warm white fill, yellow-orange rim, hard edge
  const pts: [number, number][] = []; for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2, rr = i % 2 ? 58 + 14 * rnd(i) : 118 - 10 * rnd(i + 3); pts.push([128 + rr * Math.cos(a), 128 + rr * Math.sin(a)]); }
  g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = "#ffb52e"; g.fill();
  g.beginPath(); pts.forEach(([x, y]) => g.lineTo(128 + (x - 128) * 0.72, 128 + (y - 128) * 0.72)); g.closePath(); g.fillStyle = "#fff6c8"; g.fill();
});
const ringTex = () => tex("ring", 256, 256, (g) => { g.lineWidth = 14; g.strokeStyle = "#ffffff"; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.stroke(); });

/** one effect: built once, then set from the frame */
export type Fx = { obj: THREE.Object3D; update: (f: number, cam: THREE.Camera) => void };
const life = (f: number, f0: number, dur: number) => (f < f0 || f >= f0 + dur ? -1 : (f - f0) / dur);

/** four-point star glints on a shiny or valuable thing (P104): flat, not rotating, flickering in size, ~0.8 s */
export const glint = (at: () => V3, f0: number, size = 0.16, dur = 24): Fx => {
  const s = sprite(starTex(), true);
  return { obj: s, update: (f) => {
    const u = life(f, f0, dur); s.visible = u >= 0; if (u < 0) return;
    const flick = 0.55 + 0.45 * Math.abs(Math.sin(f * 1.9)) * Math.sin(Math.PI * u);   // pops in, flickers, out
    s.scale.setScalar(size * flick); s.position.set(...at());
  } };
};
/** a soft tan dust puff at a landing or impact (P106): several translucent blobs expanding, rising, fading, ~1.4 s */
export const dust = (at: V3, f0: number, { n = 9, color = "#d9bf93", size = 0.5, dur = 42 } = {}): Fx => {
  const g = new THREE.Group(), parts = Array.from({ length: n }, (_, i) => { const s = sprite(puffTex(), false, 0.6); (s.material as THREE.SpriteMaterial).color.set(color); g.add(s); return s; });
  return { obj: g, update: (f) => {
    const u = life(f, f0, dur); g.visible = u >= 0; if (u < 0) return;
    const e = 1 - (1 - u) ** 3;
    parts.forEach((s, i) => {
      const a = (i / n) * Math.PI * 2 + rnd(i) * 0.6, out = (0.15 + 0.55 * rnd(i + 3)) * size * e, r = size * (0.35 + 0.5 * e) * (0.7 + 0.5 * rnd(i + 7));
      s.visible = true; s.position.set(at[0] + Math.cos(a) * out * 1.6, at[1] + r * 0.35 + 0.25 * size * e * rnd(i + 5), at[2] + Math.sin(a) * out * 0.8);
      s.scale.setScalar(r); (s.material as THREE.SpriteMaterial).opacity = 0.62 * (1 - u) ** 1.4;
    });
  } };
};
/** flat chips thrown out of an impact (P095 debris): ballistic, spinning, landing and staying, ~1.5 s */
export const debris = (at: V3, f0: number, { n = 9, color = "#c8a06a", size = 0.07, speed = 2.2, dur = 45 } = {}): Fx => {
  const g = new THREE.Group(), parts = Array.from({ length: n }, (_, i) => { const s = sprite(chipTex(i % 4)); (s.material as THREE.SpriteMaterial).color.set(color); g.add(s); return s; });
  return { obj: g, update: (f) => {
    const t = (f - f0) / 30; g.visible = f >= f0 && f < f0 + dur + 60; if (!g.visible) return;
    parts.forEach((s, i) => {
      const a = (i / n) * Math.PI * 2 + rnd(i * 3), v = speed * (0.5 + 0.6 * rnd(i + 11)), vy = speed * (0.8 + 0.7 * rnd(i + 13));
      const tl = (2 * vy) / 9.8 * 0.9, tt = Math.min(t, tl);   // lands back on the ground and stays
      s.visible = true; s.position.set(at[0] + Math.cos(a) * v * tt * 0.6, Math.max(0.02, at[1] + vy * tt - 4.9 * tt * tt), at[2] + Math.sin(a) * v * tt * 0.35);
      s.scale.setScalar(size * (0.7 + 0.6 * rnd(i + 17))); (s.material as THREE.SpriteMaterial).rotation = t < tl ? t * (6 + 8 * rnd(i)) : tl * 6;
    });
  } };
};
/** bright sparks (P095): small additive dots on ballistic paths, warm white, ~0.9 s */
export const sparks = (at: V3, f0: number, { n = 16, color = "#ffd27a", speed = 2.6, dur = 27, size = 0.05 } = {}): Fx => {
  const g = new THREE.Group(), parts = Array.from({ length: n }, () => { const s = sprite(dotTex(), true); (s.material as THREE.SpriteMaterial).color.set(color); g.add(s); return s; });
  return { obj: g, update: (f) => {
    const u = life(f, f0, dur); g.visible = u >= 0; if (u < 0) return; const t = (f - f0) / 30;
    parts.forEach((s, i) => {
      const a = (i / n) * Math.PI * 2 + rnd(i * 5), v = speed * (0.4 + 0.8 * rnd(i + 2)), up = 0.6 + 0.8 * rnd(i + 4);
      s.visible = true; s.position.set(at[0] + Math.cos(a) * v * t, at[1] + (Math.sin(a) * 0.5 + up) * v * t - 4.9 * t * t, at[2] + 0.2 * v * t * rnd(i + 6));
      s.scale.setScalar(size * (1 - u) * (0.6 + 0.8 * rnd(i + 8)));
    });
  } };
};
/** a flat impact burst (P096b): pops up in 2 frames, shrinks away, ~0.44 s; the light of an impact bundle */
export const burst = (at: () => V3, f0: number, size = 0.7, dur = 13): Fx => {
  const s = sprite(burstTex());
  return { obj: s, update: (f) => {
    const u = life(f, f0, dur); s.visible = u >= 0; if (u < 0) return;
    const k = f - f0 < 2 ? 0.5 + 0.5 * (f - f0) / 2 : 1 - 0.85 * ((f - f0 - 2) / (dur - 2)) ** 1.5;
    s.scale.setScalar(size * k); s.position.set(...at()); (s.material as THREE.SpriteMaterial).rotation = 0.15 * (f - f0);
  } };
};
/** an expanding shock ring (P096b), ~0.5 s */
export const ring = (at: () => V3, f0: number, size = 1.2, dur = 15, color = "#ffffff"): Fx => {
  const s = sprite(ringTex()); (s.material as THREE.SpriteMaterial).color.set(color);
  return { obj: s, update: (f) => {
    const u = life(f, f0, dur); s.visible = u >= 0; if (u < 0) return;
    s.scale.setScalar(size * (0.2 + 0.8 * (1 - (1 - u) ** 2))); s.position.set(...at()); (s.material as THREE.SpriteMaterial).opacity = 1 - u;
  } };
};
/** a web of thin crack lines branching from the contact point within 1-5 frames, staying on the surface (P105) */
export const cracks = (at: V3, rotX: number, rotY: number, f0: number, size = 0.9, color = INK, grow = 4): Fx => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(...at); m.rotation.set(rotX, rotY, 0, "YXZ"); m.visible = false;
  // branches: segments with a depth so they can be revealed outward
  const segs: [number, number, number, number, number][] = [];
  const grow1 = (x: number, y: number, a: number, len: number, d: number) => {
    if (len < 14 || d > 4) return; const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; segs.push([x, y, x2, y2, d]);
    grow1(x2, y2, a + (rnd(x2 + d) - 0.5) * 0.9, len * 0.72, d + 1); if (rnd(y2 + d * 3) > 0.45) grow1(x2, y2, a + (rnd(x2 * 2) > 0.5 ? 0.8 : -0.8), len * 0.55, d + 1);
  };
  for (let i = 0; i < 7; i++) grow1(256, 256, (i / 7) * Math.PI * 2 + rnd(i) * 0.5, 70 + 30 * rnd(i + 1), 0);
  let shown = -1;
  return { obj: m, update: (f) => {
    m.visible = f >= f0; if (!m.visible) return;
    const lvl = Math.min(5, Math.floor(((f - f0 + 1) / grow) * 5)); if (lvl === shown) return; shown = lvl;
    const g = cv.getContext("2d")!; g.clearRect(0, 0, 512, 512); g.strokeStyle = color; g.lineCap = "round";
    for (const [x, y, x2, y2, d] of segs) if (d < lvl) { g.lineWidth = 7 - d * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
    tx.needsUpdate = true;
  } };
};
/** a light trail behind a small fast object (P156): fading copies along the recent path, ~1 s */
export const trail = (path: (f: number) => V3 | null, f0: number, dur = 30, color = "#fff1b0", size = 0.09, n = 10): Fx => {
  const g = new THREE.Group(), parts = Array.from({ length: n }, () => { const s = sprite(dotTex(), true); (s.material as THREE.SpriteMaterial).color.set(color); g.add(s); return s; });
  return { obj: g, update: (f) => {
    g.visible = f >= f0 && f < f0 + dur; if (!g.visible) return;
    parts.forEach((s, i) => { const p = path(f - i * 0.6); s.visible = !!p; if (!p) return; s.position.set(...p); s.scale.setScalar(size * (1 - i / n)); (s.material as THREE.SpriteMaterial).opacity = 1 - i / n; });
  } };
};
/** brightness step at an impact (P159): exposure multiplier, a few frames */
export const flash = (f: number, f0: number, amount = 0.22) => (f < f0 ? 1 : 1 + amount * Math.exp(-(f - f0) / 3));

/** a prop on its own card (dropped / thrown), drawn in the figure style; origin = its grip point */
export class PropCard {
  mesh: THREE.Mesh; cv = document.createElement("canvas"); tex: THREE.CanvasTexture; drawn = "";
  static SPAN = 560; static OY = 120;   // canvas covers units [-280, 280] x [-400, 160]
  constructor() {
    this.cv.width = this.cv.height = 512; this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(PropCard.SPAN * SU, PropCard.SPAN * SU); geo.translate(0, PropCard.OY * SU, 0);   // the drawing origin sits at the mesh origin
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, alphaTest: 0.04, toneMapped: false, side: THREE.DoubleSide }));
    this.mesh.castShadow = true; this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 }); this.mesh.visible = false;
  }
  draw(kind: PropKind, angle = 0) {
    const key = kind + angle.toFixed(1); if (key === this.drawn) return; this.drawn = key;
    const g = this.cv.getContext("2d")!, k = 512 / PropCard.SPAN; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 512, 512);
    g.setTransform(k, 0, 0, k, 256, 256 + PropCard.OY * k); drawLooseProp(g, { kind, angle }); this.tex.needsUpdate = true;
  }
  place(p: V3, cam: THREE.Vector3, visible = true) { this.mesh.visible = visible; this.mesh.position.set(...p); this.mesh.rotation.y = Math.atan2(cam.x - p[0], cam.z - p[2]); }
}
/** a point given in a figure's drawing units (x right, y up negative, from the sole centre), in world space */
export const cardPoint = (c: RickCard, u: [number, number], towardCam = 0.04): V3 => {
  const ry = c.mesh.rotation.y, p = c.group.position;
  return [p.x + Math.cos(ry) * u[0] * SU + Math.sin(ry) * towardCam, -u[1] * SU, p.z - Math.sin(ry) * u[0] * SU + Math.cos(ry) * towardCam];
};
export { RICK_DIMS };
