// Puddleford: our own town for "The Umbrella That Always Came Back", built as ONE connected world so the camera can
// fly from street level to an aerial view, over the hill and down into the next town (Drizzleton) in a single move,
// the way the reference channel travels between places (in-shot camera travel, P042; deep staging with a one-point
// street, horizon near mid-frame, P049; dense readable detail, P067). Every name, sign and building is ours.
// Axes: the main street runs along -z from the camera (z = +12) to the hill (z ~ -75); x = 0 is the street centre.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, normalTex, rnd, sign, word, halo, SetKit } from "./rickset";
import { NOINK } from "./ink";

export type TownLight = "day" | "rain" | "night";
const std = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const cast = <T extends THREE.Object3D>(o: T) => { o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
const box = (w: number, h: number, d: number, m: THREE.Material) => cast(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m));
const rbox = (w: number, h: number, d: number, m: THREE.Material, r = 0.03) => cast(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m));

// ---------------- textures ----------------
const plasterTex = (base: string) => canvasTex(512, 512, (g) => {
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,250,235" : "90,70,50"},${0.07 * rnd(i + 3)})`; g.beginPath(); g.arc(rnd(i + 1) * 512, rnd(i + 2) * 512, 4 + 18 * rnd(i + 4), 0, 7); g.fill(); }
  const gr = g.createLinearGradient(0, 400, 0, 512); gr.addColorStop(0, "rgba(60,45,30,0)"); gr.addColorStop(1, "rgba(60,45,30,0.18)"); g.fillStyle = gr; g.fillRect(0, 400, 512, 112);   // grime at the foot
}, [2, 1]);
const brickTex = (base: string) => canvasTex(512, 512, (g) => {
  g.fillStyle = "#8f8275"; g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 9; c++) {
    const x = c * 64 + (r % 2) * 32 - 32, y = r * 32, v = 0.85 + 0.25 * rnd(r * 13 + c); const col = new THREE.Color(base).multiplyScalar(v);
    g.fillStyle = "#" + col.getHexString(); g.beginPath(); g.roundRect(x + 2, y + 2, 60, 28, 4); g.fill();
    g.fillStyle = "rgba(255,240,220,0.18)"; g.fillRect(x + 3, y + 3, 58, 4);
  }
}, [3, 2]);
const roofTex = (base: string) => canvasTex(512, 512, (g) => {
  g.fillStyle = new THREE.Color(base).multiplyScalar(0.7).getStyle(); g.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 12; r++) for (let c = 0; c < 9; c++) {
    const x = c * 64 + (r % 2) * 32 - 32, y = r * 44, v = 0.85 + 0.3 * rnd(r * 7 + c); g.fillStyle = "#" + new THREE.Color(base).multiplyScalar(v).getHexString();
    g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 62, y); g.lineTo(x + 62, y + 34); g.quadraticCurveTo(x + 32, y + 46, x + 2, y + 34); g.closePath(); g.fill();
    g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(x + 4, y + 2, 56, 5);
  }
}, [4, 2]);
const cobbleTex = (wet: boolean) => canvasTex(1024, 1024, (g) => {
  g.fillStyle = wet ? "#4c4a4e" : "#7d7772"; g.fillRect(0, 0, 1024, 1024);
  for (let r = 0; r < 26; r++) for (let c = 0; c < 22; c++) {
    const x = c * 48 + (r % 2) * 24 + (rnd(r * 9 + c) - 0.5) * 6, y = r * 40, v = 0.85 + 0.25 * rnd(r * 31 + c);
    const base = new THREE.Color(wet ? "#6a676c" : "#a69e94").multiplyScalar(v); g.fillStyle = "#" + base.getHexString();
    g.beginPath(); g.roundRect(x + 3, y + 3, 42, 34, 10); g.fill(); g.fillStyle = wet ? "rgba(200,220,255,0.18)" : "rgba(255,248,235,0.22)"; g.fillRect(x + 8, y + 5, 30, 5);
  }
  if (wet) for (let i = 0; i < 40; i++) { g.fillStyle = "rgba(160,190,230,0.22)"; g.beginPath(); g.ellipse(rnd(i) * 1024, rnd(i + 5) * 1024, 30 + 60 * rnd(i + 2), 10 + 20 * rnd(i + 3), 0, 0, 7); g.fill(); }   // puddles
}, [2, 12]);


/** crisp cumulus (technique seen on the reference skies): hard-edged round lobes, white crown, lavender belly, a faint
 *  darker rim along the lower edge; painted fresh for our sky (no soft blur) */
