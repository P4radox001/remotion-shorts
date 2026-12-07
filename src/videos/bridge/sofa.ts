// Soft 3D armchair / sofa prop (engine piece), painted-toy look: every part is a rounded box (puffy cushions, thick
// arms, short legs), a canvas plaid that follows each part, darker toward each part's edges (soft fake occlusion in the
// creases where parts meet), real cast / received shadows and a soft contact shadow. No ink: it lives on NOINK, so the
// ink pass leaves it clean (it still hides the lines behind it) and the inked 2D cast stands out against it.
// sofa({ seats: 1 }) = armchair, seats: 2-3 = sofa. Origin at the floor centre, front facing +z. Size in metres.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { NOINK } from "./ink";

export type SofaOpts = { seats?: number; base?: string; line?: string; line2?: string; legs?: string; plaid?: boolean };

/** plaid cloth: base, broad dark bands, thin light lines, faint weave */
const plaidTex = (base: string, line: string, line2: string, plaid: boolean, rx: number, ry: number) => {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  if (plaid) {
    const n = 4, s = 256 / n;
    g.globalAlpha = 0.45; g.fillStyle = line;
    for (let i = 0; i < n; i++) { g.fillRect(i * s + s * 0.3, 0, s * 0.28, 256); g.fillRect(0, i * s + s * 0.3, 256, s * 0.28); }
    g.globalAlpha = 0.8; g.fillStyle = line2;
    for (let i = 0; i < n; i++) { g.fillRect(i * s + s * 0.8, 0, 3, 256); g.fillRect(0, i * s + s * 0.8, 256, 3); }
    g.globalAlpha = 1;
  }
  // woven grain: faint diagonal hatching so close-ups read as cloth
  g.globalAlpha = 0.06; g.strokeStyle = "#000"; g.lineWidth = 1;
  for (let i = -256; i < 256; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8;
  return t;
};
/** soft edge shade shared by every part, used as the ao map: 1 in the middle of a face, ~0.6 at its rim (creases) */
let edgeTex: THREE.CanvasTexture | undefined;
const edge = () => {
  if (edgeTex) return edgeTex;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, im = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const d = Math.min(x, 63 - x, y, 63 - y) / 32, v = 255 * (0.62 + 0.38 * Math.min(1, Math.pow(d / 0.45, 0.8)));
    const i = (y * 64 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); edgeTex = new THREE.CanvasTexture(c); return edgeTex;
};

export const sofa = ({ seats = 1, base = "#c4452c", line = "#6a1c16", line2 = "#f0c070", legs = "#3a2418", plaid = true }: SofaOpts = {}) => {
  const root = new THREE.Group(), W = 0.62 * seats + 0.36, D = 0.82;
  const part = (w: number, h: number, d: number, x: number, y: number, z: number, r: number) => {
    const geo = new RoundedBoxGeometry(w, h, d, 4, r);   // per-face 0..1 uvs: the ao map darkens every face toward its rim
    const m = new THREE.MeshLambertMaterial({ map: plaidTex(base, line, line2, plaid, Math.max(w, d) * 1.5, h * 1.5), aoMap: edge(), aoMapIntensity: 1 });
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; mesh.layers.set(NOINK);
    root.add(mesh); return mesh;
  };
  const legH = 0.1, seatY = legH + 0.2;
  part(W, 0.24, D, 0, legH + 0.12, 0, 0.06);                                              // base frame
  for (let i = 0; i < seats; i++) {                                                       // puffy seat cushions
    const cw = (W - 0.36) / seats;
    part(cw - 0.02, 0.17, D - 0.22, -W / 2 + 0.18 + cw * (i + 0.5), seatY + 0.1, 0.07, 0.07);
    part(cw - 0.02, 0.42, 0.2, -W / 2 + 0.18 + cw * (i + 0.5), seatY + 0.36, -D / 2 + 0.24, 0.08);   // back cushions
  }
  part(W, 0.62, 0.2, 0, legH + 0.5, -D / 2 + 0.1, 0.08);                                  // back
  for (const s of [-1, 1]) part(0.2, 0.46, D, s * (W / 2 - 0.1), legH + 0.33, 0, 0.09);   // thick rolled arms
  const legM = new THREE.MeshLambertMaterial({ color: legs });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {                                   // short tapered wooden legs
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.022, legH, 10), legM);
    l.position.set(sx * (W / 2 - 0.07), legH / 2, sz * (D / 2 - 0.07)); l.castShadow = true; l.layers.set(NOINK); root.add(l);
  }
  // soft contact shadow under the whole piece (the spot light's shadow alone leaves it floating)
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
  const rg = g.createRadialGradient(32, 32, 4, 32, 32, 32); rg.addColorStop(0, "rgba(0,0,0,0.75)"); rg.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.25, D * 1.35), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.55, color: "#1a1020" }));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.004; sh.layers.set(NOINK); root.add(sh);
  return root;
};
