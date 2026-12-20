// Sets for our own story "The Umbrella That Always Came Back" (study/scripts/umbrella_script.md).
// Mr. Hollis's hardware shop, lit for day or night. Built to the set technique measured on the reference channel
// (study/sets/SET_ANALYSIS.md): volumetric and glossy objects without outlines, dense readable shelves with legible
// lettering, one warm key with soft shadows and 1-2 stops between lit and shaded faces, cooler shade, deep staging.
// Every name, sign and product here is ours.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { canvasTex, normalTex, rnd, sign, word, woodPlanks, contactBlob, halo, SetKit } from "./rickset";

const std = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const rbox = (w: number, h: number, d: number, m: THREE.Material, r = 0.02) => { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); o.castShadow = o.receiveShadow = true; return o; };
const box = (w: number, h: number, d: number, m: THREE.Material) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = o.receiveShadow = true; return o; };

/** the story umbrella furled on its hook: mustard canopy with one red band, a wooden J handle, a paper price tag */
export const hungUmbrella = (wet = false) => {
  const g = new THREE.Group();
  const yel = std("#f2c230", wet ? 0.18 : 0.45, { metalness: 0 }), red = std("#d2463a", wet ? 0.2 : 0.45), wood = std("#8a5530", 0.35), steel = std("#4a4440", 0.3, { metalness: 0.6 });
  // pleated: an 8-sided furled canopy with flat faces (the pleats catch the light face by face)
  const yelF = std("#f2c230", wet ? 0.18 : 0.45, { flatShading: true });
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.012, 0.78, 8, 1), yelF); canopy.position.y = -0.47; canopy.rotation.y = 0.2; canopy.castShadow = true; g.add(canopy);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.031, 0.06, 8), new THREE.MeshStandardMaterial({ color: "#d2463a", roughness: wet ? 0.2 : 0.45, flatShading: true })); band.rotation.y = 0.2; band.position.y = -0.62; g.add(band);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 20), std("#d9a91f", 0.5)); strap.rotation.x = Math.PI / 2; strap.position.y = -0.3; g.add(strap);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.08, 8), steel); ferrule.position.y = -0.9; g.add(ferrule);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), steel); shaft.position.y = -0.04; g.add(shaft);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.017, 10, 24, Math.PI), wood); hook.position.set(-0.06, 0.02, 0); g.add(hook);   // the J, hanging over the wall hook
  const tag = sign(0.07, 0.1, (c, W, H) => { c.fillStyle = "#f6efdc"; c.fillRect(0, 0, W, H); c.strokeStyle = "#b9a888"; c.lineWidth = 6; c.strokeRect(3, 3, W - 6, H - 6); word(c, "$9", W / 2, H * 0.6, 64, "#c9433a"); });
  tag.position.set(0.06, -0.08, 0.03); tag.rotation.z = 0.25; g.add(tag);
  if (wet) {   // drips hanging off the tip and a little puddle under it
    for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), std("#bfe3ff", 0.05, { transparent: true, opacity: 0.85 })); d.scale.y = 1.5; d.position.set((k - 1) * 0.015, -0.97 - k * 0.04, 0); g.add(d); }
  }
  return g;
};

