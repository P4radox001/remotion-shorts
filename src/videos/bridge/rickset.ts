// Rick-style sets (research P066-P074, P145, P182 + study/sets/sets.jpg): volumetric, softly lit, no outlines on the
// set; dense and readable (shelves of products, signs with legible lettering, posters); a drop ceiling with light
// panels fills the top of the frame in interiors; one dominant key with soft shadows (1-2 stops lit/shade, P074),
// highlights warmer than shadows (P073); small lights carry a halo (~55 px beyond the core at 1080 wide, P182).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { cloudHD } from "./paint";

/** image-based light for glossy highlights and soft bounce on the set (P072: props are glossy and volumetric) */
let envTex: THREE.Texture | undefined;
export const envMap = (gl: THREE.WebGLRenderer) => (envTex ??= new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture);
/** a normal map from a height painter (white = high): gives wood grain, grout, mortar and bevels a little relief */
export const normalTex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1], k = 2.5) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; paint(g);
  const src = g.getImageData(0, 0, w, h).data, out = g.createImageData(w, h), H = (x: number, y: number) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * k, dy = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); return t;
};
/** baked contact darkening (an ambient-occlusion strip): black fading to clear, laid where surfaces meet */
let aoT: THREE.CanvasTexture | undefined;
export const aoStrip = (w: number, h: number, strength = 0.4) => {
  aoT ??= (() => { const c = document.createElement("canvas"); c.width = 4; c.height = 128; const g = c.getContext("2d")!; const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.35, "rgba(0,0,0,0.45)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return new THREE.CanvasTexture(c); })();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: aoT, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  return m;
};
/** a soft round contact shadow under an object */
let blobT: THREE.CanvasTexture | undefined;
export const contactBlob = (w: number, d: number, strength = 0.35) => {
  blobT ??= (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!; const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.6, "rgba(0,0,0,0.5)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, opacity: strength, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; return m;
};

export type SetKit = { root: THREE.Group; marks: Record<string, THREE.Vector3>; fog: THREE.Fog; bg: THREE.Color; parts?: Record<string, THREE.Object3D>; CT?: number };
export const rnd = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const canvasTex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
};
const std = (color: string, roughness = 0.5, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const rbox = (w: number, h: number, d: number, m: THREE.Material, r = 0.02) => {
  const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); b.castShadow = b.receiveShadow = true; return b;
};
/** a flat sign / poster with legible lettering (P067); w x h in metres, drawn at 256 px per metre */
export const sign = (w: number, h: number, paint: (g: CanvasRenderingContext2D, W: number, H: number) => void, emissive = 0) => {
  const W = Math.round(w * 256), H = Math.round(h * 256);
  const t = canvasTex(W, H, (g) => paint(g, W, H));
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, emissive: "#ffffff", emissiveMap: emissive ? t : null, emissiveIntensity: emissive });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.receiveShadow = true; return p;
};
export const word = (g: CanvasRenderingContext2D, txt: string, x: number, y: number, size: number, fill: string, stroke?: string, sw = 0) => {
  g.font = `900 ${size}px "Arial Black", Impact, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  if (stroke) { g.lineWidth = sw; g.strokeStyle = stroke; g.strokeText(txt, x, y); }
  g.fillStyle = fill; g.fillText(txt, x, y);
};
/** a halo sprite for a small light (P182): soft radial falloff, additive */
let haloTex: THREE.CanvasTexture | undefined;
export const halo = (size: number, color = "#ffe6b0", opacity = 0.75) => {
  if (!haloTex) haloTex = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.18, "rgba(255,255,255,0.55)"); r.addColorStop(0.5, "rgba(255,255,255,0.12)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  s.scale.set(size, size, 1); return s;
};

const PRODUCT = ["#e2453c", "#f2b33d", "#3f7fc4", "#5aa86a", "#f07aa0", "#ffffff", "#8a5ac8", "#2fb5b0", "#f26b2a", "#22305e"];
/** a gondola of glossy product boxes, rows of bright colour (the reference stores read as stripes of colour) */
const shelfUnit = (w: number, h: number, seed: number) => {
  const g = new THREE.Group(), frame = std("#e9e6e0", 0.35), back = std("#d4d2cf", 0.6);
  const bk = rbox(w, h, 0.04, back, 0.01); bk.position.set(0, h / 2, -0.22); g.add(bk);
  const rows = Math.floor(h / 0.42); let k = seed * 100;
  for (let r = 0; r < rows; r++) {
    const y = 0.1 + r * 0.42; const sh = rbox(w, 0.04, 0.46, frame, 0.01); sh.position.set(0, y, 0); g.add(sh);
    const edge = rbox(w, 0.06, 0.02, std("#c33a32", 0.4), 0.005); edge.position.set(0, y - 0.01, 0.235); g.add(edge);   // price strip
    for (let x = -w / 2 + 0.03; x < w / 2 - 0.12; ) {
      const bw = 0.1 + 0.08 * rnd(k), bh = 0.22 + 0.12 * rnd(k + 9), col = PRODUCT[Math.floor(rnd(k + 3) * PRODUCT.length)];
      const run = 2 + Math.floor(rnd(k + 4) * 3);   // facings: the same product repeated side by side
      for (let i = 0; i < run && x < w / 2 - 0.12; i++) {
        const b = rbox(bw, bh, 0.26, new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.18 }), 0.012); b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0.02); g.add(b);
        const lab = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.8, bh * 0.28), std(rnd(k) > 0.5 ? "#ffffff" : "#1d1d24", 0.4)); lab.position.set(x + bw / 2, y + 0.02 + bh * 0.55, 0.152); g.add(lab);
        x += bw + 0.012;
      }
      x += 0.02; k++;
    }
  }
  for (const s of [-1, 1]) { const p = rbox(0.05, h, 0.48, frame, 0.01); p.position.set(s * w / 2, h / 2, 0); g.add(p); }
  return g;
};


/** a lottery / convenience store (after the "Why Cashiers Keep Winning" and "Winning Tickets" sets) */
export const buildStore = (): SetKit => {
  const root = new THREE.Group();
  // floor: pale speckled vinyl tiles (the reference floor), a little gloss
  const floorTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = "#e9e7e2"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2600; i++) { const c = ["#c9433b", "#3b7fc4", "#f2b33d", "#9aa0a8", "#5aa86a"][i % 5]; g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(rnd(i) * 1024, rnd(i + 7) * 1024, 3 + 3 * rnd(i + 3), 3 + 3 * rnd(i + 5)); }
    g.globalAlpha = 1; g.fillStyle = "rgba(120,110,100,0.35)"; for (let k = 0; k <= 4; k++) { g.fillRect(k * 256 - 2, 0, 4, 1024); g.fillRect(0, k * 256 - 2, 1024, 4); }
  }, [6, 6]);
  const floorN = normalTex(256, 256, (g) => { g.fillStyle = "#fff"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#000"; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256); g.filter = "blur(1px)"; g.drawImage(g.canvas, 0, 0); }, [24, 24], 3);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.28, normalMap: floorN, normalScale: new THREE.Vector2(0.6, 0.6) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  // walls: pale blue-grey store walls; the left wall is the yellow "OUR WINNERS" wall
  const wall = std("#cfd8e3", 0.85);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.2), wall); back.position.set(0, 1.6, -4.6); back.receiveShadow = true; root.add(back);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.2), wall); right.position.set(3.6, 1.6, 0.4); right.rotation.y = -Math.PI / 2; right.receiveShadow = true; root.add(right);
  const yellow = canvasTex(1024, 512, (g) => {
    g.fillStyle = "#f4c83a"; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,255,255,${0.06 * rnd(i)})`; g.beginPath(); g.arc(rnd(i + 1) * 1024, rnd(i + 2) * 512, 6 + 20 * rnd(i + 3), 0, 7); g.fill(); }
    g.fillStyle = "#1f8a86"; g.fillRect(0, 440, 1024, 72);   // teal skirting band
  });
  const left = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.2), new THREE.MeshStandardMaterial({ map: yellow, roughness: 0.8 })); left.position.set(-3.6, 1.6, 0.4); left.rotation.y = Math.PI / 2; left.receiveShadow = true; root.add(left);
  // "OUR WINNERS" with stars + framed winner posters on the yellow wall
  const ow = sign(2.6, 0.5, (g, W, H) => { word(g, "OUR WINNERS", W / 2, H / 2 + 4, 104, "#1d2c6e"); for (const x of [40, W - 40]) word(g, "★", x, H / 2, 70, "#1d2c6e"); });
  (ow.material as THREE.MeshStandardMaterial).transparent = true; ow.position.set(-3.58, 2.55, -1.0); ow.rotation.y = Math.PI / 2; root.add(ow);
  const NAMES = ["TRISH", "RAY", "BEV", "DWAYNE", "MARGE"], PRIZE = ["$10,000", "$25,000", "$50,000", "$5,000", "$100,000"];
  NAMES.forEach((n, i) => {
    const p = sign(0.42, 0.56, (g, W, H) => {
      g.fillStyle = "#1d2c6e"; g.fillRect(0, 0, W, H); g.fillStyle = "#ffffff"; g.fillRect(8, 8, W - 16, H - 16);
      g.fillStyle = ["#9fd3f4", "#f7c5d0", "#c9e7b8", "#ffe39a", "#d8c8f0"][i]; g.fillRect(16, 40, W - 32, H - 90);
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(W / 2, H * 0.42, 22, 0, 7); g.fill(); g.strokeStyle = "#271c22"; g.lineWidth = 4; g.stroke();   // a little winner head
      g.fillStyle = ["#d8302c", "#3f7fc4", "#5aa86a", "#f2b33d", "#8a5ac8"][i]; g.fillRect(W / 2 - 18, H * 0.42 + 22, 36, 36);
      word(g, PRIZE[i], W / 2, 26, 22, "#1d2c6e"); word(g, n, W / 2, H - 24, 22, "#271c22");
    });
    p.position.set(-3.57, 1.75, -3.0 + i * 0.62); p.rotation.y = Math.PI / 2; root.add(p);
  });
  // drop ceiling with light panels (top third of the frame in the reference interiors)
  const tiles = canvasTex(512, 512, (g) => { g.fillStyle = "#f1f0ec"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { g.fillStyle = "rgba(150,140,130,0.25)"; g.fillRect(rnd(i) * 512, rnd(i + 3) * 512, 2, 2); } g.fillStyle = "#b9bcc2"; g.fillRect(0, 0, 512, 8); g.fillRect(0, 0, 8, 512); }, [12, 12]);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(9, 12), new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.9 })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.2, 0.4); root.add(ceil);
  for (const [x, z] of [[-1.8, -3.2], [1.8, -3.2], [-1.8, -0.4], [1.8, -0.4], [-1.8, 2.4], [1.8, 2.4]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false })); p.rotation.x = Math.PI / 2; p.position.set(x, 3.19, z); root.add(p);
    const rim = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), std("#b9bcc2", 0.6)); rim.rotation.x = Math.PI / 2; rim.position.set(x, 3.195, z); root.add(rim);
  }
  // back wall: two gondolas of products + a "LOTTERY" header and a ticket dispenser board
  const g1 = shelfUnit(2.6, 2.0, 1); g1.position.set(-1.6, 0, -4.3); root.add(g1);
  const g2 = shelfUnit(2.6, 2.0, 2); g2.position.set(1.6, 0, -4.3); root.add(g2);
  const hdr = sign(1.6, 0.4, (g, W, H) => { g.fillStyle = "#d8302c"; g.fillRect(0, 0, W, H); g.fillStyle = "#ffffff"; g.fillRect(6, 6, W - 12, H - 12); word(g, "LOTTERY", W / 2, H / 2 + 4, 82, "#d8302c"); }, 0.15);
  hdr.position.set(0, 2.55, -4.55); root.add(hdr);
  const board = sign(1.9, 0.62, (g, W, H) => {
    g.fillStyle = "#2a2f3a"; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) { const x = 14 + (i % 6) * ((W - 28) / 6), y = 12 + Math.floor(i / 6) * ((H - 24) / 2), w = (W - 28) / 6 - 8, h = (H - 24) / 2 - 8;
      g.fillStyle = ["#3f8fe0", "#f2b33d", "#e2453c", "#5aa86a", "#f07aa0", "#8a5ac8"][i % 6]; g.fillRect(x, y, w, h); g.fillStyle = "#ffffff"; g.fillRect(x + 6, y + 8, w - 12, h * 0.25);
      word(g, `$${[1, 2, 5, 10, 20, 30][i % 6]}`, x + w / 2, y + h * 0.7, 26, "#ffffff"); }
  });
  board.position.set(0, 2.05, -4.25); root.add(board);
  // the counter (foreground layer) with a register showing READY and a lottery terminal
  const counter = new THREE.Group(); counter.position.set(0.3, 0, -1.6);
  const front = canvasTex(512, 256, (g) => { g.fillStyle = "#a8743f"; g.fillRect(0, 0, 512, 256); for (let x = 0; x < 512; x += 32) { g.fillStyle = "rgba(70,40,20,0.35)"; g.fillRect(x, 0, 3, 256); g.fillStyle = "rgba(255,230,190,0.08)"; g.fillRect(x + 6, 0, 10, 256); } });
  const CT = 0.74;   // counter top: waist height on the figures (their torso shows above it, as in the reference)
  const frontN = normalTex(512, 256, (g) => { g.fillStyle = "#888"; g.fillRect(0, 0, 512, 256); for (let x = 0; x < 512; x += 32) { g.fillStyle = "#000"; g.fillRect(x, 0, 4, 256); g.fillStyle = "#fff"; g.fillRect(x + 5, 0, 3, 256); } for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? 255 : 0},0,0,0.25)`; g.fillRect(rnd(i + 1) * 512, rnd(i + 2) * 256, 2, 30 + 40 * rnd(i + 3)); } }, [1, 1], 3);
  const body = rbox(3.0, CT - 0.04, 0.7, new THREE.MeshStandardMaterial({ map: front, roughness: 0.45, normalMap: frontN }), 0.03); body.position.y = (CT - 0.04) / 2; counter.add(body);
  const top = rbox(3.15, 0.07, 0.85, std("#8e949c", 0.22, { metalness: 0.1 }), 0.02); top.position.y = CT; counter.add(top);
  const reg = new THREE.Group(); reg.position.set(-0.75, CT + 0.035, 0.05);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 16), std("#3a3f4a", 0.3, { metalness: 0.4 })); pole.position.y = 0.14; reg.add(pole);
  const scr = rbox(0.42, 0.28, 0.06, std("#2b303a", 0.3), 0.02); scr.position.y = 0.36; scr.rotation.x = -0.25; reg.add(scr);
  const ready = sign(0.36, 0.2, (g, W, H) => { g.fillStyle = "#0f3b34"; g.fillRect(0, 0, W, H); word(g, "READY", W / 2, H / 2 + 2, 30, "#4ff2b0"); }, 0.9);
  ready.position.set(0, 0.36, 0.035); ready.rotation.x = -0.25; reg.add(ready);
  counter.add(reg);
  const term = new THREE.Group(); term.position.set(0.8, CT, -0.05);
  const tb = rbox(0.55, 0.7, 0.42, std("#1f2228", 0.35), 0.03); tb.position.y = 0.35; term.add(tb);
  const tsign = sign(0.6, 0.18, (g, W, H) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); word(g, "LOTTERY", W / 2, H / 2 + 2, 34, "#d8302c"); }, 0.2); tsign.position.set(0, 0.8, 0.0); term.add(tsign);
  const tscr = sign(0.4, 0.28, (g, W, H) => { g.fillStyle = "#102a7a"; g.fillRect(0, 0, W, H); word(g, "$0.00", W / 2, H * 0.42, 26, "#7ff0a0"); word(g, "ACCEPTED", W / 2, H * 0.75, 12, "#ffffff"); }, 0.9);
  tscr.position.set(0, 0.42, 0.215); term.add(tscr);
  // the story light (P107): the screen flips to WINNER! in one frame and its glow grows
  const tscrWin = sign(0.4, 0.28, (g, W, H) => { g.fillStyle = "#ffd23a"; g.fillRect(0, 0, W, H); word(g, "WINNER!", W / 2, H * 0.45, 26, "#d8302c"); word(g, "$500,000", W / 2, H * 0.78, 16, "#1d2c6e"); }, 1.0);
  tscrWin.position.set(0, 0.42, 0.217); tscrWin.visible = false; term.add(tscrWin);
  const tGlow = halo(1.1, "#ffd76a", 0.9); tGlow.position.set(0, 0.42, 0.3); tGlow.visible = false; term.add(tGlow);
  counter.add(term);
  const mat = rbox(0.5, 0.01, 0.32, std("#2754a8", 0.6), 0.005); mat.position.set(0.1, CT + 0.04, 0.1); counter.add(mat);
  root.add(counter);
  // pendant lamp over the counter with a halo (P182)
  const lamp = new THREE.Group(); lamp.position.set(-0.4, 2.55, -1.9);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.34, 0.24, 32, 1, true), std("#1f6b48", 0.3, { side: THREE.DoubleSide })); lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff4d6", toneMapped: false })); bulb.position.y = -0.08; lamp.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7), new THREE.MeshBasicMaterial({ color: "#2a2228" })); cord.position.y = 0.45; lamp.add(cord);
  const hl = halo(0.75); hl.position.y = -0.1; lamp.add(hl);
  const pl = new THREE.PointLight("#ffd9a0", 3, 4, 1.6); pl.position.y = -0.2; lamp.add(pl);
  root.add(lamp);
  // foreground: a fern in a pot and a newspaper stand by the door side; a door with an EXIT sign on the right wall
  const plant = new THREE.Group(); plant.position.set(-2.2, 0, 1.6);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 32), std("#c46a3e", 0.55)); pot.position.y = 0.21; pot.castShadow = true; plant.add(pot);
  const leaf = std("#4f9a4a", 0.45);
  for (let i = 0; i < 14; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.6, 8), leaf); const a = (i / 14) * Math.PI * 2; l.position.set(Math.cos(a) * 0.14, 0.62, Math.sin(a) * 0.14); l.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); l.castShadow = true; plant.add(l); }
  root.add(plant);
  const door = new THREE.Group(); door.position.set(3.58, 0, -2.2); door.rotation.y = -Math.PI / 2;
  const df = rbox(1.1, 2.25, 0.06, std("#e9e6e0", 0.4), 0.02); df.position.y = 1.125; door.add(df);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.9), new THREE.MeshBasicMaterial({ color: "#f6fbff", toneMapped: false })); glass.position.set(0, 1.12, 0.04); door.add(glass);
  const exit = sign(0.5, 0.16, (g, W, H) => { g.fillStyle = "#c8282a"; g.fillRect(0, 0, W, H); word(g, "EXIT", W / 2, H / 2 + 2, 34, "#ffffff"); }, 0.8); exit.position.set(0, 2.45, 0.04); door.add(exit);
  root.add(door);
  // ---- set dressing (reference stores are full: scanner, register, ticket rack, cups, posters, a clock, foreground racks)
  const metal = std("#3a3f4a", 0.3, { metalness: 0.5 }), dark = std("#24262c", 0.35);
  // wood wainscot along the back and right walls (the reference store: plaster over wood)
  const wains = canvasTex(512, 128, (g) => { g.fillStyle = "#9a6a3e"; g.fillRect(0, 0, 512, 128); for (let x = 0; x < 512; x += 40) { g.fillStyle = "rgba(60,30,10,0.35)"; g.fillRect(x, 0, 3, 128); g.fillStyle = "rgba(255,220,170,0.1)"; g.fillRect(x + 6, 0, 12, 128); } g.fillStyle = "#6e4426"; g.fillRect(0, 0, 512, 10); }, [6, 1]);
  for (const [w, x, z, ry] of [[9, 0, -4.585, 0], [10, 3.585, 0.4, -Math.PI / 2]] as const) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.9), new THREE.MeshStandardMaterial({ map: wains, roughness: 0.5 })); p.position.set(x, 0.45, z); p.rotation.y = ry; p.receiveShadow = true; root.add(p); }
  // a clock above the shelves and two posters on the right wall
  const clock = new THREE.Group(); clock.position.set(-1.6, 2.55, -4.55);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 40), std("#c33a32", 0.3)); rim.rotation.x = Math.PI / 2; clock.add(rim);
  const face = sign(0.38, 0.38, (g, W, H) => { g.fillStyle = "#fffdf6"; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill(); g.strokeStyle = "#271c22"; g.lineCap = "round";
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * W * 0.38, H / 2 + Math.sin(a) * H * 0.38); g.lineTo(W / 2 + Math.cos(a) * W * 0.44, H / 2 + Math.sin(a) * H * 0.44); g.stroke(); }
    g.lineWidth = 7; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 + W * 0.2, H / 2 - H * 0.12); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(W / 2, H / 2); g.lineTo(W / 2 - W * 0.05, H / 2 - H * 0.34); g.stroke(); });
  (face.material as THREE.MeshStandardMaterial).transparent = true; face.position.z = 0.032; clock.add(face); root.add(clock);
  const posters: [string, string, string, number][] = [["WIN", "BIG!", "#d8302c", -0.9], ["PLAY", "HERE", "#2f7fd0", 0.2]];
  posters.forEach(([a, b, col, z]) => { const p = sign(0.7, 0.95, (g, W, H) => { g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = "#ffffff"; g.fillRect(10, 10, W - 20, H - 20); g.fillStyle = col; g.fillRect(18, 18, W - 36, H * 0.55);
    word(g, a, W / 2, H * 0.22, 54, "#ffffff"); word(g, b, W / 2, H * 0.43, 54, "#ffd23a", "#271c22", 6); word(g, "$1,000,000", W / 2, H * 0.78, 26, col); });
    p.position.set(3.57, 1.75, z); p.rotation.y = -Math.PI / 2; root.add(p); });
  // on the counter: a barcode scanner in its stand, a pen cup, a bell, a ticket dispenser with coloured rolls, papers
  const scan = new THREE.Group(); scan.position.set(-1.25, CT + 0.035, -0.1); scan.rotation.y = 0.5;
  const sh1 = rbox(0.09, 0.22, 0.09, dark, 0.03); sh1.position.y = 0.11; sh1.rotation.z = 0.25; scan.add(sh1);
  const sh2 = rbox(0.12, 0.11, 0.2, dark, 0.03); sh2.position.set(0.04, 0.25, 0.04); scan.add(sh2);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.06), new THREE.MeshBasicMaterial({ color: "#ff4a3a", toneMapped: false })); win.position.set(0.04, 0.25, 0.141); scan.add(win);
  counter.add(scan);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.12, 24), std("#2f7fd0", 0.3)); cup.position.set(-0.2, CT + 0.095, 0.2); cup.castShadow = true; counter.add(cup);
  for (let i = 0; i < 3; i++) { const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), std(["#d8302c", "#22305e", "#f2b33d"][i], 0.4)); pen.position.set(-0.2 + (i - 1) * 0.015, CT + 0.17, 0.2); pen.rotation.z = (i - 1) * 0.2; pen.userData.clutter = true; counter.add(pen); }
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std("#d8b24a", 0.15, { metalness: 0.9 })); bell.position.set(0.35, CT + 0.035, 0.28); bell.castShadow = true; counter.add(bell);
  const disp = new THREE.Group(); disp.position.set(-1.05, CT + 0.035, 0.12); disp.rotation.y = 0.3;   // at the counter end, clear of the cashier
  const box = rbox(0.74, 0.38, 0.28, std("#d8302c", 0.35), 0.02); box.position.set(0, 0.19, -0.05); disp.add(box); const glassF = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.3), new THREE.MeshPhysicalMaterial({ color: "#eaf6ff", roughness: 0.05, transparent: true, opacity: 0.35, clearcoat: 1 })); glassF.position.set(0, 0.19, 0.095); disp.add(glassF);
  const rolls: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 20), std(["#3f8fe0", "#f2b33d", "#e2453c", "#5aa86a", "#f07aa0", "#8a5ac8"][i], 0.35)); roll.rotation.x = Math.PI / 2; roll.position.set(-0.28 + i * 0.112, 0.19, 0.0); roll.castShadow = true; disp.add(roll); rolls.push(roll); }
  // a "3 LEFT!" tag that the story pops on the dispenser
  const leftTag = sign(0.3, 0.14, (g, W, H) => { g.fillStyle = "#ffd23a"; g.fillRect(0, 0, W, H); g.strokeStyle = "#271c22"; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); word(g, "3 LEFT!", W / 2, H / 2 + 2, 30, "#d8302c"); });
  leftTag.position.set(0.1, 0.44, 0.1); leftTag.visible = false; disp.add(leftTag);
  counter.add(disp);
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.004, 0.29), std("#f8f6f0", 0.8)); p.position.set(0.5, CT + 0.04 + i * 0.004, 0.2); p.rotation.y = 0.2 + i * 0.12; p.castShadow = p.receiveShadow = true; p.userData.clutter = true; counter.add(p); }
  // a snack rack in the near foreground (the reference frames keep a foreground layer, P049)
  const rack = new THREE.Group(); rack.position.set(-1.9, 0, 1.25); rack.rotation.y = 0.35;
  for (let r = 0; r < 4; r++) { const sh = rbox(0.7, 0.03, 0.35, metal, 0.01); sh.position.y = 0.25 + r * 0.32; rack.add(sh);
    for (let i = 0; i < 4; i++) { const bag = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), new THREE.MeshPhysicalMaterial({ color: PRODUCT[(r * 3 + i) % PRODUCT.length], roughness: 0.25, clearcoat: 0.8 })); bag.scale.set(0.8, 1.1, 0.45); bag.position.set(-0.25 + i * 0.165, 0.37 + r * 0.32, 0); bag.castShadow = true; rack.add(bag); } }
  for (const s of [-1, 1]) { const p = rbox(0.03, 1.4, 0.03, metal, 0.01); p.position.set(s * 0.35, 0.7, -0.15); rack.add(p); }
  root.add(rack);
  // baked contact darkening where surfaces meet, and soft contact shadows under the big things
  for (const [w, x, z, ry] of [[9, 0, -4.6, 0], [10, 3.6, 0.4, -Math.PI / 2], [10, -3.6, 0.4, Math.PI / 2]] as const) {
    const fl = aoStrip(w, 0.55, 0.38); fl.rotation.set(-Math.PI / 2, ry, 0, "YXZ"); fl.position.set(x + Math.sin(ry) * 0.275, 0.003, z + Math.cos(ry) * 0.275); root.add(fl);
    const wl = aoStrip(w, 0.45, 0.32); wl.rotation.set(0, ry, Math.PI); wl.position.set(x + Math.sin(ry) * 0.004, 0.225, z + Math.cos(ry) * 0.004); root.add(wl);
    const cl = aoStrip(w, 0.5, 0.28); cl.rotation.set(0, ry, 0); cl.position.set(x + Math.sin(ry) * 0.004, 3.2 - 0.25, z + Math.cos(ry) * 0.004); root.add(cl);
  }
  const cb = contactBlob(3.6, 1.3, 0.42); cb.position.set(0.3, 0.004, -1.6); root.add(cb);
  for (const x of [-1.6, 1.6]) { const b = contactBlob(2.9, 0.9, 0.35); b.position.set(x, 0.004, -4.25); root.add(b); }
  const rb = contactBlob(0.9, 0.6, 0.35); rb.position.set(-1.9, 0.004, 1.2); root.add(rb);
  // lights: cool sky-ish ambient (shadows lean blue, P073) + one warm dominant key from the ceiling front (soft shadows),
  // and a warm pool over the counter so the edges of the frame fall off (dark corners follow the lit scene, P122)
  root.add(new THREE.HemisphereLight("#dfe9ff", "#b7a894", 0.7));
  const pool = new THREE.SpotLight("#ffd9a8", 14, 9, 0.7, 0.9, 1.4); pool.position.set(0.2, 3.1, -0.6); pool.target.position.set(0.2, 0.6, -1.9); root.add(pool, pool.target);
  const key = new THREE.DirectionalLight("#fff1dc", 2.0); key.position.set(-2.5, 6, 4.5); key.target.position.set(0, 0.8, -1.8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 25;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6; root.add(key, key.target);
  // marks: where the figures stand
  const marks = { kyle: new THREE.Vector3(0.35, 0, -2.25), customer: new THREE.Vector3(-0.55, 0, -0.75), guard: new THREE.Vector3(-2.3, 0, -2.6) };
  const clutter = new THREE.Group(); [cup, bell].forEach((o) => clutter.add(o)); counter.children.filter((o) => o.userData.clutter).forEach((o) => clutter.add(o)); counter.add(clutter);
  return { root, marks, fog: new THREE.Fog("#e6e9ee", 9, 26), bg: new THREE.Color("#dfe4ea"), parts: { tscr, tscrWin, tGlow, disp, roll5: rolls[2], leftTag, clutter, counter }, CT };
};

// ---------------- exterior: a sunlit fort in a grass field (after "How One Cart Stopped an Entire Army") ----------------
// Sunlit exteriors are 40 % of shots (P175): saturated blue sky with white cumulus (P067), green hills fading into a
// blue haze, tall grass tufts right up to the lens (deep staging, P049), stone and wood with soft sun shadows, and
// the figures cast their shadows here (18 of 25 sunlit exteriors, P178).

// Sky measured on 7 sunlit originals (study/sets): frame top #2e76c5-#1b7fe0, a quarter down #62b2f9, just above the
// horizon #a8d7fc. The camera looks near level, so the whole ramp has to happen in the first ~30 deg of elevation
// (the old ramp spread over 90 deg and the frame only ever showed its pale bottom: #9ac3ee at the frame top).
// Equirect rows: 512 = horizon, 0 = zenith, so elevation e deg sits at row 512 - e / 90 * 512.
const SKY_STOPS: [number, string][] = [[0, "#b4dcfc"], [3, "#9fd0fb"], [8, "#6fb4f5"], [15, "#4692e4"], [24, "#2e76d0"], [40, "#2466c0"], [90, "#1d56ad"]];
const skyTex = () => canvasTex(2048, 1024, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512);
  for (const [e, c] of [...SKY_STOPS].reverse()) gr.addColorStop(1 - e / 90, c);
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 512); g.fillStyle = SKY_STOPS[0][1]; g.fillRect(0, 512, 2048, 512);
});
// Cumulus as separate painted sprites in front of the sky (P067): crisp lobed tops, white crown, lavender-grey belly,
// flat soft base, no outline (cloudHD, measured for the bridge on the same references). Placed between the hills
// (r 75) and the sky sphere (r 140), at 5-20 deg elevation, so they read as big clouds far away, not a smear.
const addClouds = (root: THREE.Group) => {
  const maps = [0, 1, 2, 3].map((k) => cloudHD(k));
  // the fort shots look toward -z (azimuth -90 deg) and see sky from ~10 deg (wall top) to ~22 deg, so most clouds
  // go in that arc and band; a few more round the rest of the horizon for wide or turned shots
  for (let i = 0; i < 20; i++) {
    const front = i < 12;
    const a = front ? -Math.PI / 2 + (i / 11 - 0.5) * 1.5 + (rnd(i * 7.3) - 0.5) * 0.12 : ((i - 12) / 8) * Math.PI * 2 + rnd(i * 7.3) * 0.4;
    const d = 105 + rnd(i * 3.7) * 25, el = (front ? 11 + rnd(i * 5.1) * 8 : 5 + rnd(i * 5.1) * 12) * Math.PI / 180;   // centres below the frame top (~24 deg): a cloud above it showed only its flat base as a white strip
    const w = 26 + rnd(i * 9.2) * 26;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: maps[i % 4], transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(Math.cos(a) * d, 2 + Math.tan(el) * d, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
    m.lookAt(0, m.position.y, 0); m.renderOrder = -1;   // layer 0: the Rick scenes render only layer 0 (no world ink pass)
    root.add(m);
  }
};
const hillsTex = () => canvasTex(2048, 512, (g) => {
  g.clearRect(0, 0, 2048, 512);
  const layer = (base: number, amp: number, col: string, seed: number) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 512);
    for (let x = 0; x <= 2048; x += 8) { const t = x / 2048 * Math.PI * 2; g.lineTo(x, base - amp * (0.55 * Math.sin(t * 3 + seed) + 0.3 * Math.sin(t * 7 + seed * 2) + 0.15 * Math.sin(t * 17 + seed * 3))); }
    g.lineTo(2048, 512); g.closePath(); g.fill();
  };
  layer(250, 120, "#9ec3d8", 1);   // far mountains in the haze
  layer(330, 70, "#7fae7c", 2);    // mid hills, half in haze
  layer(400, 40, "#5f9a4c", 3);    // near hills
  for (let i = 0; i < 260; i++) { const x = rnd(i) * 2048, y = 360 + rnd(i + 3) * 120; g.fillStyle = "rgba(40,90,40,0.55)"; g.beginPath(); g.arc(x, y, 4 + 6 * rnd(i + 5), 0, 7); g.fill(); }   // tree dots
  g.fillStyle = "#5f9a4c"; g.fillRect(0, 440, 2048, 72);
});
/** stone blocks shared by the colour map and the height map (k = scale: 1 for 1024 x 512, 0.5 for the normal map) */
const STONE_ROWS = (() => {
  const rows: { y: number; blocks: { x: number; w: number; c: number }[] }[] = [];
  for (let r = 0; r < 8; r++) {
    const blocks: { x: number; w: number; c: number }[] = []; const x0 = -rnd(r * 5.3) * 120, end = 1024 + x0; let x = x0;
    for (let i = 0; x < end - 1; i++) {   // the row ends exactly 1024 px after it starts, so the copies at +-1024 tile
      let w = 90 + rnd(r * 31 + i * 7) * 90; if (end - (x + w) < 90) w = end - x; blocks.push({ x, w, c: r * 37 + i }); x += w;
    }
    rows.push({ y: r * 64, blocks });
  }
  return rows;
})();
const rrect = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const paintStone = (g: CanvasRenderingContext2D, k: number, height = false) => {
  const pal = ["#cfc6b4", "#c3bba9", "#d8d0bf", "#bab3a6", "#cbc0aa", "#c6c3b9"];
  g.fillStyle = height ? "#000" : "#8f877b"; g.fillRect(0, 0, 1024 * k, 512 * k);
  for (const row of STONE_ROWS) for (const bl of row.blocks) for (const dx of [0, -1024, 1024]) {
    const x = (bl.x + dx + 5) * k, y = (row.y + 5) * k, w = (bl.w - 10) * k, h = 54 * k, R = 11 * k, c = bl.c;
    if (x > 1024 * k || x + w < 0) continue;
    if (height) {   // pillow: high in the middle, rounded off at the edges
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, "#d8d8d8"); gr.addColorStop(0.3, "#fff"); gr.addColorStop(1, "#b0b0b0");
      g.fillStyle = gr; rrect(g, x, y, w, h, R); g.fill(); continue;
    }
    const base = new THREE.Color(pal[Math.floor(rnd(c * 1.7) * pal.length)]).multiplyScalar(0.94 + 0.12 * rnd(c * 2.9));
    g.fillStyle = "#" + base.getHexString(); rrect(g, x, y, w, h, R); g.fill();
    g.save(); rrect(g, x, y, w, h, R); g.clip();
    const sh = g.createLinearGradient(0, y, 0, y + h);   // light rim on top, soft dark bottom (pillow)
    sh.addColorStop(0, "rgba(255,250,236,0.55)"); sh.addColorStop(0.16, "rgba(255,250,236,0.12)"); sh.addColorStop(0.7, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(60,48,36,0.32)");
    g.fillStyle = sh; g.fillRect(x, y, w, h);
    const sd = g.createLinearGradient(x, 0, x + w, 0);   // a little darker at the right end
    sd.addColorStop(0, "rgba(255,250,236,0.10)"); sd.addColorStop(0.85, "rgba(0,0,0,0)"); sd.addColorStop(1, "rgba(60,48,36,0.18)");
    g.fillStyle = sd; g.fillRect(x, y, w, h);
    for (let i = 0; i < 5 + Math.floor(rnd(c * 4.1) * 9); i++) {   // pits
      g.fillStyle = `rgba(95,84,70,${0.18 + 0.2 * rnd(c * 9 + i)})`; g.beginPath();
      g.ellipse(x + rnd(c * 11 + i) * w, y + 10 * k + rnd(c * 13 + i) * (h - 14 * k), (1.5 + 3 * rnd(c * 17 + i)) * k, (1.2 + 2 * rnd(c * 19 + i)) * k, 0, 0, 7); g.fill();
    }
    if (rnd(c * 6.7) < 0.18) {   // a hairline crack
      g.strokeStyle = "rgba(80,68,56,0.55)"; g.lineWidth = 1.6 * k; g.beginPath(); let cx = x + w * (0.2 + 0.6 * rnd(c * 3.1)), cy = y + 2;
      g.moveTo(cx, cy); for (let j = 0; j < 4; j++) { cx += (rnd(c * 23 + j) - 0.5) * 18 * k; cy += h / 4; g.lineTo(cx, cy); } g.stroke();
    }
    if (rnd(c * 8.3) < 0.2) {   // a chipped corner
      g.fillStyle = "#8f877b"; g.beginPath(); const cx = rnd(c) < 0.5 ? x : x + w; g.moveTo(cx, y + h); g.lineTo(cx + (cx === x ? 14 : -14) * k, y + h); g.lineTo(cx, y + h - 11 * k); g.fill();
    }
    g.restore();
  }
};
/** planks after the originals' deck, pier and crates: warm orange-brown boards of slightly different tones, dark
 *  seams with a light line under them, fine wavy grain, the odd knot, a row of nail heads near each end */
export const woodPlanks = (n = 5, rep: [number, number] = [1, 1]) => canvasTex(512, 512, (g) => {
  const pal = ["#b67e49", "#a87142", "#c08a53", "#9e6a3c", "#b47a45"], ph = 512 / n;
  for (let i = 0; i < n; i++) {
    const y = i * ph; g.fillStyle = pal[Math.floor(rnd(i * 3.3 + n) * pal.length)]; g.fillRect(0, y, 512, ph);
    for (let j = 0; j < 14; j++) {   // grain
      const gy = y + 4 + rnd(i * 41 + j) * (ph - 8), a = 0.1 + 0.18 * rnd(i * 43 + j);
      g.strokeStyle = rnd(i * 47 + j) < 0.6 ? `rgba(92,56,28,${a})` : `rgba(255,214,160,${a * 0.8})`; g.lineWidth = 1 + 1.5 * rnd(i * 53 + j);
      g.beginPath(); for (let x = 0; x <= 512; x += 16) { const yy = gy + 2.2 * Math.sin(x / (40 + 30 * rnd(i + j)) + j); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke();
    }
    if (rnd(i * 5.9 + n) < 0.5) { const kx = 60 + rnd(i * 7.1) * 390, ky = y + ph * (0.3 + 0.4 * rnd(i * 2.2)); g.fillStyle = "rgba(90,52,26,0.55)"; g.beginPath(); g.ellipse(kx, ky, 9, 4.5, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(90,52,26,0.3)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, 18, 8, 0, 0, 7); g.stroke(); }
    const top = g.createLinearGradient(0, y, 0, y + ph); top.addColorStop(0, "rgba(255,226,180,0.22)"); top.addColorStop(0.2, "rgba(0,0,0,0)"); top.addColorStop(1, "rgba(60,34,16,0.22)");
    g.fillStyle = top; g.fillRect(0, y, 512, ph);
    for (const nx of [22, 490]) for (const nyk of [0.3, 0.7]) { g.fillStyle = "#4a3322"; g.beginPath(); g.arc(nx, y + ph * nyk, 3.2, 0, 7); g.fill(); g.fillStyle = "rgba(255,230,190,0.5)"; g.beginPath(); g.arc(nx - 1, y + ph * nyk - 1, 1.2, 0, 7); g.fill(); }
    g.fillStyle = "#4b2e17"; g.fillRect(0, y, 512, 3); g.fillStyle = "rgba(255,220,170,0.28)"; g.fillRect(0, y + 3, 512, 1.5);
  }
}, rep);
/** grime at the foot of a wall: earth-brown darkening that fades upward, with moss patches along the bottom */
const wallFoot = (w: number, h: number) => {
  const t = canvasTex(1024, 128, (g) => {
    g.clearRect(0, 0, 1024, 128);
    const gr = g.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, "rgba(58,48,32,0.55)"); gr.addColorStop(0.5, "rgba(70,60,40,0.18)"); gr.addColorStop(1, "rgba(70,60,40,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 90; i++) { const x = rnd(i * 2.1) * 1024, r = 6 + 16 * rnd(i * 3.7), y = 128 - r * (0.3 + 0.6 * rnd(i * 5.3)); g.fillStyle = ["rgba(86,120,52,0.75)", "rgba(104,138,60,0.7)", "rgba(70,100,44,0.7)"][i % 3]; g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.strokeStyle = "rgba(60,46,30,0.35)"; g.lineWidth = 2; const x = rnd(i * 9.7) * 1024; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + (rnd(i) - 0.5) * 6, 128 - 20 - 50 * rnd(i * 1.3)); g.stroke(); }   // rain streaks
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.receiveShadow = true; return m;
};
/** mow: [x0, x1, z0, z1] - a patch where the grass is cut short so feet on it stay visible */
export const buildFort = (opts: { mow?: [number, number, number, number] } = {}): SetKit => {
  const root = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(140, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, toneMapped: false }));
  sky.rotation.y = 1.2; root.add(sky); addClouds(root);
  const hills = new THREE.Mesh(new THREE.CylinderGeometry(75, 75, 26, 64, 1, true), new THREE.MeshBasicMaterial({ map: hillsTex(), side: THREE.BackSide, transparent: true, alphaTest: 0.02, fog: false }));
  hills.position.y = 9; root.add(hills);
  // ground: grass with a worn dirt path to the gate
  const grassTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = "#5ea83f"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 9000; i++) { const v = rnd(i); g.fillStyle = v > 0.66 ? "#7cc24e" : v > 0.33 ? "#4c8f34" : "#69b245"; g.fillRect(rnd(i + 1) * 1024, rnd(i + 2) * 1024, 2 + 3 * rnd(i + 3), 6 + 10 * rnd(i + 4)); }
  }, [14, 14]);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; root.add(ground);
  const dirt = canvasTex(256, 1024, (g) => {
    g.clearRect(0, 0, 256, 1024);
    for (let i = 0; i < 5200; i++) { const y = rnd(i) * 1024, half = 78 + 16 * Math.sin(y / 90); const x = 128 + (rnd(i + 1) - 0.5) * 2 * half * Math.sqrt(rnd(i + 9)); g.fillStyle = ["#c9a272", "#b8905f", "#d6b17f", "#a8814f"][i % 4]; g.beginPath(); g.arc(x, y, 3 + 5 * rnd(i + 2), 0, 7); g.fill(); }
  });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 18), new THREE.MeshStandardMaterial({ map: dirt, transparent: true, roughness: 0.95, depthWrite: false }));
  path.rotation.x = -Math.PI / 2; path.position.set(1.2, 0.01, 2); path.receiveShadow = true; root.add(path);
  // pebbles along the path
  const peb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), std("#ffffff", 0.7), 160);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < 160; i++) {
    const s = 0.03 + 0.06 * rnd(i + 40), x = 1.2 + (rnd(i) - 0.5) * 3.6, z = -5 + rnd(i + 9) * 14;
    q.setFromEuler(new THREE.Euler(rnd(i + 1) * 3, rnd(i + 2) * 3, 0)); mtx.compose(new THREE.Vector3(x, s * 0.4, z), q, new THREE.Vector3(s, s * 0.7, s)); peb.setMatrixAt(i, mtx);
    peb.setColorAt(i, col.set(["#b6b1a6", "#9c968b", "#c9c2b4", "#8e8a82"][i % 4]));
  }
  peb.castShadow = peb.receiveShadow = true; root.add(peb);
  // lush grass (reference: dense varied blades right up to the lens): curved tapered blades, dark at the root and
  // light at the tip, many shades, thickest near the camera; plus a few small flowers
  const bladeGeo = (() => {
    const geo = new THREE.PlaneGeometry(0.035, 1, 1, 5); geo.translate(0, 0.5, 0);
    const p = geo.attributes.position, cols: number[] = [];
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 0.92)); p.setZ(i, 0.22 * y * y); const v = 0.45 + 0.55 * y; cols.push(v, v, v); }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals(); return geo;
  })();
  const N = 42000, blades = new THREE.InstancedMesh(bladeGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), N);
  let n = 0;
  for (let i = 0; n < N && i < N * 3; i++) {
    const near = rnd(i * 7.7) < 0.45, x = (rnd(i * 1.7) - 0.5) * (near ? 9 : 24), z = near ? 1 + rnd(i * 2.9) * 7.5 : -5.3 + rnd(i * 2.9) * 13;
    if (Math.abs(x - 1.2 - 0.25 * Math.sin(z)) < 1.35 + 0.15 * rnd(i)) continue;
    const mown = opts.mow && x > opts.mow[0] && x < opts.mow[1] && z > opts.mow[2] && z < opts.mow[3];
    const h = (0.14 + 0.3 * rnd(i * 3.3)) * (z > 2 ? 1.3 : 1) * (mown ? 0.28 : 1);
    q.setFromEuler(new THREE.Euler((rnd(i) - 0.5) * 0.5, rnd(i + 1) * 6.28, (rnd(i + 2) - 0.5) * 0.5));
    mtx.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(0.8 + 0.6 * rnd(i + 5), h, 1)); blades.setMatrixAt(n, mtx);
    blades.setColorAt(n, col.set(["#7fd04e", "#5cb23b", "#9be05e", "#4a9a33", "#b2e66a", "#6cc046"][Math.floor(rnd(i * 5.1) * 6)])); n++;
  }
  blades.count = n; blades.receiveShadow = true; root.add(blades);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), std("#ffffff", 0.5), 500);
  for (let i = 0; i < 500; i++) { let x = (rnd(i * 9.1) - 0.5) * 20, z = -5 + rnd(i * 4.3) * 13; if (Math.abs(x - 1.2) < 1.6) x += 3.2 * Math.sign(x - 1.2 || 1);
    const low = opts.mow && x > opts.mow[0] && x < opts.mow[1] && z > opts.mow[2] && z < opts.mow[3];   // sit in the short grass, not float over it
    mtx.compose(new THREE.Vector3(x, low ? 0.03 + 0.03 * rnd(i) : 0.12 + 0.15 * rnd(i), z), q.identity(), new THREE.Vector3(1, 0.7, 1)); flowers.setMatrixAt(i, mtx); flowers.setColorAt(i, col.set(["#ffffff", "#ffe066", "#ffb3c7", "#ffffff"][i % 4])); }
  root.add(flowers);  // the fort wall: stone blocks, crenellations, an arched gate, blue banners, two towers with red roofs
  // Stone after the originals' paving and walls (study/work/surf_zoom.jpg): pillow-shaped blocks with rounded corners,
  // uneven widths, a light rim on the top edge and a soft dark one at the bottom, wide soft grey mortar, small pits
  // and the odd crack or chipped corner; warm and cool beige-greys mixed. Was: one tone, hard rectangles, thin joints.
  const stone = canvasTex(1024, 512, (g) => paintStone(g, 1), [5, 1.4]);
  const stoneN = normalTex(512, 256, (g) => paintStone(g, 0.5, true), [5, 1.4], 3);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stone, roughness: 0.85, normalMap: stoneN, normalScale: new THREE.Vector2(1.2, 1.2) });
  const wallW = 18, wallH = 3.4;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(wallW, wallH, 1.1), stoneMat); wall.position.set(0, wallH / 2, -6); wall.castShadow = wall.receiveShadow = true; root.add(wall);
  const foot = wallFoot(wallW, 0.7); foot.position.set(0, 0.35, -5.447); root.add(foot);   // behind the gate (-5.44) and banners
  for (let x = -wallW / 2 + 0.35; x < wallW / 2; x += 0.95) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 1.1), stoneMat); m.position.set(x, wallH + 0.25, -6); m.castShadow = true; root.add(m); }
  const gate = sign(2.2, 2.9, (g, W, H) => {
    g.clearRect(0, 0, W, H); const r = W / 2 - 30;
    g.fillStyle = "#6f7276"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, r + 40); g.arc(W / 2, r + 40, W / 2, Math.PI, 0); g.lineTo(W, H); g.closePath(); g.fill();   // voussoir ring
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#1c1a1e"); gr.addColorStop(1, "#3a332c");
    g.fillStyle = gr; g.beginPath(); g.moveTo(30, H); g.lineTo(30, r + 40); g.arc(W / 2, r + 40, r, Math.PI, 0); g.lineTo(W - 30, H); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,220,150,0.25)"; g.fillRect(W / 2 - 60, H - 160, 120, 160);   // light through the far side
  });
  (gate.material as THREE.MeshStandardMaterial).transparent = true; gate.position.set(1.2, 1.45, -5.44); root.add(gate);
  for (const x of [-2.4, 4.6]) {
    const b = sign(0.75, 1.6, (g, W, H) => {
      g.fillStyle = "#1f3f9a"; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W / 2, H - 50); g.lineTo(0, H); g.closePath(); g.fill();
      g.fillStyle = "#f3c43a"; g.fillRect(0, 0, W, 18);
      g.strokeStyle = "#ffffff"; g.lineWidth = 12; g.lineCap = "round"; g.beginPath(); g.moveTo(W * 0.3, H * 0.25); g.bezierCurveTo(W * 0.9, H * 0.3, W * 0.1, H * 0.55, W * 0.7, H * 0.65); g.stroke();   // a white dragon stroke
      g.fillStyle = "#ffffff"; g.beginPath(); g.arc(W * 0.3, H * 0.25, 16, 0, 7); g.fill();
    });
    (b.material as THREE.MeshStandardMaterial).transparent = true; (b.material as THREE.MeshStandardMaterial).alphaTest = 0.1; b.position.set(x, 2.45, -5.43); b.castShadow = true; root.add(b);
  }
  for (const x of [-7.5, 7.5]) {
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 5.2, 28), stoneMat); tw.position.set(x, 2.6, -6.2); tw.castShadow = tw.receiveShadow = true; root.add(tw);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.9, 28), std("#c8402e", 0.45)); roof.position.set(x, 6.15, -6.2); roof.castShadow = true; root.add(roof);
  }
  // a wooden hand cart by the path (life-size against the figures, P180)
  const cart = new THREE.Group(); cart.position.set(-2.2, 0, -2.8); cart.rotation.y = 0.5;
  const plank = new THREE.MeshStandardMaterial({ map: woodPlanks(4), roughness: 0.6 });
  const bed = rbox(1.5, 0.12, 0.9, plank, 0.02); bed.position.y = 0.62; cart.add(bed);
  for (const s of [-1, 1]) { const side = rbox(1.5, 0.32, 0.06, plank, 0.015); side.position.set(0, 0.82, s * 0.45); cart.add(side); }
  for (const s of [-1, 1]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 10, 28), std("#6b4424", 0.6)); wh.position.set(0, 0.38, s * 0.53); wh.castShadow = true; cart.add(wh);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7), std("#6b4424", 0.6)); sp.position.copy(wh.position); sp.rotation.z = (k * Math.PI) / 6; cart.add(sp); } }
  for (const s of [-1, 1]) { const h = rbox(1.3, 0.06, 0.06, plank, 0.02); h.position.set(1.25, 0.62, s * 0.32); h.rotation.z = -0.2; cart.add(h); }
  for (let i = 0; i < 5; i++) { const sack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), std("#d9c08a", 0.85)); sack.scale.set(1.2, 0.8, 1); sack.position.set(-0.5 + i * 0.25, 0.82, (rnd(i) - 0.5) * 0.4); sack.castShadow = true; cart.add(sack); }
  root.add(cart);
  // a few round trees behind the wall line
  for (let i = 0; i < 7; i++) {
    const t = new THREE.Group(); t.position.set(-10 + i * 3.3 + rnd(i) * 1.5, 0, -9 - rnd(i + 2) * 4);
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6), std("#6b4a2e", 0.8)); tr.position.y = 0.8; t.add(tr);
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.9 + 0.3 * rnd(i * 4 + k), 20, 14), std(["#3f8a2e", "#4f9a35", "#5ea83f"][k % 3], 0.7)); c.position.set((rnd(i * 7 + k) - 0.5) * 1.2, 2.1 + rnd(k + i) * 0.7, (rnd(i * 9 + k) - 0.5) * 0.8); c.castShadow = true; t.add(c); }
    root.add(t);
  }
  // light: a warm sun high from the front-left, so the wall and faces of the set are lit and shadows fall back-right,
  // + blue sky fill (shadows lean blue, P073)
  // Measured: our lit and shaded stone came out the same (luma ~165-175, ratio ~1.0) because the 1.1 sky fill lifted
  // the shade into the top of the tone curve together with the lit side; the originals sit at 1.4-2.5 (P074,
  // median 2.2). Half the fill, a bluer sky colour and a warmer, slightly lower sun give ~1-2 stops with blue shade
  // and warm light (P073).
  // round 2: 0.55 fill + 3.1 sun measured 1.21 on the tower with warm shade (B-R -22); the grey room environment
  // (RickCastTest, 0.3) also filled the shade with neutral light. Fill 0.32 and bluer, sun 3.4, environment 0.1.
  root.add(new THREE.HemisphereLight("#6a98f2", "#55684a", 0.32));
  const sun = new THREE.DirectionalLight("#ffe7c4", 3.4); sun.position.set(-9, 9, 6);   // round 3: #ffdba6 turned the stone muddy brown sun.target.position.set(0, 0, -2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -12; sc.right = 12; sc.top = 12; sc.bottom = -12; sc.near = 1; sc.far = 40;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4; root.add(sun, sun.target);
  const marks = { boss: new THREE.Vector3(-0.4, 0, -1.0), worker: new THREE.Vector3(0.9, 0, 0.2) };
  return { root, marks, fog: new THREE.Fog("#cfe3f2", 18, 95), bg: new THREE.Color("#8fc0ef") };
};