const cloudCrisp = (seed: number, dark = false) => canvasTex(1024, 512, (g) => {
  const lit = dark ? "#b7bfcc" : "#fdfcf7", mid = dark ? "#959fb0" : "#e6e9f4", shade = dark ? "#6f7a8e" : "#c4cbe6", base = 400, lobes: [number, number, number][] = [];
  const n = 7 + Math.floor(rnd(seed) * 4);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, r = (60 + 110 * Math.sin(Math.PI * t) ** 0.8) * (0.8 + 0.35 * rnd(seed * 9 + i)); lobes.push([150 + t * 724 + (rnd(seed * 3 + i) - 0.5) * 50, base - r * (0.4 + 0.25 * rnd(seed * 5 + i)), r]); }
  for (let i = 0; i < Math.floor(n / 2); i++) { const t = 0.25 + 0.5 * rnd(seed * 7 + i), r = 60 + 50 * rnd(seed * 11 + i); lobes.push([150 + t * 724, base - 150 - r * 0.5, r]); }
  const layer = (dx: number, dy: number, k: number, col: string) => { g.fillStyle = col; g.beginPath(); for (const [x, y, r] of lobes) { g.moveTo(x + dx * r + r * k, y + dy * r); g.arc(x + dx * r, y + dy * r, r * k, 0, Math.PI * 2); } g.fill(); };
  g.save(); g.beginPath(); g.rect(0, 0, 1024, base); g.clip();
  layer(0, 0, 1.0, "rgba(120,128,165,0.55)");   // the faint rim (1 px wider than the silhouette)
  layer(0, 0, 0.985, shade); layer(-0.04, -0.1, 0.9, mid); layer(-0.1, -0.24, 0.74, lit);
  g.restore();
  g.fillStyle = shade; g.fillRect(150, base - 6, 724, 6);   // flat base
});
// ---------------- buildings ----------------
type Shop = { name?: string; sub?: string; signCol?: string; awning?: [string, string]; display?: "umbrellas" | "bread" | "books" | "letters" | "cups" | "barber" };
const PALETTE = ["#e9d7b3", "#d98f6a", "#9fc4c8", "#e8c66a", "#c7a5c9", "#b8d29a", "#f0b9a6", "#d2c3a5"];
/** a two- or three-storey building whose front faces the street. side -1 = left of the street (front faces +x) */
const building = (root: THREE.Group, side: -1 | 1, z0: number, len: number, floors: number, k: number, shop: Shop | null, night: boolean, glassMat: THREE.Material) => {
  const g = new THREE.Group(); g.position.set(side * 4.6, 0, z0 - len / 2); g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(g);
  // in g: x runs along the street (len), z points out of the front toward the street, y up
  const h = floors * 2.9 + 0.4, wallCol = PALETTE[k % PALETTE.length], brick = k % 3 === 1;
  const wallMat = new THREE.MeshStandardMaterial({ map: brick ? brickTex(wallCol === "#e9d7b3" ? "#b5583c" : "#a9533c") : plasterTex(wallCol), roughness: 0.85 });
  const body = box(len, h, 6, wallMat); body.position.set(0, h / 2, -3); g.add(body);
  // gable roof along the street
  const roofCol = ["#8e3b2f", "#4f5f7a", "#6d4a3a", "#3f6a55"][k % 4];
  const shape = new THREE.Shape(); shape.moveTo(-3.3, 0); shape.lineTo(3.3, 0); shape.lineTo(0, 1.8 + 0.4 * (k % 2)); shape.closePath();
  const rg = new THREE.ExtrudeGeometry(shape, { depth: len + 0.4, bevelEnabled: false }); rg.translate(0, 0, -(len + 0.4) / 2);
  const roof = cast(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: roofTex(roofCol), roughness: 0.55 }))); roof.rotation.y = Math.PI / 2; roof.position.set(0, h, -3); g.add(roof);
  const eave = box(len + 0.4, 0.14, 0.5, std("#efe6d4", 0.5)); eave.position.set(0, h, 0.2); g.add(eave);
  const rafter = std("#5a3a24", 0.6); for (let x = -len / 2; x <= len / 2 + 0.01; x += 0.55) { const rf = box(0.09, 0.12, 0.45, rafter); rf.position.set(x, h - 0.1, 0.22); g.add(rf); }   // rafter ends under the eave
  if (!brick && k % 3 === 0 && floors >= 2) {   // half-timbered upper floors: dark beams painted over the plaster
    const tb = canvasTex(512, 256, (c) => { c.clearRect(0, 0, 512, 256); c.fillStyle = "#4a3020"; const bw = 18; c.fillRect(0, 0, 512, bw); c.fillRect(0, 256 - bw, 512, bw); for (let x = 0; x <= 512; x += 128) c.fillRect(Math.min(x, 512 - bw), 0, bw, 256); c.lineWidth = bw * 0.8; c.strokeStyle = "#4a3020"; for (let x = 0; x < 512; x += 256) { c.beginPath(); c.moveTo(x + 10, 246); c.lineTo(x + 118, 10); c.stroke(); c.beginPath(); c.moveTo(x + 246, 246); c.lineTo(x + 138, 10); c.stroke(); } });
    for (let f = 1; f < floors; f++) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.9), new THREE.MeshStandardMaterial({ map: tb, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -1 })); pl.position.set(0, f * 2.9 + 1.45, 0.012); g.add(pl); }
  }
  if (k % 2 === 0) { const ch = box(0.5, 1.2, 0.5, new THREE.MeshStandardMaterial({ map: brickTex("#9a4a36"), roughness: 0.8 })); ch.position.set(len * 0.28, h + 1.3, -2.2); g.add(ch); }
  // upper windows: framed, with sills, flower boxes on some, warm glass at night
  const frame = std("#f4efe4", 0.45);
  for (let f = 1; f < floors; f++) for (let i = 0; i < Math.max(2, Math.floor(len / 2.2)); i++) {
    const nx = Math.max(2, Math.floor(len / 2.2)), x = -len / 2 + (len / nx) * (i + 0.5), y = f * 2.9 + 1.4;
    const fr = rbox(1.0, 1.4, 0.12, frame, 0.03); fr.position.set(x, y, 0.02); g.add(fr);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.2), night && rnd(k * 17 + f * 5 + i) > 0.35 ? std("#ffd88a", 0.3, { emissive: "#ffb85a", emissiveIntensity: 1.2 }) : glassMat); gl.position.set(x, y, 0.085); g.add(gl);
    const mull = box(0.05, 1.2, 0.05, frame); mull.position.set(x, y, 0.1); g.add(mull);
    const sill = rbox(1.2, 0.08, 0.22, frame, 0.02); sill.position.set(x, y - 0.74, 0.1); g.add(sill);
    if (rnd(k * 31 + f * 7 + i) > 0.5) {   // a flower box
      const fb = rbox(1.0, 0.18, 0.22, std("#7a4a2e", 0.6), 0.02); fb.position.set(x, y - 0.6, 0.2); g.add(fb);
      for (let j = 0; j < 6; j++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), std(["#e14b5a", "#f6d24a", "#ffffff", "#d56ad0"][j % 4], 0.5)); fl.position.set(x - 0.4 + j * 0.16, y - 0.47 + 0.04 * rnd(j + k), 0.22); g.add(fl); }
    }
    if (rnd(k * 11 + i + f) > 0.6) for (const sd of [-1, 1]) { const sh = rbox(0.3, 1.4, 0.06, std(["#3f6a55", "#2f5b8a", "#8e3b2f"][k % 3], 0.5), 0.02); sh.position.set(x + sd * 0.68, y, 0.06); g.add(sh); }   // shutters
  }
  // ground floor: a shop front (big window, door, sign, awning) or a house front (door and two windows)
  if (shop) {
    const sc = shop.signCol ?? "#7a2f25";
    const base = box(len, 0.5, 0.2, std("#5a4434", 0.6)); base.position.set(0, 0.25, 0.1); g.add(base);
    const shopGlass = night ? std("#ffdca0", 0.3, { emissive: "#ffb460", emissiveIntensity: 0.6, transparent: true, opacity: 0.55 }) : std("#cfe6f4", 0.05, { metalness: 0.1, transparent: true, opacity: 0.28 });   // see-through: the display reads
    const win = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.55, 1.7), shopGlass); win.position.set(-len * 0.16, 1.45, 0.06); g.add(win);
    const back = box(len * 0.56, 1.8, 0.05, std(night ? "#5a3a24" : "#e9dcc4", 0.8, night ? { emissive: "#ffb460", emissiveIntensity: 0.35 } : {})); back.position.set(-len * 0.16, 1.45, -0.7); g.add(back);   // the lit shop behind the display
    const wf = std(sc, 0.45); for (const [w, hh, x, y] of [[len * 0.58, 0.1, -len * 0.16, 2.35], [0.1, 1.8, -len * 0.45, 1.45], [0.1, 1.8, len * 0.13, 1.45], [0.06, 1.7, -len * 0.16, 1.45]] as const) { const b = box(w, hh, 0.12, wf); b.position.set(x, y, 0.08); g.add(b); }
    // the window display (seen through the glass): props on a shelf
    const shelfD = box(len * 0.5, 0.06, 0.4, std("#8a6040", 0.5)); shelfD.position.set(-len * 0.16, 0.85, -0.2); g.add(shelfD);
    for (let i = 0; i < 5; i++) {
      const x = -len * 0.16 - len * 0.2 + i * len * 0.1;
      let p: THREE.Object3D;
      switch (shop.display) {
        case "umbrellas": { p = new THREE.Group(); const c = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.8, 8), std(["#f2c230", "#3f7fc4", "#d2463a"][i % 3], 0.45, { flatShading: true })); c.rotation.z = Math.PI; c.position.y = 0.45; p.add(c); const hk = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), std("#8a5530", 0.4)); hk.position.y = 0.88; p.add(hk); break; }
        case "bread": p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), std(["#d99a4e", "#c4803a", "#e8b06a"][i % 3], 0.6)); (p as THREE.Mesh).scale.set(1.4, 0.7, 0.9); p.position.y = 0.12; break;
        case "books": p = box(0.12, 0.3 + 0.1 * (i % 2), 0.24, std(["#c9433a", "#2f6fae", "#4f8f4a", "#e2a72e", "#8a5ac8"][i], 0.5)); p.position.y = 0.17; break;
        case "cups": p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 16), std("#f4f1ea", 0.25)); p.position.y = 0.07; break;
        case "letters": p = box(0.26, 0.18, 0.02, std("#f6efdc", 0.7)); p.position.y = 0.1; p.rotation.z = (i - 2) * 0.15; break;
        default: p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 12), std(["#d2463a", "#2f6fae"][i % 2], 0.3)); p.position.y = 0.13;
      }
      p.position.x = x; p.position.z = -0.2; p.position.y += 0.88; g.add(cast(p));
    }
    const door = rbox(1.0, 2.2, 0.1, std(sc, 0.4), 0.03); door.position.set(len * 0.3, 1.1, 0.05); g.add(door);
    const dg = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), glassMat); dg.position.set(len * 0.3, 1.6, 0.105); g.add(dg);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), std("#d3a64a", 0.2, { metalness: 0.9 })); knob.position.set(len * 0.3 + 0.35, 1.05, 0.13); g.add(knob);
    if (shop.name) {
      const sg = sign(Math.min(len * 0.9, 4.6), 0.62, (c, W, H) => {
        const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, sc); gr.addColorStop(1, new THREE.Color(sc).multiplyScalar(0.75).getStyle()); c.fillStyle = gr; c.fillRect(0, 0, W, H);
        c.strokeStyle = "#e6b54a"; c.lineWidth = H * 0.06; c.strokeRect(H * 0.08, H * 0.08, W - H * 0.16, H - H * 0.16);
        word(c, shop.name!, W / 2, H * (shop.sub ? 0.5 : 0.62), Math.min(H * 0.5, (W * 0.88) / (shop.name!.length * 0.62)), "#f6dc8a", "#2a140c", H * 0.03);
        if (shop.sub) word(c, shop.sub, W / 2, H * 0.84, H * 0.2, "#f3e6c6");
      }, night ? 0.25 : 0);
      sg.position.set(0, 2.85, 0.1); g.add(sg);
    }
    if (shop.awning) {   // a striped canvas awning over the window
      const aw = canvasTex(256, 64, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = shop.awning![i % 2]; c.fillRect(i * 32, 0, 32, 64); } c.fillStyle = "rgba(0,0,0,0.15)"; c.fillRect(0, 52, 256, 12); });
      const am = cast(new THREE.Mesh(new THREE.PlaneGeometry(len * 0.62, 1.0), new THREE.MeshStandardMaterial({ map: aw, roughness: 0.8, side: THREE.DoubleSide })));
      am.position.set(-len * 0.16, 2.42, 0.45); am.rotation.x = -1.0; g.add(am);
      for (let i = 0; i < 10; i++) { const sc2 = new THREE.Mesh(new THREE.CircleGeometry(len * 0.031, 12, 0, Math.PI), new THREE.MeshStandardMaterial({ color: shop.awning![i % 2], side: THREE.DoubleSide, roughness: 0.8 })); sc2.rotation.z = Math.PI; sc2.position.set(-len * 0.47 + i * len * 0.062, 2.05, 0.83); g.add(sc2); }   // scalloped hem
    }
  } else {
    const door = rbox(1.0, 2.1, 0.1, std(["#2f5b8a", "#8e3b2f", "#3f6a55"][k % 3], 0.4), 0.03); door.position.set(0, 1.05, 0.05); g.add(door);
    const step = rbox(1.4, 0.2, 0.5, std("#b9b2a6", 0.7), 0.02); step.position.set(0, 0.1, 0.3); g.add(step);
    for (const sd of [-1, 1]) { const fr = rbox(1.0, 1.3, 0.12, frame, 0.03); fr.position.set(sd * len * 0.3, 1.5, 0.02); g.add(fr); const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), night ? std("#ffd88a", 0.3, { emissive: "#ffb85a", emissiveIntensity: 1.1 }) : glassMat); gl.position.set(sd * len * 0.3, 1.5, 0.085); g.add(gl); }
  }
  return g;
};

