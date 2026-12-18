// Rick-style sets (research P066-P074, P145, P182 + study/sets/sets.jpg): volumetric, softly lit, no outlines on the
// set; dense and readable (shelves of products, signs with legible lettering, posters); a drop ceiling with light
// panels fills the top of the frame in interiors; one dominant key with soft shadows (1-2 stops lit/shade, P074),
// highlights warmer than shadows (P073); small lights carry a halo (~55 px beyond the core at 1080 wide, P182).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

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
const word = (g: CanvasRenderingContext2D, txt: string, x: number, y: number, size: number, fill: string, stroke?: string, sw = 0) => {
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
        const b = rbox(bw, bh, 0.26, std(col, 0.25), 0.012); b.position.set(x + bw / 2, y + 0.02 + bh / 2, 0.02); g.add(b);
        const lab = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.8, bh * 0.28), std(rnd(k) > 0.5 ? "#ffffff" : "#1d1d24", 0.4)); lab.position.set(x + bw / 2, y + 0.02 + bh * 0.55, 0.152); g.add(lab);
        x += bw + 0.012;
      }
      x += 0.02; k++;
    }
  }
  for (const s of [-1, 1]) { const p = rbox(0.05, h, 0.48, frame, 0.01); p.position.set(s * w / 2, h / 2, 0); g.add(p); }
  return g;
};

export type StoreSet = { root: THREE.Group; marks: Record<string, THREE.Vector3> };
/** a lottery / convenience store (after the "Why Cashiers Keep Winning" and "Winning Tickets" sets) */
export const buildStore = (scene: THREE.Scene): StoreSet => {
  const root = new THREE.Group();
  scene.background = new THREE.Color("#dfe4ea"); scene.fog = new THREE.Fog("#e6e9ee", 9, 26);
  // floor: pale speckled vinyl tiles (the reference floor), a little gloss
  const floorTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = "#e9e7e2"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 2600; i++) { const c = ["#c9433b", "#3b7fc4", "#f2b33d", "#9aa0a8", "#5aa86a"][i % 5]; g.fillStyle = c; g.globalAlpha = 0.55; g.fillRect(rnd(i) * 1024, rnd(i + 7) * 1024, 3 + 3 * rnd(i + 3), 3 + 3 * rnd(i + 5)); }
    g.globalAlpha = 1; g.fillStyle = "rgba(120,110,100,0.35)"; for (let k = 0; k <= 4; k++) { g.fillRect(k * 256 - 2, 0, 4, 1024); g.fillRect(0, k * 256 - 2, 1024, 4); }
  }, [6, 6]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.32 }));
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
  const body = rbox(3.0, 0.95, 0.7, new THREE.MeshStandardMaterial({ map: front, roughness: 0.55 }), 0.03); body.position.y = 0.475; counter.add(body);
  const top = rbox(3.15, 0.07, 0.85, std("#8e949c", 0.22, { metalness: 0.1 }), 0.02); top.position.y = 0.985; counter.add(top);
  const reg = new THREE.Group(); reg.position.set(-0.75, 1.02, 0.05);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.28, 16), std("#3a3f4a", 0.3, { metalness: 0.4 })); pole.position.y = 0.14; reg.add(pole);
  const scr = rbox(0.42, 0.28, 0.06, std("#2b303a", 0.3), 0.02); scr.position.y = 0.36; scr.rotation.x = -0.25; reg.add(scr);
  const ready = sign(0.36, 0.2, (g, W, H) => { g.fillStyle = "#0f3b34"; g.fillRect(0, 0, W, H); word(g, "READY", W / 2, H / 2 + 2, 30, "#4ff2b0"); }, 0.9);
  ready.position.set(0, 0.36, 0.035); ready.rotation.x = -0.25; reg.add(ready);
  counter.add(reg);
  const term = new THREE.Group(); term.position.set(1.0, 0.99, -0.05);
  const tb = rbox(0.55, 0.7, 0.42, std("#1f2228", 0.35), 0.03); tb.position.y = 0.35; term.add(tb);
  const tsign = sign(0.6, 0.18, (g, W, H) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H); word(g, "LOTTERY", W / 2, H / 2 + 2, 34, "#d8302c"); }, 0.2); tsign.position.set(0, 0.8, 0.0); term.add(tsign);
  const tscr = sign(0.4, 0.28, (g, W, H) => { g.fillStyle = "#102a7a"; g.fillRect(0, 0, W, H); word(g, "$0.00", W / 2, H * 0.42, 26, "#7ff0a0"); word(g, "ACCEPTED", W / 2, H * 0.75, 12, "#ffffff"); }, 0.9);
  tscr.position.set(0, 0.42, 0.215); term.add(tscr);
  counter.add(term);
  const mat = rbox(0.5, 0.01, 0.32, std("#2754a8", 0.6), 0.005); mat.position.set(0.1, 1.025, 0.1); counter.add(mat);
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
  // lights: cool sky-ish ambient (shadows lean blue, P073) + one warm dominant key from the ceiling front (soft shadows)
  root.add(new THREE.HemisphereLight("#dfe9ff", "#b7a894", 1.05));
  const key = new THREE.DirectionalLight("#fff1dc", 2.0); key.position.set(-2.5, 6, 4.5); key.target.position.set(0, 0.8, -1.8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 25;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 6; root.add(key, key.target);
  // marks: where the figures stand
  const marks = { kyle: new THREE.Vector3(0.35, 0, -2.25), customer: new THREE.Vector3(-0.55, 0, -0.75), guard: new THREE.Vector3(-2.3, 0, -2.6) };
  return { root, marks };
};