/** Mr. Hollis's shop. light: "day" (sun through the window, warm) or "night" (moonlight only, dark and blue) */
export const buildHollisShop = (light: "day" | "night" = "day"): SetKit & { parts: Record<string, THREE.Object3D> } => {
  const root = new THREE.Group(), night = light === "night";
  // ---- room: 6 m wide (x -3..3), back wall at z -2.6, front open to the camera, 3 m high
  const floorMat = new THREE.MeshStandardMaterial({ map: woodPlanks(8, [3, 3]), roughness: 0.42 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat); floor.rotation.x = -Math.PI / 2; floor.position.z = 0.8; floor.receiveShadow = true; root.add(floor);
  const plaster = canvasTex(1024, 512, (g) => {
    g.fillStyle = "#eadfc8"; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,250,235" : "150,130,100"},${0.06 * rnd(i + 3)})`; g.beginPath(); g.arc(rnd(i + 1) * 1024, rnd(i + 2) * 512, 3 + 14 * rnd(i + 4), 0, 7); g.fill(); }
  }, [3, 1.5]);
  const plasterN = normalTex(256, 256, (g) => { g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${0.15 * rnd(i)})`; g.beginPath(); g.arc(rnd(i + 1) * 256, rnd(i + 2) * 256, 2 + 6 * rnd(i + 3), 0, 7); g.fill(); } }, [6, 3], 1.5);
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster, normalMap: plasterN, roughness: 0.9 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), wallMat); back.position.set(0, 1.5, -2.6); back.receiveShadow = true; root.add(back);
  for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(5, 3), wallMat); w.position.set(sd * 3, 1.5, -0.1); w.rotation.y = -sd * Math.PI / 2; w.receiveShadow = true; root.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), std("#d8cbb2", 0.95)); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3, -0.1); root.add(ceil);
  for (let i = 0; i < 5; i++) { const b = box(6, 0.12, 0.14, std("#6e4a2e", 0.55)); b.position.set(0, 2.93, -2.4 + i * 1.05); root.add(b); }   // ceiling beams
  // wainscot: dark green panels to 1 m, a moulding on top
  const green = std("#2f5b4a", 0.5), moulding = std("#24463a", 0.4);
  const wain = (w: number, x: number, z: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    const base = box(w, 1.0, 0.04, green); base.position.y = 0.5; g.add(base);
    const top = rbox(w, 0.06, 0.08, moulding, 0.015); top.position.set(0, 1.02, 0.02); g.add(top);
    for (let x0 = -w / 2 + 0.2; x0 < w / 2 - 0.3; x0 += 0.6) { const p = rbox(0.48, 0.66, 0.03, std("#356852", 0.45), 0.02); p.position.set(x0 + 0.24, 0.48, 0.03); g.add(p); }
    root.add(g);
  };
  wain(6, 0, -2.58, 0); wain(5, -2.98, -0.1, Math.PI / 2); wain(5, 2.98, -0.1, -Math.PI / 2);
  // ---- the shop sign over the back shelves
  const shopSign = sign(1.3, 0.5, (g, W, H) => {   // two lines, so it reads whole in a vertical frame
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#7a2f25"); gr.addColorStop(1, "#5c2219"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = "#e6b54a"; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28);
    // sized to the sign (fixed pixel sizes spilled off its edges): ~0.13 W per letter for HOLLIS, 0.1 for HARDWARE
    word(g, "HOLLIS", W / 2, H * 0.43, W * 0.16, "#f4d27a", "#3a160f", W * 0.008); word(g, "HARDWARE", W / 2, H * 0.72, W * 0.1, "#f4d27a", "#3a160f", W * 0.006); word(g, "EST. 1961", W / 2, H * 0.9, W * 0.045, "#f1e2bd");
  });
  shopSign.position.set(-0.4, 2.68, -2.2); root.add(shopSign);   // above and in front of the shelf tops (they hid half of it)
  // ---- back shelves: three bays of goods with legible labels
  const shelfWood = std("#7a5232", 0.5);
  const goods: string[][] = [["NAILS", "SCREWS", "BOLTS", "HINGES"], ["PAINT", "GLUE", "TWINE", "WAX"], ["FUSES", "BULBS", "SOAP", "MATCHES"]];
  const labelCols = ["#c9433a", "#2f6fae", "#e2a72e", "#4f8f4a", "#8a5ac8", "#d97a2a"];
  for (let bay = 0; bay < 3; bay++) {
    const bx = -1.9 + bay * 1.9;
    for (const sd of [-1, 1]) { const up = box(0.05, 1.55, 0.34, shelfWood); up.position.set(bx + sd * 0.82, 1.78, -2.4); root.add(up); }
    for (let row = 0; row < 3; row++) {
      const y = 1.1 + row * 0.5, sh = rbox(1.7, 0.04, 0.36, shelfWood, 0.01); sh.position.set(bx, y, -2.4); root.add(sh);
      for (let k = 0; k < 6; k++) {
        const i = bay * 100 + row * 10 + k, kind = (bay + row + k) % 3, x = bx - 0.7 + k * 0.28;
        if (kind === 0) {   // a labelled box
          const lbl = goods[bay][(row + k) % 4], col = labelCols[(i + row) % labelCols.length];
          const bx2 = sign(0.22, 0.2, (g, W, H) => { g.fillStyle = "#d9c19a"; g.fillRect(0, 0, W, H); g.fillStyle = col; g.fillRect(0, H * 0.32, W, H * 0.36); word(g, lbl, W / 2, H * 0.52 + 6, Math.min(34, (W * 0.86) / (lbl.length * 0.64)), "#ffffff"); g.strokeStyle = "#a88f68"; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4); });
          const body = box(0.22, 0.2, 0.22, std("#d9c19a", 0.8)); body.position.set(x, y + 0.12, -2.4); root.add(body);
          bx2.position.set(x, y + 0.12, -2.288); root.add(bx2);
        } else if (kind === 1) {   // a glossy paint can with a coloured label
          const col = labelCols[(i * 7) % labelCols.length];
          const can = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.18, 24), std("#b9bcc0", 0.25, { metalness: 0.7 })); can.position.set(x, y + 0.11, -2.4); can.castShadow = true; root.add(can);
          const lab = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.1, 24, 1, true), std(col, 0.4)); lab.position.copy(can.position); root.add(lab);
          const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 24), std("#8d9196", 0.2, { metalness: 0.8 })); lid.position.set(x, y + 0.205, -2.4); root.add(lid);
        } else {   // a glass jar of screws
          const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), std("#cfe6ea", 0.05, { transparent: true, opacity: 0.55 })); jar.position.set(x, y + 0.1, -2.4); root.add(jar);
          const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.1, 20), std("#8a8f96", 0.35, { metalness: 0.6 })); fill.position.set(x, y + 0.07, -2.4); root.add(fill);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.063, 0.063, 0.03, 20), std(labelCols[i % 6], 0.35)); cap.position.set(x, y + 0.195, -2.4); root.add(cap);
        }
      }
    }
  }
  // ---- tools on a pegboard on the right wall
  const peg = sign(1.6, 1.0, (g, W, H) => { g.fillStyle = "#c8a57a"; g.fillRect(0, 0, W, H); g.fillStyle = "#8a6a46"; for (let y = 20; y < H; y += 40) for (let x = 20; x < W; x += 40) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } });
  peg.position.set(2.96, 1.9, -1.2); peg.rotation.y = -Math.PI / 2; root.add(peg);
  for (let k = 0; k < 4; k++) {   // hammers and a saw, 3D
    const t = new THREE.Group(); t.position.set(2.9, 2.0 - (k % 2) * 0.35, -1.75 + k * 0.33); t.rotation.y = -Math.PI / 2;
    if (k < 3) { const h = box(0.03, 0.34, 0.03, std("#a8743f", 0.5)); t.add(h); const hd = rbox(0.14, 0.05, 0.05, std("#5a5e66", 0.3, { metalness: 0.7 }), 0.01); hd.position.y = 0.17; t.add(hd); }
    else { const bl = box(0.36, 0.12, 0.01, std("#c9ccd1", 0.25, { metalness: 0.8 })); t.add(bl); const hd = rbox(0.1, 0.12, 0.03, std("#a8743f", 0.5), 0.02); hd.position.x = -0.22; t.add(hd); }
    root.add(t);
  }
  // ---- the counter, centre-left, with the cash register and a bell
  const counter = new THREE.Group(); counter.position.set(-0.9, 0, -1.2); root.add(counter);
  const cw = 2.0, ch = 1.0, cd = 0.6;
  const front = rbox(cw, ch, cd, std("#6b4429", 0.45), 0.02); front.position.y = ch / 2; counter.add(front);
  for (let k = 0; k < 3; k++) { const p = rbox(0.56, 0.68, 0.02, std("#7b5233", 0.4), 0.02); p.position.set(-0.66 + k * 0.66, 0.5, cd / 2 + 0.005); counter.add(p); }
  const top = rbox(cw + 0.12, 0.06, cd + 0.12, std("#8c5a33", 0.18), 0.02); top.position.y = ch + 0.03; counter.add(top);   // varnished, glossy
  const reg = new THREE.Group(); reg.position.set(0.45, ch + 0.06, -0.05); counter.add(reg);
  const regBody = rbox(0.42, 0.26, 0.34, std("#b08a3a", 0.22, { metalness: 0.75 }), 0.04); regBody.position.y = 0.13; reg.add(regBody);   // brass register
  const regTop = rbox(0.36, 0.14, 0.18, std("#9a7832", 0.25, { metalness: 0.75 }), 0.03); regTop.position.set(0, 0.32, -0.05); regTop.rotation.x = -0.3; reg.add(regTop);
  const drawer = rbox(0.4, 0.08, 0.3, std("#7e6028", 0.3, { metalness: 0.6 }), 0.015); drawer.position.set(0, 0.04, 0.03); reg.add(drawer);
  const sale = sign(0.16, 0.08, (g, W, H) => { g.fillStyle = "#f3efe2"; g.fillRect(0, 0, W, H); word(g, "$ 9.00", W / 2, H * 0.62, 54, "#2a2a2a"); });
  sale.position.set(0, 0.43, 0.02); sale.rotation.x = -0.3; reg.add(sale);
  for (let k = 0; k < 9; k++) { const key = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 12), std("#efe8d6", 0.3)); key.position.set(-0.08 + (k % 3) * 0.08, 0.27 + Math.floor(k / 3) * 0.02, 0.12 - Math.floor(k / 3) * 0.05); key.rotation.x = -0.3; reg.add(key); }
  const deskBell = new THREE.Group(); deskBell.position.set(-0.55, ch + 0.06, 0.12); counter.add(deskBell);
  const bellDome = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std("#c9cdd3", 0.15, { metalness: 0.9 })); bellDome.position.y = 0.025; deskBell.add(bellDome);
  const bellBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.025, 24), std("#3b3b40", 0.4)); bellBase.position.y = 0.012; deskBell.add(bellBase);
  // ---- the umbrella hook on the left of the counter (the story's star), on a brass wall hook
  // on the left wall between the shelves and the door, clear of everything, facing into the room
  const hookWall = new THREE.Group(); hookWall.position.set(-2.96, 0, -1.65); hookWall.rotation.y = Math.PI / 2; root.add(hookWall);
  const hookPlate = rbox(0.08, 0.14, 0.02, std("#b48a3c", 0.25, { metalness: 0.8 }), 0.01); hookPlate.position.set(0, 1.86, 0.01); hookWall.add(hookPlate);
  const hookArm = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 16, Math.PI), std("#b48a3c", 0.25, { metalness: 0.8 })); hookArm.rotation.y = Math.PI / 2; hookArm.position.set(0, 1.86, 0.06); hookWall.add(hookArm);
  const umb = hungUmbrella(false); umb.position.set(0, 1.83, 0.09); hookWall.add(umb);
  const umbWet = hungUmbrella(true); umbWet.position.copy(umb.position); umbWet.visible = false; hookWall.add(umbWet);
  const hookLabel = sign(0.3, 0.12, (g, W, H) => { g.fillStyle = "#f6efdc"; g.fillRect(0, 0, W, H); g.strokeStyle = "#7a2f25"; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6); word(g, "UMBRELLAS", W / 2, H * 0.62, 42, "#7a2f25"); });
  hookLabel.position.set(0, 2.06, 0.012); hookWall.add(hookLabel);
  // ---- the front door on the left wall: glass panel, brass knob, a bell on a curled bracket
  const door = new THREE.Group(); door.position.set(-2.97, 0, 0.4); door.rotation.y = Math.PI / 2; root.add(door);
  const frame = box(1.0, 2.2, 0.06, std("#24463a", 0.4)); frame.position.y = 1.1; door.add(frame);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.9), new THREE.MeshStandardMaterial({ color: night ? "#1b2a4a" : "#bfe0f4", roughness: 0.05, metalness: 0.1, emissive: night ? "#0d1730" : "#7fb4d8", emissiveIntensity: night ? 0.4 : 0.35 })); glass.position.set(0, 1.55, 0.035); door.add(glass);
  const gw = sign(0.6, 0.18, (g, W, H) => { word(g, "OPEN", W / 2, H * 0.68, 90, night ? "#c9c3b0" : "#c9433a", "#ffffff", 4); }); gw.position.set(0, 1.25, 0.037); (gw.material as THREE.MeshStandardMaterial).transparent = true; door.add(gw);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), std("#c9a14a", 0.2, { metalness: 0.9 })); knob.position.set(0.38, 1.0, 0.06); door.add(knob);
  const bellGroup = new THREE.Group(); bellGroup.position.set(0.42, 2.28, 0.12); door.add(bellGroup);
  const bracket = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI * 1.2), std("#3b3b40", 0.4, { metalness: 0.6 })); bracket.rotation.z = Math.PI * 0.9; bellGroup.add(bracket);
  const shopBell = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 20, 1, true), std("#d3a64a", 0.15, { metalness: 0.9, side: THREE.DoubleSide })); shopBell.position.set(0.05, -0.08, 0); bellGroup.add(shopBell);
  // ---- the wall clock (hands set per shot via parts.clockH / clockM)
  const clock = new THREE.Group(); clock.position.set(2.94, 2.3, -0.1); clock.rotation.y = -Math.PI / 2; root.add(clock);   // clear of the shelves
  const rimC = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 40), std("#6b4429", 0.3)); rimC.rotation.x = Math.PI / 2; clock.add(rimC);
  const face = sign(0.42, 0.42, (g, W, H) => {
    g.fillStyle = "#f6f0e0"; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill();
    g.strokeStyle = "#2a2324"; for (let k = 0; k < 60; k++) { const a = (k / 60) * Math.PI * 2, r0 = W * (k % 5 ? 0.45 : 0.41); g.lineWidth = k % 5 ? 2 : 6; g.beginPath(); g.moveTo(W / 2 + Math.sin(a) * r0, H / 2 - Math.cos(a) * r0); g.lineTo(W / 2 + Math.sin(a) * W * 0.47, H / 2 - Math.cos(a) * W * 0.47); g.stroke(); }
    for (const [k, t] of [[0, "12"], [3, "3"], [6, "6"], [9, "9"]] as const) { const a = (k / 12) * Math.PI * 2; word(g, t, W / 2 + Math.sin(a) * W * 0.31, H / 2 - Math.cos(a) * H * 0.31 + W * 0.045, W * 0.13, "#2a2324"); }
  });
  (face.material as THREE.MeshStandardMaterial).transparent = true; face.position.z = 0.032; clock.add(face);
  const hand = (len: number, w: number) => { const p = new THREE.Group(); const m = box(w, len, 0.006, std("#1e1a1c", 0.4)); m.position.y = len / 2; p.add(m); p.position.z = 0.04; clock.add(p); return p; };
  const clockH = hand(0.11, 0.018), clockM = hand(0.16, 0.012);
  // ---- the window on the right wall: day sky or night with stars
  const win = new THREE.Group(); win.position.set(2.97, 1.75, 1.0); win.rotation.y = -Math.PI / 2; root.add(win);
  const view = sign(1.2, 1.1, (g, W, H) => {
    if (night) { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#0b1430"); gr.addColorStop(1, "#1c2d58"); g.fillStyle = gr; g.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,250,230,${0.5 + 0.5 * rnd(i)})`; g.beginPath(); g.arc(rnd(i + 1) * W, rnd(i + 2) * H * 0.8, 1.5 + 2.5 * rnd(i + 3), 0, 7); g.fill(); } g.fillStyle = "#f4f0d8"; g.beginPath(); g.arc(W * 0.72, H * 0.24, 40, 0, 7); g.fill(); }
    else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#3f86d8"); gr.addColorStop(1, "#a9d6f6"); g.fillStyle = gr; g.fillRect(0, 0, W, H); g.fillStyle = "#ffffff"; for (const [x, y, r] of [[0.3, 0.3, 60], [0.42, 0.26, 50], [0.7, 0.45, 44]]) { g.beginPath(); g.arc(x * W, y * H, r, 0, 7); g.fill(); } }
    g.fillStyle = night ? "#121a2e" : "#6fa35a"; g.fillRect(0, H * 0.82, W, H * 0.18);   // a line of rooftops / hedge
  }, night ? 0.6 : 0.9);
  view.position.z = -0.02; win.add(view);
  const wf = std("#f1e9d6", 0.4);
  for (const [w, h, x, y] of [[1.3, 0.07, 0, 0.58], [1.3, 0.07, 0, -0.58], [0.07, 1.2, 0.62, 0], [0.07, 1.2, -0.62, 0], [1.2, 0.04, 0, 0], [0.04, 1.1, 0, 0]] as const) { const b = box(w, h, 0.06, wf); b.position.set(x, y, 0.01); win.add(b); }
  const sill = rbox(1.4, 0.05, 0.18, wf, 0.015); sill.position.set(0, -0.62, 0.08); win.add(sill);
  // ---- floor clutter that makes the room read as lived in
  const crate = rbox(0.5, 0.36, 0.4, new THREE.MeshStandardMaterial({ map: woodPlanks(3), roughness: 0.6 }), 0.015); crate.position.set(1.9, 0.18, -1.6); crate.rotation.y = 0.2; root.add(crate);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.3, 28, 1, true), std("#a9adb3", 0.25, { metalness: 0.75, side: THREE.DoubleSide })); bucket.position.set(2.3, 0.15, -1.2); bucket.castShadow = true; root.add(bucket);
  const broom = box(0.03, 1.3, 0.03, std("#c99a5a", 0.5)); broom.position.set(2.6, 0.65, -2.3); broom.rotation.z = 0.12; root.add(broom);
  const brush = rbox(0.3, 0.16, 0.08, std("#d9b35a", 0.8), 0.03); brush.position.set(2.53, 0.08, -2.3); root.add(brush);
  for (const o of [crate, bucket, counter]) { const b = contactBlob(0.9, 0.7, 0.3); b.position.set(o.position.x, 0.003, o.position.z); root.add(b); }
  const mat = sign(1.1, 0.6, (g, W, H) => { g.fillStyle = "#7a2f25"; g.fillRect(0, 0, W, H); g.strokeStyle = "#c98a4a"; g.lineWidth = 14; g.strokeRect(18, 18, W - 36, H - 36); word(g, "WELCOME", W / 2, H * 0.6, 90, "#e9c27a"); });
  mat.rotation.x = -Math.PI / 2; mat.rotation.z = Math.PI / 2; mat.position.set(-2.4, 0.006, 0.4); root.add(mat);
  // ---- light: day = warm sun through the window and a soft fill; night = blue moonlight only, the room mostly dark
  if (!night) {
    root.add(new THREE.HemisphereLight("#bcd4f2", "#6d4c34", 0.55));
    const sun = new THREE.DirectionalLight("#ffe2b4", 2.6); sun.position.set(6, 5, 2.5); sun.target.position.set(-1, 0, -1.5); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; root.add(sun, sun.target);
    const lamp = new THREE.PointLight("#ffd9a0", 1.6, 5, 2); lamp.position.set(0, 2.6, -1.0); root.add(lamp);
  } else {
    root.add(new THREE.HemisphereLight("#2a3d80", "#0c0b16", 0.1));   // round 3: still read warm-brown; the wood stays warm under weak blue light
    const moon = new THREE.DirectionalLight("#7f9cff", 0.85); moon.position.set(6, 4, 2.5); moon.target.position.set(-1, 0, -1.5); moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048); Object.assign(moon.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03; root.add(moon, moon.target);
    const glow = halo(0.6, "#bcd0ff", 0.35); glow.position.set(2.9, 1.75, 1.0); root.add(glow);
  }
  const marks = { counter: new THREE.Vector3(-0.9, 0, -0.6), hook: new THREE.Vector3(-2.87, 1.5, -1.65), door: new THREE.Vector3(-2.6, 0, 0.4), clock: new THREE.Vector3(2.9, 2.3, -0.1), window: new THREE.Vector3(2.9, 1.75, 1.0) };
  return {
    root, marks,
    fog: night ? new THREE.Fog("#0f1526", 6, 18) : new THREE.Fog("#efe6d4", 9, 22), bg: new THREE.Color(night ? "#0f1526" : "#efe6d4"),
    parts: { umbrella: umb, umbrellaWet: umbWet, clockH, clockM, drawer, shopBell: bellGroup, deskBell },
  };
};

/** set the wall clock: hours 0-12, minutes 0-60 */
export const setClock = (parts: Record<string, THREE.Object3D>, h: number, m: number) => {
  parts.clockH.rotation.z = -((h % 12) + m / 60) / 12 * Math.PI * 2;
  parts.clockM.rotation.z = -(m / 60) * Math.PI * 2;
};