// ---------------- street furniture ----------------
const lamp = (root: THREE.Group, x: number, z: number, night: boolean) => {
  const g = new THREE.Group(); g.position.set(x, 0.15, z); root.add(g);
  const iron = std("#2c2f36", 0.35, { metalness: 0.6 });
  const base = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.4, 12), iron)); base.position.y = 0.2; g.add(base);
  const pole = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.4, 10), iron)); pole.position.y = 1.9; g.add(pole);
  const head = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.42, 6), std(night ? "#ffe2a0" : "#e8eef2", 0.2, night ? { emissive: "#ffc86a", emissiveIntensity: 2.2 } : { transparent: true, opacity: 0.85 }))); head.position.y = 3.8; g.add(head);
  const cap = cast(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.22, 6), iron)); cap.position.y = 4.12; g.add(cap);
  if (night) { const hl = halo(1.2, "#ffd08a", 0.7); hl.position.y = 3.8; g.add(hl); }
};
const leafTex = canvasTex(256, 256, (g) => {   // painted leaf clumps: scallops of a darker and a lighter green
  g.fillStyle = "#5aa53c"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) { const x = rnd(i) * 256, y = rnd(i + 1) * 256, r = 8 + 12 * rnd(i + 2); g.strokeStyle = rnd(i + 3) > 0.5 ? "rgba(40,90,30,0.55)" : "rgba(170,220,110,0.6)"; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, Math.PI * 0.1, Math.PI * 0.9); g.stroke(); }
});
const leafMat = (k: number, tone: number) => new THREE.MeshStandardMaterial({ map: leafTex, color: new THREE.Color(["#7fc95a", "#6cbb4a", "#8ed36a", "#5fae46"][k % 4]).multiplyScalar(tone), roughness: 0.85 });
/** trees as clusters of round leafy lobes (lighter on top, darker underneath) on a trunk that forks into branches;
 *  every lobe gets its own ink silhouette from the world ink pass, which gives the scalloped cartoon outline */
