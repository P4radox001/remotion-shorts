// Shared look for 3D rooms (engine piece): painted canvas textures, two-tone world materials, boxes, props (plant,
// books), soft corner shadows (AO strips) and the warm rim light painted on a character card. Lifted from
// MotionDemo3D unchanged, so every story built on it gets the same look and every fix lands everywhere.
import * as THREE from "three";
import { NOINK } from "./ink";

// ---------------- painted textures ----------------
export const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
/** painted plaster: mottled base + faint roller streaks */
export const plaster = (base = "#6f93ad", rep: [number, number] = [3, 2]) => canvasTex(512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,240,220" : "40,25,30"},0.05)`; g.beginPath(); g.arc(rnd(i + 1) * 512, rnd(i + 2) * 512, 20 + 60 * rnd(i + 3), 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd(i + 200) > 0.5 ? "255,245,230" : "30,30,60"},0.02)`; g.fillRect(rnd(i + 201) * 512, 0, 6 + 22 * rnd(i + 202), 512); }   // roller streaks
}, rep);
export const woodPlanks = (base: string, rows: number, rep: [number, number]) => canvasTex(512, 512, (g) => {
  const h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const k = 0.85 + 0.3 * rnd(r * 7);
    g.fillStyle = base; g.fillRect(0, r * h, 512, h);
    g.fillStyle = `rgba(${k > 1 ? "255,230,200" : "30,15,10"},${Math.abs(k - 1) * 0.5})`; g.fillRect(0, r * h, 512, h);
    for (let i = 0; i < 6; i++) { g.strokeStyle = "rgba(40,20,10,0.12)"; g.lineWidth = 2; g.beginPath(); const y = r * h + h * rnd(r * 13 + i); g.moveTo(0, y); g.bezierCurveTo(170, y + 4, 340, y - 4, 512, y + 2); g.stroke(); }
    g.fillStyle = "#2a1810"; g.fillRect(0, r * h, 512, 3);
    const off = 512 * rnd(r * 3); g.fillRect(off, r * h, 3, h);
  }
}, rep);
export const dotTex = () => canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,240,200,1)"); r.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

// ---------------- materials ----------------
// two-tone world shading: where the lamps do not reach, a flat light blue-violet fill replaces the grey hemisphere
// term (the warm lamps still paint the lit side), so shadows read as colour, not as dirt. Moods change SHADE_FILL.
export const SHADE_FILL = { value: new THREE.Vector3(0.46, 0.43, 0.7) };
export const lam = (o: THREE.MeshLambertMaterialParameters) => {
  const m = new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShadeFill = SHADE_FILL;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uShadeFill;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse = diffuseColor.rgb * uShadeFill;");
  };
  m.customProgramCacheKey = () => "roomTone1";
  return m;
};
export const box = (parent: THREE.Object3D, m: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = true; b.receiveShadow = true; parent.add(b);
  return b;
};

// ---------------- props ----------------
export const BOOKS = ["#a8433a", "#3f6a8a", "#d6a84a", "#4f7a4a", "#7a4a8a", "#c8b89a", "#2e4a6a", "#b86a3a"];
/** potted plant; every leaf grows out of the soil */
export const plant = (R: THREE.Object3D, x: number, z: number, s: number) => {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.38 * s, 20), lam({ color: "#a65a38" }));
  pot.position.set(x, 0.19 * s, z); pot.castShadow = true; R.add(pot);
  const leafM = lam({ color: "#3f6e3a" }), leafM2 = lam({ color: "#5c8a46" });
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.18 * s, 0.02 * s, 20), lam({ color: "#3a2618" }));
  soil.position.set(x, 0.37 * s, z); R.add(soil);
  // every leaf's base sits near the pot centre and it points up and out along its own axis
  const Z = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + 0.3, el = 0.55 + 0.6 * rnd(i + 40), len = (0.38 + 0.18 * rnd(i + 41)) * s;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), i % 2 ? leafM : leafM2);
    leaf.scale.set(0.11 * s, 0.025 * s, len / 2);
    leaf.quaternion.setFromUnitVectors(Z, dir);
    leaf.position.set(x + 0.04 * s * Math.sin(a), 0.37 * s, z + 0.04 * s * Math.cos(a)).addScaledVector(dir, len / 2);
    leaf.castShadow = true; R.add(leaf);
  }
};

// ---------------- soft corner shadows ----------------
let aoTex: THREE.CanvasTexture | undefined;
/** a dark gradient strip (opaque edge at the plane's +y side): place it where two surfaces meet */
export const aoStrip = (R: THREE.Object3D, w: number, h: number, op: number, set: (m: THREE.Mesh) => void) => {
  aoTex ??= canvasTex(8, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: "#1c1634", alphaMap: aoTex, transparent: true, opacity: op, depthWrite: false }));
  m.layers.set(NOINK); set(m); R.add(m);
  return m;
};
/** ceiling, two-step crown moulding and AO along wall/ceiling and wall/floor, for a back wall at z = wallZ */
export const closeRoom = (R: THREE.Object3D, trimM: THREE.Material, wallZ: number, ceil = 3.9, ceilMat = lam({ map: plaster(), color: "#d8d4e6" })) => {
  const wz = wallZ + 0.05;
  const c = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), ceilMat);
  c.rotation.x = Math.PI / 2; c.position.set(0, ceil, wallZ + 6); R.add(c);
  box(R, trimM, -8, 8, ceil - 0.12, ceil, wallZ, wz + 0.14); box(R, trimM, -8, 8, ceil - 0.2, ceil - 0.12, wallZ, wz + 0.06);
  aoStrip(R, 16, 0.9, 0.45, (m) => m.position.set(0, ceil - 0.2 - 0.45, wz + 0.15));                                        // wall under the moulding
  aoStrip(R, 16, 1.2, 0.5, (m) => { m.rotation.x = Math.PI / 2; m.position.set(0, ceil - 0.005, wz + 0.15 + 0.6); m.rotation.z = Math.PI; });   // ceiling along the wall
  aoStrip(R, 16, 0.5, 0.4, (m) => { m.rotation.x = -Math.PI / 2; m.position.set(0, 0.035, wz + 0.06 + 0.25); });            // floor along the skirting
};

// ---------------- character card ----------------
const rimCv = document.createElement("canvas");
/** warm rim light on a character card: a band just inside the ink line, on the side away from the key light.
 *  `ux` = x of the light direction in card space; `k` = canvas pixels per design unit. Call after the card is drawn. */
export const rimLight = (card: HTMLCanvasElement, ux: number, k: number, col = "rgba(255,214,160,0.55)") => {
  rimCv.width = card.width; rimCv.height = card.height;
  const rg = rimCv.getContext("2d")!, vx = -Math.sign(ux || 1), vy = -0.35, ra = 9 * k, rb = 17 * k;
  rg.drawImage(card, -vx * ra, -vy * ra);                                             // card(p + v*a): at least a in from the edge
  rg.globalCompositeOperation = "destination-in"; rg.drawImage(card, 0, 0);
  rg.globalCompositeOperation = "destination-out"; rg.drawImage(card, -vx * rb, -vy * rb);   // ...but less than b
  rg.globalCompositeOperation = "source-in"; rg.fillStyle = col; rg.fillRect(0, 0, rimCv.width, rimCv.height);
  const g = card.getContext("2d")!;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.drawImage(rimCv, 0, 0); g.restore();
};