const tree = (root: THREE.Group, x: number, z: number, s: number, k: number) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rnd(k) * 6.28; root.add(g);
  const bark = std("#7a5434", 0.8);
  if (rnd(k * 1.7) < 0.25) {   // a conifer: three stacked cones
    const tr = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.0, 8), bark)); tr.position.y = 0.5; g.add(tr);
    for (let i = 0; i < 3; i++) { const c = cast(new THREE.Mesh(new THREE.ConeGeometry(1.25 - i * 0.3, 1.5, 10), new THREE.MeshStandardMaterial({ map: leafTex, color: new THREE.Color("#3f8a4a").multiplyScalar(0.8 + i * 0.12), roughness: 0.85 }))); c.position.y = 1.4 + i * 0.85; g.add(c); }
    return;
  }
  const tr = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.17, 2.0, 8), bark)); tr.position.y = 1.0; g.add(tr);
  for (const a of [-0.7, 0.8]) { const br = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.9, 6), bark)); br.position.set(Math.sin(a) * 0.25, 1.9, 0); br.rotation.z = -a * 0.8; g.add(br); }
  const n = 7 + Math.floor(rnd(k * 2.3) * 4);
  for (let i = 0; i < n; i++) {
    const t = i / n, ang = t * Math.PI * 2 + rnd(k * 5 + i), ring = i === 0 ? 0 : 0.55 + 0.25 * rnd(k * 7 + i), y = 2.5 + (i === 0 ? 0.9 : 0.15 + 0.7 * rnd(k * 3 + i));
    const r = (i === 0 ? 0.95 : 0.6 + 0.3 * rnd(k * 11 + i));
    const c = cast(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), leafMat(k + i, 0.82 + 0.3 * ((y - 2.5) / 1.0))));   // higher lobes lighter
    c.position.set(Math.cos(ang) * ring, y, Math.sin(ang) * ring); c.scale.y = 0.88; g.add(c);
  }
};
const bush = (root: THREE.Group, x: number, z: number, s: number, k: number) => {
  for (let i = 0; i < 3; i++) { const c = cast(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + 0.15 * rnd(k + i), 2), leafMat(k + i, 0.85 + 0.15 * i))); c.position.set(x + (i - 1) * 0.45 * s, 0.32 * s, z + (rnd(k * 3 + i) - 0.5) * 0.3); c.scale.setScalar(s); root.add(c); }
  if (rnd(k) > 0.5) for (let j = 0; j < 6; j++) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), std(["#e14b5a", "#f6d24a", "#ffffff", "#d56ad0"][(k + j) % 4], 0.5)); fl.position.set(x + (rnd(k * 9 + j) - 0.5) * 1.1 * s, 0.55 * s, z + (rnd(k * 13 + j) - 0.5) * 0.5); root.add(fl); }
};
/** power poles along the right side with sagging wires (a staple of the reference town streets) */
const poles = (root: THREE.Group, zs: number[]) => {
  const wood = std("#5e4630", 0.8), pts: THREE.Vector3[][] = [[], []];
  for (const z of zs) {
    const p = cast(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 7.5, 8), wood)); p.position.set(3.9, 3.75, z); root.add(p);
    const arm = box(1.6, 0.12, 0.12, wood); arm.position.set(3.9, 7.0, z); root.add(arm);
    for (const [i, dx] of [[0, -0.6], [1, 0.6]] as const) { const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 8), std("#6fa3b8", 0.2)); ins.position.set(3.9 + dx, 7.12, z); root.add(ins); pts[i].push(new THREE.Vector3(3.9 + dx, 7.18, z)); }
  }
  for (const line of pts) for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], mid = a.clone().lerp(b, 0.5); mid.y -= 0.55;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.015, 4), std("#1e1e22", 0.5)));
  }
};

// ---------------- sky ----------------
const skyTex = (light: TownLight) => canvasTex(2048, 1024, (g) => {
  const stops: [number, string][] = light === "night" ? [[0, "#22305e"], [10, "#16224a"], [30, "#0c1430"], [90, "#060a1c"]]
    : light === "rain" ? [[0, "#b9c3cf"], [10, "#9aa6b6"], [30, "#7d8a9c"], [90, "#65707f"]]
    : [[0, "#b4dcfc"], [3, "#9fd0fb"], [8, "#6fb4f5"], [15, "#4692e4"], [24, "#2e76d0"], [40, "#2466c0"], [90, "#1d56ad"]];
  const gr = g.createLinearGradient(0, 0, 0, 512); for (const [e, c] of [...stops].reverse()) gr.addColorStop(1 - e / 90, c);
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 512); g.fillStyle = stops[0][1]; g.fillRect(0, 512, 2048, 512);
  if (light === "night") for (let i = 0; i < 900; i++) { const y = rnd(i + 2) * 470; g.fillStyle = `rgba(255,250,235,${(0.4 + 0.6 * rnd(i)) * (1 - y / 520)})`; g.beginPath(); g.arc(rnd(i + 1) * 2048, y, 0.8 + 1.8 * rnd(i + 3), 0, 7); g.fill(); }
});

// ---------------- the town ----------------
export const buildTown = (light: TownLight = "day"): SetKit & { parts: Record<string, THREE.Object3D>; rain?: THREE.InstancedMesh } => {
  const root = new THREE.Group(), night = light === "night", rain = light === "rain";
  const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 48, 24), new THREE.MeshBasicMaterial({ map: skyTex(light), side: THREE.BackSide, fog: false, toneMapped: false })); sky.layers.set(NOINK); root.add(sky);
  if (light === "day") for (let i = 0; i < 18; i++) {   // cumulus sprites, mostly ahead of the camera (down the street, -z)
    const a = -Math.PI / 2 + (rnd(i * 7.3) - 0.5) * 2.4, d = 190 + rnd(i * 3.7) * 40, el = (6 + rnd(i * 5.1) * 16) * Math.PI / 180, w = 40 + rnd(i * 9.2) * 45;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cloudCrisp(i), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(Math.cos(a) * d, Math.tan(el) * d, Math.sin(a) * d); m.scale.set(w, w / 2, 1); m.lookAt(0, m.position.y, 0); m.renderOrder = -1; m.layers.set(NOINK); root.add(m);
  }
  if (night) { const moon = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: "#f6f0d8", fog: false, toneMapped: false })); moon.position.set(60, 70, -200); moon.lookAt(0, 0, 0); root.add(moon); const mh = halo(30, "#c8d4ff", 0.35); mh.position.copy(moon.position); root.add(mh); }
  // ground: grass everywhere, the cobbled street, raised sidewalks with a curb
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, (g) => { g.fillStyle = "#5ea83f"; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 3000; i++) { g.fillStyle = ["#7cc24e", "#4c8f34", "#69b245"][i % 3]; g.fillRect(rnd(i + 1) * 512, rnd(i + 2) * 512, 2 + 2 * rnd(i), 5 + 6 * rnd(i + 4)); } }, [120, 120]), roughness: 0.9 }));
  grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; grass.receiveShadow = true; root.add(grass);
  const street = new THREE.Mesh(new THREE.PlaneGeometry(6, 110), new THREE.MeshStandardMaterial({ map: cobbleTex(rain), roughness: rain ? 0.22 : 0.75, metalness: rain ? 0.15 : 0 }));
  street.rotation.x = -Math.PI / 2; street.position.set(0, 0.005, -40); street.receiveShadow = true; root.add(street);
  const slab = canvasTex(256, 256, (g) => { g.fillStyle = "#b9b2a6"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#8f887c"; g.lineWidth = 4; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(0, k * 64); g.lineTo(256, k * 64); g.stroke(); g.beginPath(); g.moveTo(k * 64 + ((k % 2) * 32), 0); g.lineTo(k * 64 + ((k % 2) * 32), 256); g.stroke(); } }, [1, 40]);
  for (const sd of [-1, 1]) {
    const sw = box(1.6, 0.15, 110, new THREE.MeshStandardMaterial({ map: slab, roughness: rain ? 0.3 : 0.8 })); sw.position.set(sd * 3.8, 0.075, -40); root.add(sw);
    const curb = box(0.14, 0.17, 110, std("#8e8a84", 0.7)); curb.position.set(sd * 3.03, 0.085, -40); root.add(curb);
  }
  // the buildings, both sides; Hollis Hardware on the left at z 0..-6 (the camera's first hero front)
  const glass = std(night ? "#1b2a4a" : rain ? "#8fa0b4" : "#a9d0ec", 0.06, { metalness: 0.2, emissive: night ? "#0b1230" : "#4f7fa8", emissiveIntensity: night ? 0.3 : 0.25 });
  const LEFT: [number, number, Shop | null][] = [
    [6, 2, null], [6.5, 2, { name: "HOLLIS HARDWARE", sub: "EST. 1961", signCol: "#7a2f25", awning: ["#f2c230", "#d2463a"], display: "umbrellas" }],
    [5, 3, { name: "CRUMB & CO.", sub: "BAKERY", signCol: "#8a5a2e", awning: ["#f6efdc", "#c9433a"], display: "bread" }], [6, 2, null],
    [5.5, 2, { name: "POST", sub: "OFFICE", signCol: "#2f4f8a", display: "letters" }], [6, 3, null], [5, 2, null],
  ];
  const RIGHT: [number, number, Shop | null][] = [
    [5.5, 2, { name: "THE TEAPOT", sub: "CAFÉ", signCol: "#3f6a55", awning: ["#f6efdc", "#3f6a55"], display: "cups" }], [6, 3, null],
    [5, 2, { name: "SNIP SNAP", sub: "BARBER", signCol: "#2a2a30", awning: ["#ffffff", "#c9433a"], display: "barber" }], [6, 2, null],
    [6, 2, { name: "PAGE & INK", sub: "BOOKS", signCol: "#5a3a6a", display: "books" }], [5.5, 3, null], [6, 2, null],
  ];
  const parts: Record<string, THREE.Object3D> = {};
  let z = 8; LEFT.forEach(([len, fl, shop], i) => { const b = building(root, -1, z, len, fl, i * 2 + 1, shop, night, glass); if (shop?.name === "HOLLIS HARDWARE") parts.hollis = b; z -= len + 0.2; });
  z = 8; RIGHT.forEach(([len, fl, shop], i) => { building(root, 1, z, len, fl, i * 2, shop, night, glass); z -= len + 0.2; });
  // Ollie's house at the end of the street on the left, a little set back, with a picket fence and a tree
  parts.ollie = building(root, -1, -36, 6, 2, 5, null, night, glass); parts.ollie.position.x -= 1.0;
  for (let i = 0; i < 12; i++) { const p = box(0.08, 0.7, 0.04, std("#f4efe4", 0.5)); p.position.set(-4.4, 0.35, -36.2 - i * 0.5); root.add(p); }
  const rail = box(0.04, 0.06, 6, std("#f4efe4", 0.5)); rail.position.set(-4.4, 0.55, -39); root.add(rail);
  // street furniture
  for (let zz = 6; zz > -42; zz -= 9) { lamp(root, -3.4, zz, night); lamp(root, 3.4, zz - 4.5, night); }
  poles(root, [10, -4, -18, -32, -46]);
  for (const [x, zz] of [[-3.5, -6.5], [3.5, -15]] as const) { const b = new THREE.Group(); b.position.set(x, 0.15, zz); b.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2; root.add(b); const seat = rbox(1.4, 0.06, 0.4, std("#8a5a32", 0.5), 0.02); seat.position.y = 0.45; b.add(seat); const back = rbox(1.4, 0.4, 0.05, std("#8a5a32", 0.5), 0.02); back.position.set(0, 0.75, -0.18); b.add(back); for (const sd of [-0.6, 0.6]) { const l = box(0.06, 0.45, 0.4, std("#2c2f36", 0.4, { metalness: 0.6 })); l.position.set(sd, 0.22, 0); b.add(l); } }
  const mbox = rbox(0.45, 0.9, 0.4, std("#c9433a", 0.3), 0.08); mbox.position.set(3.5, 0.6, -24); root.add(mbox);
  // the road out of town, up the hill; Drizzleton beyond it under its own rain cloud
  const road = new THREE.Mesh(new THREE.PlaneGeometry(4, 60), std("#b5986c", 0.9)); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.006, -78); root.add(road);
  for (const [x, zz, s] of [[-7, -46, 1.2], [6.5, -48, 1.0], [-9, -55, 1.4], [9, -58, 1.3], [-5, -62, 0.9], [12, -66, 1.5]] as const) tree(root, x, zz, s, x * 3 + zz);
  // fields and hedges round the town (the aerial view reads as countryside, not a plain green floor)
  const fieldCols = ["#8cc65a", "#c9b45a", "#6fb04a", "#a6cf6a", "#d9c27a"];
  for (let i = 0; i < 26; i++) {
    const sd = i % 2 ? 1 : -1, fx = sd * (22 + rnd(i) * 40), fz = 10 - rnd(i + 3) * 80, fw = 12 + rnd(i + 5) * 14, fd = 10 + rnd(i + 7) * 14;
    const fld = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = fieldCols[i % 5]; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(60,80,30,0.25)"; g.lineWidth = 3; for (let y = 4; y < 128; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); } }), roughness: 0.95 }));
    fld.rotation.x = -Math.PI / 2; fld.rotation.z = (rnd(i + 9) - 0.5) * 0.3; fld.position.set(fx, 0.003, fz); fld.receiveShadow = true; root.add(fld);
    const hedge = box(fw, 0.6, 0.5, std("#3f7a2e", 0.85)); hedge.position.set(fx, 0.3, fz + fd / 2); hedge.rotation.y = fld.rotation.z; root.add(hedge);
  }
  for (let i = 0; i < 40; i++) { const sd = i % 2 ? 1 : -1; tree(root, sd * (12 + rnd(i * 3) * 50), 12 - rnd(i * 5) * 90, 0.8 + 0.7 * rnd(i * 7), i * 13); }
  for (let i = 0; i < 30; i++) { const sd = i % 2 ? 1 : -1; bush(root, sd * (11 + rnd(i * 4) * 6), 8 - i * 1.6, 1 + 0.4 * rnd(i), i * 7); }   // bushes behind the buildings and along the edge of town
  const hillMat = std("#6cae48", 0.9);
  for (const [x, zz, r, y, col] of [[0, -150, 60, -40, "#6cae48"], [-70, -170, 70, -45, "#7fb85a"], [80, -175, 75, -50, "#7fb85a"], [-140, -260, 110, -80, "#9cc4a0"], [150, -280, 120, -85, "#a7c9b0"]] as const) { const h2 = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), col === "#6cae48" ? hillMat : std(col, 0.95)); h2.position.set(x, y, zz); h2.receiveShadow = true; root.add(h2); }   // nearer hills greener, far ones paler (haze)
  for (let i = 0; i < 24; i++) { const a = (rnd(i * 3) - 0.5) * 1.6, r2 = 30 + rnd(i * 5) * 25, tx = Math.sin(a) * r2, tz = -150 + Math.cos(a) * r2 * 0.9, ty = Math.sqrt(Math.max(0, 3600 - tx * tx - (tz + 150) ** 2)) - 40; if (ty > 2) { const t = new THREE.Group(); root.add(t); tree(t, tx, tz, 1.4 + rnd(i) * 0.6, i * 7); t.position.y = ty - 0.5; } }   // trees on the hill
  const climb = new THREE.Mesh(new THREE.PlaneGeometry(4, 70), std("#b5986c", 0.9)); climb.position.set(0, 9.5, -118); climb.rotation.x = -Math.PI / 2 + 0.33; root.add(climb);   // the road up the hill
  const far = new THREE.Group(); far.position.set(10, 14, -215); root.add(far);   // Drizzleton: a cluster of small houses
  for (let i = 0; i < 14; i++) { const hx = (rnd(i) - 0.5) * 30, hz = (rnd(i + 9) - 0.5) * 16, hh = 2 + 2 * rnd(i + 4); const hb = box(3, hh, 3, std(PALETTE[i % 8], 0.8)); hb.position.set(hx, hh / 2, hz); far.add(hb); const rf = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.6, 4), std(["#8e3b2f", "#4f5f7a"][i % 2], 0.6)); rf.rotation.y = Math.PI / 4; rf.position.set(hx, hh + 0.8, hz); far.add(rf); }
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(70, 30), new THREE.MeshBasicMaterial({ map: cloudCrisp(5, true), transparent: true, depthWrite: false, fog: false })); cloud.position.set(10, 42, -215); root.add(cloud);
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(50, 30), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (g) => { for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(150,165,185,${0.25 + 0.3 * rnd(i)})`; g.lineWidth = 1; const x = rnd(i + 1) * 64; g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 6, 256); g.stroke(); } }), transparent: true, depthWrite: false, fog: false })); shaft.position.set(10, 26, -214); root.add(shaft);   // its rain
  parts.drizzleton = far;
  // light
  if (light === "day") {
    root.add(new THREE.HemisphereLight("#6a98f2", "#55684a", 0.35));
    const sun = new THREE.DirectionalLight("#ffe7c4", 3.3); sun.position.set(-30, 40, 18); sun.target.position.set(0, 0, -15); sun.castShadow = true;
    sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 40, bottom: -40, near: 5, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; root.add(sun, sun.target);
  } else if (rain) {
    root.add(new THREE.HemisphereLight("#a9b6c8", "#4a5048", 1.1));
    const sun = new THREE.DirectionalLight("#cfd8e6", 0.8); sun.position.set(-20, 40, 10); sun.castShadow = false; root.add(sun);
  } else {
    root.add(new THREE.HemisphereLight("#2a3d80", "#0c0b16", 0.14));
    const moon = new THREE.DirectionalLight("#8fa8ff", 0.7); moon.position.set(40, 50, -60); moon.target.position.set(0, 0, -10); moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 40, bottom: -40, near: 5, far: 160 }); root.add(moon, moon.target);
    for (const zz of [6, -12, -30]) { const pl = new THREE.PointLight("#ffc070", 6, 12, 2); pl.position.set(-3.4, 3.8, zz); root.add(pl); }
  }
  // falling rain round the camera (moved per frame with setRain)
  let rainMesh: THREE.InstancedMesh | undefined;
  if (rain) { rainMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.45, 0.008), new THREE.MeshBasicMaterial({ color: "#d8e4f4", transparent: true, opacity: 0.55, depthWrite: false }), 2500); root.add(rainMesh); }
  const fog = night ? new THREE.Fog("#0c1430", 40, 260) : rain ? new THREE.Fog("#9aa6b6", 18, 140) : new THREE.Fog("#b4dcfc", 60, 320);
  return { root, marks: { hollis: new THREE.Vector3(-4.6, 0, -0.8), ollie: new THREE.Vector3(-5.6, 0, -39), hill: new THREE.Vector3(0, 0, -95) }, fog, bg: new THREE.Color(night ? "#0c1430" : rain ? "#9aa6b6" : "#8fc0ef"), parts, rain: rainMesh };
};

/** move the falling rain: drops in a 24 x 14 x 24 m box round c, falling 0.5 m per frame */
const RM = new THREE.Matrix4();
export const setRain = (rain: THREE.InstancedMesh | undefined, f: number, c: THREE.Vector3) => {
  if (!rain) return;
  for (let i = 0; i < rain.count; i++) {
    const y = 14 - ((rnd(i + 3) * 14 + f * 0.5) % 14);
    RM.makeRotationZ(0.08); RM.setPosition(c.x + (rnd(i) - 0.5) * 24, y, c.z + (rnd(i + 7) - 0.5) * 24); rain.setMatrixAt(i, RM);
  }
  rain.instanceMatrix.needsUpdate = true;
};

/** the meshes that get light baked in Blender (blender/bake_town.py): solid, lit, inside the town core (|x| < 16,
 *  -52 < z < 14, nothing over 120 m). Named B0000, B0001 ... in traversal order, so the export page and the scene
 *  that loads the bake agree on which mesh is which. */
export const bakeMeshes = (root: THREE.Object3D) => {
  root.updateMatrixWorld(true);
  const out: THREE.Mesh[] = [], bb = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.layers.isEnabled(0)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (Array.isArray(mat) || !mat.isMeshStandardMaterial || mat.transparent) return;
    bb.setFromObject(m); bb.getSize(size); bb.getCenter(mid);
    if (Math.max(size.x, size.z) > 120 || Math.abs(mid.x) > 16 || mid.z > 14 || mid.z < -52) return;
    m.name = "B" + String(out.length).padStart(4, "0"); out.push(m);
  });
  return out;
};
