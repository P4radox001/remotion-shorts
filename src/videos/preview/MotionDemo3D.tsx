// MotionDemo in a real 3D room (three.js, like the bridge short): same narration, shots, poses and timing as the
// 2D MotionDemo, but the room is modelled (walls, wainscot, door, rug), lit by a real spot lamp with shadow maps (the
// character card casts its own silhouette), a warm doorway light, cool hemisphere fill, a fake volumetric cone + dust,
// world ink lines (InkPass), lens blur, emissive bloom and neutral tone mapping. Captions, sound rings and the white
// flash stay 2D on top.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, getInputProps, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { Pen, bodyFront, bodySide, FrontOpts, SideOpts, handPoint, Outfit, fxStars, INK, Expr } from "../bridge/toon";
import { idle, blinkAt, gesture, spring, wobble, push, shake, jolt, ease, exprTrack } from "../bridge/life";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, GrainEffect } from "../bridge/lensblur";
import { GradeEffect, GradeParams } from "../bridge/grade";
// room grade: lifted, coloured blacks (no pure black), brighter mids, a little more colour, violet in the shadows,
// warm highlights and a soft vignette
const GRADE_ROOM: GradeParams = {
  ky: [0.03, 0.15, 0.33, 0.53, 0.71, 0.86, 1], sat: [1.05, 1.15, 1.05],
  tintS: [0.02, 0.006], tintM: [0, 0], tintH: [-0.012, 0.008], vig: [0.18, 0.42],
};
import { SU } from "../bridge/cast";
import { W, H, FPS } from "./kit";
import { HERO, SHOTS, XF, HIT, EXPR, card, rings, popWord, MOTION_FRAMES } from "./MotionDemo";

export const MOTION3D_FRAMES = MOTION_FRAMES;
const HERO3D: Outfit = {
  ...HERO, skin: "#f3ece4", arms: "#1e1820", armW: 6.2,          // pale skin, our own hair / jacket
  limbs: { arm: "#4d4656", leg: "#5d6282" },                     // inked tubes with a lighter core, mitten hands
  faceK: 1.35, scarf: "#2a8f8a", pocket: true, body: { torso: 1.35, legs: 1.75, egg: 0.2 },
};
// expressions change on most words (the 2D clip's track is too sparse for the close shots)
const EXPR3D = exprTrack<Expr>([[0, "smile"], [0.83, "relief"], [1.53, "neutral"], [1.69, "nervous"], [2.06, "pained"], [3.0, "smug"], [4.1, "grin"],
  [4.6, "neutral"], [4.99, "grin"], [5.34, "smile"], [6.46, "smile_closed"], [7.5, "smile"], [8.05, "whistle"], [HIT, "shock"], [9.6, "dazed"]], FPS);

// ---------------- painted textures ----------------
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
const plaster = () => canvasTex(512, 512, (g) => {
  g.fillStyle = "#6f93ad"; g.fillRect(0, 0, 512, 512);   // dusty blue: cool wall against the orange jacket and warm lamp
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,240,220" : "40,25,30"},0.05)`; g.beginPath(); g.arc(rnd(i + 1) * 512, rnd(i + 2) * 512, 20 + 60 * rnd(i + 3), 0, 7); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${rnd(i + 200) > 0.5 ? "255,245,230" : "30,30,60"},0.02)`; g.fillRect(rnd(i + 201) * 512, 0, 6 + 22 * rnd(i + 202), 512); }   // roller streaks
}, [3, 2]);
const woodPlanks = (base: string, rows: number, rep: [number, number]) => canvasTex(512, 512, (g) => {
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
const rugTop = () => canvasTex(1024, 1024, (g) => {
  for (let i = 5; i >= 0; i--) {
    g.fillStyle = i % 2 ? "#b8453a" : "#ecd09a"; g.beginPath(); g.arc(512, 512, 90 + 84 * i, 0, 7); g.fill();
    g.strokeStyle = "rgba(60,30,15,0.35)"; g.lineWidth = 4; g.stroke();
  }
  g.strokeStyle = "#241726"; g.lineWidth = 14; g.beginPath(); g.arc(512, 512, 510, 0, 7); g.stroke();
});
const dotTex = () => canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,240,200,1)"); r.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

// ---------------- the room ----------------
const DOWN = new THREE.Vector3(0, -1, 0);
const DOOR_X = 2.0, DOOR_W = 1.25, DOOR_H = 2.6, WALL_Z = -3.0, WALL_H = 9;
// two-tone world shading: where the lamps do not reach, a flat light blue-violet fill replaces the grey hemisphere
// term (the warm lamps still paint the lit side), so shadows read as colour, not as dirt
const SHADE_FILL = { value: new THREE.Vector3(0.46, 0.43, 0.7) };
const lam = (o: THREE.MeshLambertMaterialParameters) => {
  const m = new THREE.MeshLambertMaterial(o);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShadeFill = SHADE_FILL;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uShadeFill;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse = diffuseColor.rgb * uShadeFill;");
  };
  m.customProgramCacheKey = () => "roomTone1";
  return m;
};
const box = (parent: THREE.Object3D, m: THREE.Material, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
  b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = true; b.receiveShadow = true; parent.add(b);
  return b;
};
const CARD_K = 2;   // character canvas pixels per design unit

// ---------------- set dressing: every wall and every depth layer carries something ----------------
const BOOKS = ["#a8433a", "#3f6a8a", "#d6a84a", "#4f7a4a", "#7a4a8a", "#c8b89a", "#2e4a6a", "#b86a3a"];
const plant = (R: THREE.Object3D, x: number, z: number, s: number) => {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.38 * s, 20), lam({ color: "#a65a38" }));
  pot.position.set(x, 0.19 * s, z); pot.castShadow = true; R.add(pot);
  const leafM = lam({ color: "#3f6e3a" }), leafM2 = lam({ color: "#5c8a46" });
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * s, 0.18 * s, 0.02 * s, 20), lam({ color: "#3a2618" }));
  soil.position.set(x, 0.37 * s, z); R.add(soil);
  // every leaf grows out of the soil: its base sits near the pot centre and it points up and out along its own axis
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
const dress = (R: THREE.Object3D, trimM: THREE.Material) => {
  const wz = WALL_Z + 0.05;
  // bookshelf, left of the hero's mark
  const shelfM = lam({ color: "#4e3222" }), sx0 = -3.7, sx1 = -2.25, sz1 = wz + 0.38;
  box(R, lam({ color: "#2e1c14" }), sx0, sx1, 0, 2.2, wz, wz + 0.02);
  box(R, shelfM, sx0, sx0 + 0.06, 0, 2.22, wz, sz1); box(R, shelfM, sx1 - 0.06, sx1, 0, 2.22, wz, sz1);
  [0, 0.56, 1.1, 1.64, 2.16].forEach((y) => box(R, shelfM, sx0, sx1, y, y + 0.06, wz, sz1));
  [0.06, 0.62, 1.16, 1.7].forEach((y, row) => {
    for (let x = sx0 + 0.08, i = 0; x < sx1 - 0.16; i++) {
      const k = row * 31 + i, w = 0.04 + 0.05 * rnd(k), h = 0.26 + 0.18 * rnd(k + 7);
      if (rnd(k + 3) < 0.12) { x += 0.12; continue; }   // gaps, so the rows do not read as a solid block
      const b = box(R, lam({ color: BOOKS[Math.floor(rnd(k + 5) * BOOKS.length)] }), x, x + w, y, y + h, wz + 0.06, wz + 0.06 + 0.22 + 0.06 * rnd(k + 9));
      if (rnd(k + 11) < 0.1) b.rotation.z = -0.2;
      x += w + 0.006;
    }
  });
  // window with a dusk sky (emissive, so it blooms a little) and mullions
  const sky = canvasTex(256, 320, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#3a3a78"); gr.addColorStop(0.55, "#d9776a"); gr.addColorStop(0.8, "#f6c27a"); gr.addColorStop(1, "#f6c27a");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
    g.fillStyle = "#2a2340"; for (let i = 0; i < 9; i++) { const w = 18 + 30 * rnd(i), h = 30 + 80 * rnd(i + 1), x = i * 30 - 10; g.fillRect(x, 320 - h, w, h); }
    g.fillStyle = "rgba(255,240,200,0.9)"; g.beginPath(); g.arc(70, 200, 16, 0, 7); g.fill();
  });
  const wx0 = -5.6, wx1 = -4.4, wy0 = 1.45, wy1 = 2.95;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(1.15, 1.08, 1.0) }));
  pane.position.set((wx0 + wx1) / 2, (wy0 + wy1) / 2, wz + 0.01); R.add(pane);
  box(R, trimM, wx0 - 0.1, wx1 + 0.1, wy0 - 0.12, wy0, wz, wz + 0.14); box(R, trimM, wx0 - 0.1, wx1 + 0.1, wy1, wy1 + 0.1, wz, wz + 0.08);
  box(R, trimM, wx0 - 0.1, wx0, wy0, wy1, wz, wz + 0.08); box(R, trimM, wx1, wx1 + 0.1, wy0, wy1, wz, wz + 0.08);
  box(R, trimM, (wx0 + wx1) / 2 - 0.03, (wx0 + wx1) / 2 + 0.03, wy0, wy1, wz, wz + 0.06); box(R, trimM, wx0, wx1, 2.2, 2.25, wz, wz + 0.06);
  // framed pictures and a clock on the wall
  const frame = (x: number, y: number, w: number, h: number, i: number) => {
    box(R, lam({ color: "#2a1a12" }), x - w / 2 - 0.05, x + w / 2 + 0.05, y - h / 2 - 0.05, y + h / 2 + 0.05, wz, wz + 0.04);
    const art = canvasTex(160, 128, (g) => {
      g.fillStyle = i ? "#e7d8b8" : "#7fa3b8"; g.fillRect(0, 0, 160, 128);
      g.fillStyle = i ? "#c0573e" : "#3f6a4a"; g.beginPath(); g.moveTo(0, 128); g.lineTo(55, 50); g.lineTo(100, 100); g.lineTo(130, 70); g.lineTo(160, 128); g.fill();
      g.fillStyle = i ? "#e0a84a" : "#f3e6b0"; g.beginPath(); g.arc(118, 34, 14, 0, 7); g.fill();
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lam({ map: art })); p.position.set(x, y, wz + 0.042); R.add(p);
  };
  frame(0.25, 2.05, 0.7, 0.55, 0); frame(-3.0, 2.75, 0.5, 0.4, 1); frame(3.55, 2.0, 0.45, 0.6, 1);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 32), [lam({ color: "#2a1a12" }), lam({ map: canvasTex(128, 128, (g) => {
    g.fillStyle = "#efe4cc"; g.fillRect(0, 0, 128, 128); g.strokeStyle = "#2a1a12"; g.lineWidth = 5; g.lineCap = "round";
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; g.beginPath(); g.moveTo(64 + 50 * Math.cos(a), 64 + 50 * Math.sin(a)); g.lineTo(64 + 56 * Math.cos(a), 64 + 56 * Math.sin(a)); g.stroke(); }
    g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.moveTo(64, 64); g.lineTo(90, 72); g.stroke();
  }) }), lam({ color: "#2a1a12" })]);
  clock.rotation.x = Math.PI / 2; clock.position.set(-1.55, 2.45, wz + 0.03); R.add(clock);
  // side table + table lamp (emissive shade) right of the door; plant left of the door
  const tableM = lam({ color: "#5a3a26" });
  box(R, tableM, 3.15, 3.85, 0.66, 0.72, -2.95, -2.4);
  for (const [lx, lz] of [[3.2, -2.9], [3.8, -2.9], [3.2, -2.45], [3.8, -2.45]]) box(R, tableM, lx - 0.03, lx + 0.03, 0, 0.66, lz - 0.03, lz + 0.03);
  box(R, lam({ color: "#3a4a5a" }), 3.45, 3.53, 0.72, 1.05, -2.72, -2.64);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 0.22, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.7), side: THREE.DoubleSide }));
  shade.position.set(3.49, 1.13, -2.68); R.add(shade);
  const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16), lam({ color: "#c8d6e0" })); mug.position.set(3.25, 0.77, -2.55); R.add(mug);
  plant(R, 0.85, -2.6, 1.3);
  // floor clutter: a cardboard box and a stack of books near the rug edge
  const crate = box(R, lam({ color: "#b58a5a" }), 2.75, 3.25, 0, 0.38, -1.25, -0.85); crate.rotation.y = 0.25;
  for (let i = 0; i < 4; i++) { const b = box(R, lam({ color: BOOKS[i * 2 % BOOKS.length] }), -2.85, -2.45, 0.07 * i, 0.07 * i + 0.065, -1.0, -0.72); b.rotation.y = 0.3 * rnd(i + 70) - 0.15; }
  // foreground plants close to the lens: soft framing (lens blur) for the wide shots
  plant(R, -2.2, 4.4, 1.9);   // only leaf tips reach the left frame edge, clear of the walk-in
  plant(R, 2.35, 3.7, 1.6);
};
// ---------------- 2D emotion marks drawn on the card around the head (they travel with him in 3D) ----------------
const qmark = (g: CanvasRenderingContext2D) => {
  g.font = "900 96px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
  g.lineWidth = 14; g.strokeStyle = INK; g.strokeText("?", 0, 0); g.fillStyle = "#ffd84a"; g.fillText("?", 0, 0);
};
const sparkle = (g: CanvasRenderingContext2D, r: number) => {
  g.beginPath();
  for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 - Math.PI / 2, rr = k % 2 ? r * 0.28 : r; g[k ? "lineTo" : "moveTo"](rr * Math.cos(a), rr * Math.sin(a)); }
  g.closePath(); g.lineWidth = 7; g.strokeStyle = INK; g.lineJoin = "round"; g.stroke(); g.fillStyle = "#fffbe8"; g.fill();
};
const emote = (g: CanvasRenderingContext2D, expr: string, t: number, hx: number, hy: number, R: number) => {
  const top = hy - R * 1.1;
  if (expr === "nervous" || expr === "pained") for (let i = 0; i < 2; i++) {               // "...and forget why": question marks pop up
    const k = spring((t - 1.78 - 0.2 * i) / 0.3); if (k < 0.02) continue;
    g.save(); g.translate(hx + R * (i ? 1.3 : 1.05), hy - R * 0.45 - i * 62 + 6 * Math.sin(t * 4 + i)); g.rotate((i ? 0.28 : -0.12) + 0.08 * Math.sin(t * 3 + i));
    g.scale(k * (i ? 0.75 : 1), k * (i ? 0.75 : 1)); qmark(g); g.restore();
  }
  if (expr === "smug") {                                              // the wink glints
    const k = Math.max(0, Math.sin(Math.min(1, Math.max(0, (t - 3.7) / 0.45)) * Math.PI));
    if (k > 0.02) { g.save(); g.translate(hx + R * 0.95, hy - R * 0.75); g.rotate(t * 2); g.scale(k, k); sparkle(g, 42); g.restore(); }
  }
  if (expr === "smile_closed" && t > 6.46 && t < 7.5) {               // "...by room.": pleased little twinkles
    for (let i = 0; i < 2; i++) { const k = Math.max(0, Math.sin(((t - 6.5 - 0.25 * i) * 2.4) % Math.PI)); g.save(); g.translate(hx + (i ? -1.0 : 1.0) * R, top + 30 * i); g.scale(k * 0.6, k * 0.6); sparkle(g, 40); g.restore(); }
  }
  if (expr === "dazed") { g.save(); g.translate(hx - 210 * 0.75, hy - R - 72); g.scale(0.75, 0.75); fxStars(new Pen(g), t * 0.9); g.restore(); }
};
class Room {
  root = new THREE.Group();
  spot: THREE.SpotLight; fill = new THREE.PointLight("#ffd29a", 7, 10, 2); bulb: THREE.Mesh; cord: THREE.Mesh; cone: THREE.Mesh; coneMat: THREE.ShaderMaterial; dust: THREE.Points;
  winLight = new THREE.PointLight("#ff9a5a", 6, 5, 2); tableLight = new THREE.PointLight("#ffc27a", 3, 2.5, 2); fg = new THREE.Group(); rimCv?: HTMLCanvasElement;
  hero: THREE.Mesh; shadowCard: THREE.Group; heroCv: HTMLCanvasElement; heroTex: THREE.CanvasTexture; cards: THREE.Mesh[] = [];
  glowMat: THREE.MeshBasicMaterial; doorLight = new THREE.PointLight("#ffc98a", 9, 9, 2); nextLight = new THREE.PointLight("#ffd29a", 7, 6, 2);
  /** the doorway flares at the reset: k = 0 normal, 1 full flash */
  doorFlare(k: number) { this.glowMat.color.setRGB(0.95 + 1.8 * k, 0.92 + 1.5 * k, 0.88 + 1.1 * k); this.doorLight.intensity = 9 + 30 * k; this.nextLight.intensity = 7 + 40 * k; }
  constructor() {
    const R = this.root;
    const wallM = lam({ map: plaster() }), woodM = lam({ color: "#2c3d6a" }), trimM = lam({ color: "#e6d6b4" }), panelM = lam({ color: "#3a4f86" });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), lam({ map: woodPlanks("#7a5236", 8, [4, 4]) }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = 2; floor.receiveShadow = true; R.add(floor);
    // back wall with a door opening, wainscot and panels
    const z0 = WALL_Z - 0.2, dl = DOOR_X - DOOR_W / 2, dr = DOOR_X + DOOR_W / 2;
    box(R, wallM, -8, dl, 0, WALL_H, z0, WALL_Z); box(R, wallM, dr, 8, 0, WALL_H, z0, WALL_Z); box(R, wallM, dl, dr, DOOR_H, WALL_H, z0, WALL_Z);
    const wz = WALL_Z + 0.05;
    box(R, woodM, -8, dl - 0.14, 0, 1.15, WALL_Z, wz); box(R, woodM, dr + 0.14, 8, 0, 1.15, WALL_Z, wz);
    box(R, trimM, -8, dl - 0.14, 1.15, 1.22, WALL_Z, wz + 0.04); box(R, trimM, dr + 0.14, 8, 1.15, 1.22, WALL_Z, wz + 0.04);
    for (let x = -7.6; x < 7.6; x += 0.9) if (x + 0.6 < dl - 0.2 || x > dr + 0.2) box(R, panelM, x, x + 0.6, 0.2, 0.95, wz, wz + 0.05);
    // door frame (jambs + lintel stand proud of the wall) and the glowing room beyond
    box(R, trimM, dl - 0.14, dl, 0, DOOR_H + 0.14, z0, WALL_Z + 0.08); box(R, trimM, dr, dr + 0.14, 0, DOOR_H + 0.14, z0, WALL_Z + 0.08);
    box(R, trimM, dl - 0.14, dr + 0.14, DOOR_H, DOOR_H + 0.14, z0, WALL_Z + 0.08);
    // the next room, modelled (so it has depth and ink lines through the doorway): warm walls, a painted back wall with a
    // window and a picture, an armchair, a bookshelf, a floor lamp, a plant, a rug and its own warm light
    const NZ0 = z0, NZ1 = -5.0, NX0 = 0.35, NX1 = 3.65, NH = 3.3, warmM = lam({ color: "#e8b77c" });
    box(R, warmM, NX0 - 0.1, NX0, 0, NH, NZ1, NZ0); box(R, warmM, NX1, NX1 + 0.1, 0, NH, NZ1, NZ0); box(R, lam({ color: "#d9a46a" }), NX0, NX1, NH, NH + 0.1, NZ1, NZ0);
    const backTex = canvasTex(330, 330, (g) => {
      g.fillStyle = "#f2cb8c"; g.fillRect(0, 0, 330, 330); g.fillStyle = "#e9bc7c"; for (let x = 0; x < 330; x += 22) g.fillRect(x, 0, 9, 330);   // striped wallpaper
      const sk = g.createLinearGradient(0, 70, 0, 190); sk.addColorStop(0, "#5b5f9e"); sk.addColorStop(1, "#f3b27a"); g.fillStyle = sk; g.fillRect(180, 70, 100, 120);   // window, dusk
      g.strokeStyle = "#8a5a34"; g.lineWidth = 8; g.strokeRect(180, 70, 100, 120); g.beginPath(); g.moveTo(230, 70); g.lineTo(230, 190); g.moveTo(180, 130); g.lineTo(280, 130); g.stroke();
      g.fillStyle = "#3b2a2a"; g.fillRect(48, 92, 74, 58); g.fillStyle = "#86b6c8"; g.fillRect(55, 99, 60, 44); g.fillStyle = "#4f7a4a"; g.beginPath(); g.moveTo(55, 143); g.lineTo(80, 115); g.lineTo(100, 135); g.lineTo(115, 122); g.lineTo(115, 143); g.fill();   // picture
      g.fillStyle = "#b07a48"; g.fillRect(0, 312, 330, 18);   // skirting
    });
    this.glowMat = new THREE.MeshBasicMaterial({ map: backTex, color: new THREE.Color(0.95, 0.92, 0.88) });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(NX1 - NX0, NH), this.glowMat); back.position.set((NX0 + NX1) / 2, NH / 2, NZ1 + 0.01); R.add(back);
    const nrug = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.02, 48), lam({ color: "#3f7f8c" })); nrug.scale.z = 0.6; nrug.position.set(2.1, 0.012, -4.2); R.add(nrug);
    const chairM = lam({ color: "#8a3f5e" });   // armchair, plum
    box(R, chairM, 2.35, 3.15, 0, 0.45, -4.85, -4.15); box(R, chairM, 2.35, 3.15, 0.45, 1.15, -4.95, -4.75);
    box(R, chairM, 2.3, 2.45, 0.3, 0.72, -4.9, -4.15); box(R, chairM, 3.05, 3.2, 0.3, 0.72, -4.9, -4.15);
    const shelfM2 = lam({ color: "#7a4a2c" }); box(R, shelfM2, 0.5, 1.4, 0, 1.9, -4.95, -4.6);   // bookshelf + books
    [0.45, 0.95, 1.45].forEach((y, row) => { for (let i = 0, x = 0.58; x < 1.3; i++) { const w = 0.05 + 0.05 * rnd(row * 17 + i); box(R, lam({ color: BOOKS[(row * 3 + i) % BOOKS.length] }), x, x + w, y, y + 0.3 + 0.1 * rnd(i + row), -4.62, -4.48); x += w + 0.01; } });
    box(R, lam({ color: "#2a2a30" }), 3.3, 3.34, 0, 1.55, -4.62, -4.58);   // floor lamp
    const nshade = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.22, 0.26, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.15, 0.72), side: THREE.DoubleSide }));
    nshade.position.set(3.32, 1.65, -4.6); R.add(nshade);
    plant(R, 1.75, -4.75, 1.1);
    this.nextLight.position.set(2.0, 2.7, -4.0); R.add(this.nextLight);
    this.doorLight.position.set(DOOR_X, 1.5, WALL_Z - 0.1); R.add(this.doorLight);
    // rug: a thin disc, so the ink pass outlines its edge
    const rug = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.03, 96), [lam({ color: "#7a2a26" }), lam({ map: rugTop() }), lam({ color: "#7a2a26" })]);
    rug.position.set(0, 0.015, -0.2); rug.receiveShadow = true; R.add(rug);
    dress(R, trimM);
    // closed room: a ceiling (cool, lit only by the fill), a two-step crown moulding and soft dark strips where
    // surfaces meet (wall/ceiling, wall/floor), so the box reads as a lived-in room instead of a stage flat
    const CEIL = 3.9;
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), lam({ map: plaster(), color: "#d8d4e6" }));
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, CEIL, WALL_Z + 6); R.add(ceil);
    box(R, trimM, -8, 8, CEIL - 0.12, CEIL, WALL_Z, wz + 0.14); box(R, trimM, -8, 8, CEIL - 0.2, CEIL - 0.12, WALL_Z, wz + 0.06);
    const aoTex = canvasTex(8, 128, (g) => { const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); });
    const ao = (w: number, h: number, op: number, set: (m: THREE.Mesh) => void) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: "#1c1634", alphaMap: aoTex, transparent: true, opacity: op, depthWrite: false }));
      m.layers.set(NOINK); set(m); R.add(m);
    };
    ao(16, 0.9, 0.45, (m) => m.position.set(0, CEIL - 0.2 - 0.45, wz + 0.15));                                        // wall under the moulding
    ao(16, 1.2, 0.5, (m) => { m.rotation.x = Math.PI / 2; m.position.set(0, CEIL - 0.005, wz + 0.15 + 0.6); m.rotation.z = Math.PI; });   // ceiling along the wall
    ao(16, 0.5, 0.4, (m) => { m.rotation.x = -Math.PI / 2; m.position.set(0, 0.035, wz + 0.06 + 0.25); });            // floor along the skirting
    // 4. practical lights: the dusk window throws warm-orange light into its corner, the table lamp lights its table
    this.winLight.position.set(-5.0, 2.1, -2.4); this.tableLight.position.set(3.49, 1.1, -2.5); R.add(this.winLight, this.tableLight);
    // 5. foreground framing for the close shots: a plant placed near the lens per shot (shown only in close-ups)
    plant(this.fg, 0, 0, 1.6); this.fg.visible = false; R.add(this.fg);
    // light: cool fill + warm hanging lamp (spot with a shadow map that also sees the NOINK character card)
    R.add(new THREE.HemisphereLight("#b8c8ea", "#5a4a44", 1.7));
    this.spot = new THREE.SpotLight("#ffd9a0", 60, 14, 0.7, 0.5, 2);
    this.spot.castShadow = true; this.spot.shadow.mapSize.set(2048, 2048); this.spot.shadow.bias = -0.0004; this.spot.shadow.normalBias = 0.02;
    this.spot.shadow.camera.layers.enable(NOINK); 
    R.add(this.spot, this.spot.target, this.fill);
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.2) })); R.add(this.bulb);
    this.cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3, 6), new THREE.MeshBasicMaterial({ color: "#140d0a" })); R.add(this.cord);
    // fake volumetric cone: additive, fades toward the floor and at the grazing edges
    this.coneMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uA: { value: 0.07 } },
      vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform float uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ float e = pow(abs(dot(vN, vV)), 1.6); gl_FragColor = vec4(vec3(1.0,0.86,0.62) * uA * e * (0.2 + 0.8*vUv.y*vUv.y), 1.0); }`,
    });
    const coneH = 3.3, coneGeo = new THREE.ConeGeometry(Math.tan(0.5) * coneH, coneH, 48, 1, true); coneGeo.translate(0, -coneH / 2, 0);
    this.cone = new THREE.Mesh(coneGeo, this.coneMat); this.cone.layers.set(NOINK); R.add(this.cone);
    // low dusk sun through the (off-screen left) window: a slanted shaft of two crossed additive quads, and the four
    // window panes printed on the floor where it lands
    const WIN = new THREE.Vector3(-5.0, 2.2, -2.85), HIT_F = new THREE.Vector3(-1.75, 0, -1.85), len = WIN.distanceTo(HIT_F);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `varying vec2 vUv; void main(){ float x = sin(3.14159*vUv.x); float a = 0.13 * x*x * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * (0.55 + 0.45*vUv.y);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.42) * a, 1.0); }`,
    });
    const beam = new THREE.Group();
    for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.1, len), beamMat); q.rotation.y = i * Math.PI / 2; q.layers.set(NOINK); beam.add(q); }
    beam.position.copy(WIN).add(HIT_F).multiplyScalar(0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), WIN.clone().sub(HIT_F).normalize()); R.add(beam);
    const panes = canvasTex(256, 160, (g) => {
      g.fillStyle = "#000"; g.fillRect(0, 0, 256, 160); g.filter = "blur(6px)"; g.fillStyle = "rgb(255,190,120)";
      for (const [x, y] of [[20, 14], [134, 14], [20, 84], [134, 84]]) g.fillRect(x, y, 102, 62);
    });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.0), new THREE.MeshBasicMaterial({ map: panes, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    patch.rotation.set(-Math.PI / 2, 0, -0.42); patch.position.set(HIT_F.x + 0.3, 0.01, HIT_F.z + 0.1); patch.layers.set(NOINK); R.add(patch);
    const dp = new Float32Array(70 * 3);
    this.dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dp, 3)),
      new THREE.PointsMaterial({ map: dotTex(), size: 0.035, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffe2b0" }));
    this.dust.layers.set(NOINK); this.dust.frustumCulled = false; R.add(this.dust);
    // the hero: one lit card redrawn every frame. Normals tilt up at the top so the overhead lamp lights the head
    // more than the legs (the flat drawing gets a top-down form gradient for free).
    const geo = new THREE.PlaneGeometry(600 * SU, 1000 * SU, 1, 8); geo.translate(0, (975 - 500) * SU, 0);
    const uv = geo.attributes.uv, nr = geo.attributes.normal;
    for (let i = 0; i < nr.count; i++) { const n = new THREE.Vector3(0, 0.55 + 0.9 * (uv.getY(i) - 0.45), 0.8).normalize(); nr.setXYZ(i, n.x, n.y, n.z); }
    this.heroCv = document.createElement("canvas"); this.heroCv.width = 600 * CARD_K; this.heroCv.height = 1000 * CARD_K;
    this.heroTex = new THREE.CanvasTexture(this.heroCv); this.heroTex.colorSpace = THREE.SRGBColorSpace; this.heroTex.anisotropy = 8;
    this.hero = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: this.heroTex, emissiveMap: this.heroTex, emissive: new THREE.Color(0.17, 0.17, 0.17), alphaTest: 0.5, side: THREE.DoubleSide }));
    this.hero.layers.set(NOINK); R.add(this.hero);
    // cast shadow: the figure's own silhouette (card alpha) laid flat on the floor from the soles, pointing away from
    // the lamp and stretched by its height (a shadow-mapped card is edge-on to an overhead light, so it casts a sliver)
    const shMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide,
      uniforms: { map: { value: this.heroTex }, uOp: { value: 0.6 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform sampler2D map; uniform float uOp; varying vec2 vUv;
        void main(){ float a = texture2D(map, vUv).a; float fade = mix(1.0, 0.45, vUv.y); gl_FragColor = vec4(0.07, 0.05, 0.13, a * uOp * fade); }`,
    });
    const flat = new THREE.Mesh(geo, shMat); flat.rotation.x = -Math.PI / 2; flat.renderOrder = 2; flat.layers.set(NOINK);
    this.shadowCard = new THREE.Group(); this.shadowCard.add(flat); R.add(this.shadowCard);
    // memory cards (unlit paper cut-outs)
    for (let i = 0; i < 3; i++) {
      const t = canvasTex(180, 200, (g) => card(g, 90, 100, 1, i, 0));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42 * 200 / 180), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }));
      m.layers.set(NOINK); m.visible = false; R.add(m); this.cards.push(m);
    }
  }
  lamp(x: number, z: number, flick: number, t: number, tx = x, tz = z, y = 3.2, fillK = 1) {
    this.spot.position.set(x, y, z); this.spot.target.position.set(tx, 0.4, tz); this.spot.intensity = 95 * flick;
    this.bulb.position.set(x, y, z); this.cord.position.set(x, y + 1.5, z);
    this.cone.position.set(x, y, z); this.cone.quaternion.setFromUnitVectors(DOWN, new THREE.Vector3(tx - x, 0.4 - y, tz - z).normalize()); this.coneMat.uniforms.uA.value = 0.07 * flick; this.fill.position.set(tx, 2.6, tz + 1.8); this.fill.intensity = 6 * fillK * flick;
    (this.bulb.material as THREE.MeshBasicMaterial).color.setRGB(5 * flick, 4.4 * flick, 3.2 * flick);
    const p = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const h = (rnd(i) * 3 + t * (0.05 + 0.08 * rnd(i + 50))) % 3, r = Math.tan(0.5) * h * Math.sqrt(rnd(i + 9)) * 0.85, a = rnd(i + 3) * 6.283 + 0.2 * Math.sin(t * 0.5 + i);
      p.setXYZ(i, x + r * Math.cos(a), y - 0.2 - h, z + r * Math.sin(a));
    }
    p.needsUpdate = true;
  }
  pose(x: number, y: number, z: number, opts0: FrontOpts, cam: THREE.Vector3, t: number, side?: SideOpts) {
    // never quite still: the head keeps wandering a little (turn + tilt), the body follows at 40 %
    const hw = 0.17 * Math.sin(t * 1.1 + 0.7) + 0.07 * Math.sin(t * 2.7 + 2), f0 = opts0.facing ?? 0;
    const opts: FrontOpts = side ? { ...opts0, facing: 1 } : { ...opts0, facing: f0 + 0.4 * hw, headFacing: (opts0.headFacing ?? f0) + hw, headTilt: (opts0.headTilt ?? 0) + 2.5 * Math.sin(t * 0.8 + 1), look: (opts0.look ?? 0) + 0.4 * hw };
    const yaw = Math.atan2(cam.x - x, cam.z - z);
    this.hero.position.set(x, y, z); this.hero.rotation.y = yaw;
    // light direction in the card's own 2D space (canvas angle the light comes FROM): feeds the drawing's painted
    // crescents and the extra form shading below
    const [cx0, chin] = handPoint(HERO3D, { x: 0, y: 0 }, 1, opts.facing ?? 0), [rx] = handPoint(HERO3D, { x: 100, y: 0 }, 1, opts.facing ?? 0);
    const R = (rx - cx0) / 2, [hcx0, hcy] = handPoint(HERO3D, { x: 0, y: -0.5 }, 1, opts.facing ?? 0), hcx = side ? hcx0 + 0.08 * R : hcx0;   // bodySide puts the head 4u forward
    const L = this.spot.position, lx = (L.x - x) * Math.cos(yaw) - (L.z - z) * Math.sin(yaw), ly = L.y - (y + (975 - hcy) * SU);
    const ang = Math.atan2(-ly, lx), ux = Math.cos(ang), uy = Math.sin(ang);
    const g = this.heroCv.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.heroCv.width, this.heroCv.height); g.setTransform(CARD_K, 0, 0, CARD_K, 0, 0);
    if (side) bodySide(new Pen(g), HERO3D, { ...side, light: ang }); else bodyFront(new Pen(g), HERO3D, { ...opts, light: ang });
    g.save(); g.globalCompositeOperation = "source-atop";
    g.save(); g.beginPath(); g.arc(hcx, hcy, R * 1.03, 0, 7); g.clip();                 // head: lit toward the lamp, cool falloff at the far rim
    const sx = hcx + ux * 0.4 * R, sy = hcy + uy * 0.4 * R, hg = g.createRadialGradient(sx, sy, 0.05 * R, sx, sy, 1.55 * R);
    hg.addColorStop(0, "rgba(255,250,240,0.12)"); hg.addColorStop(0.45, "rgba(255,250,240,0)"); hg.addColorStop(0.75, "rgba(84,74,120,0)"); hg.addColorStop(1, `rgba(70,62,112,${side ? 0.18 : 0.26})`);   // the profile head already paints its own crescent
    g.fillStyle = hg; g.fillRect(0, 0, 600, 1000); g.restore();
    g.beginPath(); g.rect(0, chin + 6, 600, 1000); g.clip();                             // body: across the light + darker toward the feet
    let bg = g.createLinearGradient(300 + ux * 120, 0, 300 - ux * 120, 0);
    bg.addColorStop(0, "rgba(255,240,215,0.14)"); bg.addColorStop(0.5, "rgba(255,240,215,0)"); bg.addColorStop(1, "rgba(60,50,100,0.32)");
    g.fillStyle = bg; g.fillRect(0, 0, 600, 1000);
    bg = g.createLinearGradient(0, chin, 0, 975); bg.addColorStop(0, "rgba(40,30,70,0)"); bg.addColorStop(1, "rgba(40,30,70,0.38)");
    g.fillStyle = bg; g.fillRect(0, 0, 600, 1000);
    g.restore();
    const rc = (this.rimCv ??= document.createElement("canvas")); rc.width = this.heroCv.width; rc.height = this.heroCv.height;
    const rg = rc.getContext("2d")!, vx = -Math.sign(ux || 1), vy = -0.35, ra = 9 * CARD_K, rb = 17 * CARD_K;
    rg.drawImage(this.heroCv, -vx * ra, -vy * ra);                                       // card(p + v*a): at least a in from the edge
    rg.globalCompositeOperation = "destination-in"; rg.drawImage(this.heroCv, 0, 0);
    rg.globalCompositeOperation = "destination-out"; rg.drawImage(this.heroCv, -vx * rb, -vy * rb);   // ...but less than b
    rg.globalCompositeOperation = "source-in"; rg.fillStyle = "rgba(255,214,160,0.55)"; rg.fillRect(0, 0, rc.width, rc.height);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop"; g.drawImage(rc, 0, 0); g.restore();
    emote(g, (side ? side.expr : opts0.expr) ?? "neutral", t, hcx, hcy, R);
    this.heroTex.needsUpdate = true;
    const dx = x - L.x, dz = z - L.z, r = Math.hypot(dx, dz) || 1e-3;
    this.shadowCard.position.set(x, Math.hypot(x, z + 0.2) < 2.3 ? 0.034 : 0.006, z); this.shadowCard.rotation.y = Math.atan2(-dx, -dz);
    this.shadowCard.scale.set(1, 1, Math.min(1.5, Math.max(0.3, r / Math.max(0.4, L.y - 2.1)))); // flat card's local y -> world -z: scale.z of the group stretches it
    ((this.shadowCard.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms.uOp.value = 0.6 * Math.max(0.2, 1 - y * 3);
  }
}

// ---------------- shots ----------------
type ShotState = { cam: [number, number, number]; look: [number, number, number]; cInf: number; roll?: number };
const animate = (room: Room, s: number, t: number, f: number, camObj: THREE.PerspectiveCamera): ShotState => {
  const e = EXPR3D.at(t), blink = e === "shock" || e === "dazed" ? 0 : blinkAt(f, 2, EXPR3D.swaps), id = idle(t, 2);
  room.cards.forEach((c) => (c.visible = false)); room.doorFlare(0); room.fg.visible = false;
  let st: ShotState;
  if (s === 0) {
    const p = ease(t / 3), cx = -1.0;
    st = { cam: [cx, 1.25, 7.4 - 0.7 * p], look: [cx, 1.15, 0], cInf: 3 };
    if (t >= 1.69) st = { cam: [-0.92, 1.45, 2.9 - 0.12 * (t - 1.69)], look: [-1.0, 1.42, 0], cInf: 12 };   // cut on "forget": medium close
    room.lamp(-0.5, -0.9, 1, t, -1.1, 0);
    // walk in from off-screen left: steady pace, then the last step brakes; the stride phase comes from the distance
    // covered (feet never slide) and the walk is 2.5 cycles long, so it ends on a contact with both feet down
    // side-view walk in from off-screen left (bodySide: the stance foot stays planted on the floor). The stride phase
    // comes from the distance covered, so the braking last step slows the legs with the body; 2 full cycles end on a
    // contact. On the stop he turns to the camera (front view), settles, then gets confused.
    const STRIDE_K = 0.7, CYCLE = 2 * 370 * STRIDE_K * SU, D = 2 * CYCLE, X0 = -1.0 - D, T = 1.5, TD = 0.42, v = D / (T - TD / 2);
    const u = Math.max(0, t - (T - TD)), dist = t >= T ? D : t < T - TD ? v * t : v * (T - TD) + v * (u - (u * u) / (2 * TD));
    const walking = t < T, phase = (dist / CYCLE) % 1;
    const settle = wobble(t, T, 0.07, 4.5), confused = spring((t - 1.69) / 0.45);
    // the turn to camera starts from the front view's own profile (facing 1), hides the swap in a blink + small dip, then
    // swings round through the 3/4 view instead of popping straight to it
    const swap = t >= T && t < T + 0.1, face = 1 - 0.5 * spring((t - T) / 0.35) - 0.5 * confused;
    camObj.position.set(...st.cam);
    if (t >= 1.69) { room.fg.visible = true; room.fg.position.set(st.cam[0] - 0.3, -0.12, st.cam[2] - 1.1); }
    const front: FrontOpts = {
      mode: "stand", expr: e, blink: swap ? 1 : blink, facing: face, look: t < 1.69 ? 0.7 : -0.7, headTilt: id.headTilt + 9 * confused,
      tilt: id.tilt - 25 * settle, squash: id.squash - settle - (swap ? 0.05 : 0), hands: t > 1.95 ? gesture("shrug", Math.max(0, spring((t - 2.0) / 0.3)), t) : undefined,   // "...why." face: { browLR: [5 * confused, 0] },
    };
    room.pose(X0 + dist, 0, 0, front, camObj.position, t, walking ? { mode: "march", phase, stride: STRIDE_K, stomp: 0.9, expr: e, blink, squash: id.squash } : undefined);
  } else if (s === 1) {
    const p = push(t, 3, 4.6, 0, 1), cx = -0.88;
    st = { cam: [cx, 1.55, 2.5 - 0.2 * p - 0.04 * (t - 3)], look: [cx, 1.47, 0], cInf: 13 };   // raised for the taller body
    if (t < 3.5) st = { cam: [DOOR_X - 0.35, 1.05, 0.4 - 0.35 * (t - 3)], look: [DOOR_X, 1.35, WALL_Z], cInf: 6, roll: 0.03 };   // insert on "Blame the": the door
    room.lamp(-0.4, -0.9, 1, t, -1.0, 0);
    const tiltIn = spring((t - 3.15) / 0.5), wink = t > 3.72 && t < 4.08 ? -1 : undefined;
    camObj.position.set(...st.cam);
    if (t >= 3.5) { room.fg.visible = true; room.fg.position.set(st.cam[0] + 0.3, -0.12, st.cam[2] - 1.1); }
    room.pose(-1.0, 0, 0, {
      mode: "stand", expr: e, blink: wink ? 0 : blink, look: 0.75, headTilt: -7 * tiltIn + id.headTilt * 0.5, squash: id.squash + wobble(t, 3.72, 0.05, 5),
      face: { browLR: [0, 7 * tiltIn], wink }, hands: gesture("point", Math.max(0, spring((t - 3.55) / 0.28)), t),   // "Blame the door." thumbs at it
    }, camObj.position, t);
  } else if (s === 2) {
    const p = ease((t - 4.6) / 2.9), cx = 1.05 + 0.15 * p;
    st = { cam: [cx, 1.3, 6.6 - 0.6 * p], look: [cx, 1.25, 0], cInf: 3.5 };
    if (t >= 5.34 && t < 6.46) st = { cam: [1.95, 2.85, 0.95 - 0.2 * (t - 5.34)], look: [1.95, 3.0, WALL_Z + 0.35], cInf: 8, roll: -0.04 };   // insert: the memory cards filing in
    room.lamp(1.15, -0.9, 1, t, 0.55, 0);
    camObj.position.set(...st.cam);
    room.pose(0.55, 0, 0, {
      mode: "stand", expr: e, blink, facing: 0.35, look: 0.7, headTilt: id.headTilt + 5, tilt: id.tilt, squash: id.squash,
      hands: t < 5.3 ? gesture("temple", Math.max(0, spring((t - 4.92) / 0.22)), t) : gesture("chin", Math.max(0, spring((t - 5.3) / 0.35)), t),   // "Your brain" taps the head, then thinks
    }, camObj.position, t);
    [5.34, 5.77, 6.25].forEach((tc, i) => {
      const c = room.cards[i], k = spring((t - tc) / 0.35) * 0.9;
      c.visible = k > 0.01; c.scale.setScalar(Math.max(0.01, k));
      c.position.set(1.45 + i * 0.5, 3.05 + (i % 2 ? 0 : 0.2), WALL_Z + 0.35); c.rotation.set(0, 0, -((i - 1) * 0.12 + 0.03 * Math.sin(t * 3 + i)));
    });
  } else {
    const [sx, sy] = shake(t, HIT, 34), kick = t > HIT ? 0.18 * Math.exp(-6 * (t - HIT)) : 0, p = push(t, 7.5, HIT, 0, 1);
    st = { cam: [DOOR_X + sx * 0.002, 0.8 + sy * 0.002, 3.4 - 0.55 * p - kick], look: [DOOR_X + sx * 0.0015, 1.45 + sy * 0.0015, -2.45], cInf: 5, roll: -0.09 * spring((t - HIT) / 0.3) };   // low angle; dutch after the hit
    const flick = t > HIT && t < HIT + 0.35 ? 0.5 + 0.5 * Math.round(Math.sin(t * 90) * 0.5 + 0.5) : 1;
    room.lamp(DOOR_X + 0.3, -3.4, flick, t, DOOR_X, -2.45, 2.3, 2.8);
    const j = jolt(t, HIT), startled = t > HIT && t < 9.6, dazed = t >= 9.6;
    const hands = startled ? gesture("hands_up", Math.max(0, spring((t - HIT) / 0.25)), t) : dazed ? gesture("limp", Math.min(1, (t - 9.6) / 0.3), t) : t > 7.95 ? gesture("offer", Math.max(0, spring((t - 8.0) / 0.3)), t) : undefined;   // "a doorway..." presents it
    camObj.position.set(...st.cam);
    room.pose(DOOR_X, -j.hop * 1.1 * SU, -2.45, {
      mode: "stand", expr: e, blink, look: dazed ? 0 : 0.2, headTilt: dazed ? 8 * Math.sin((t - 9.6) * 3) : id.headTilt, tilt: dazed ? 3 * Math.sin((t - 9.6) * 3 + 1) : id.tilt,
      squash: id.squash + j.squash, hands, face: { sweat: dazed ? 1 : 0 },
    }, camObj.position, t);
    // the reset, shown: his memory cards float over his head, then the doorway sucks them in (spiralling, shrinking,
    // staggered) and flares as they vanish
    const k0 = Math.max(0, (t - HIT) / 0.5);
    room.doorFlare(Math.max(0, Math.min(1, k0 * 2.5)) * Math.exp(-2.2 * k0));
    for (let i = 0; i < 3; i++) {
      const c = room.cards[i], appear = spring((t - 7.6 - 0.12 * i) / 0.35), k = Math.min(1, Math.max(0, (t - HIT - 0.06 * i) / 0.45)), e2 = k * k;
      const hx = DOOR_X - 0.42 + i * 0.42, hy = 2.45 + (i % 2 ? 0.12 : 0) + 0.03 * Math.sin(t * 2.2 + i), hz = -2.2;
      const sw = (1 - e2) * 0.35, a = k * 9 + i * 2.1;
      c.visible = appear > 0.01 && k < 1; c.scale.setScalar(Math.max(0.01, 0.7 * appear * (1 - e2)));
      c.position.set(hx + (DOOR_X - hx) * e2 + sw * Math.cos(a) * k, hy + (1.5 - hy) * e2 + sw * Math.sin(a) * k, hz + (WALL_Z - 0.4 - hz) * e2);
      c.rotation.set(0, 0, -((i - 1) * 0.12) + k * 7 * (i % 2 ? 1 : -1));
    }
  }
  return st;
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.45, luminanceThreshold: 1.2, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();

const Inner: React.FC<{ s: number }> = ({ s }) => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const room = useMemo(() => new Room(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADE_ROOM, 1),
    grain: new GrainEffect({ amount: 0.014, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
      <primitive object={fx.grain} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  const st = animate(room, s, t, f, cam);
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0);
  cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.copy(room.hero.position).setY(1.3).sub(cam.position).dot(fwd));
  fx.lens.cInf = st.cInf;
  fx.grain.seed = f;
  return (<><primitive object={room.root} dispose={null} />{post}</>);
};

const dpr = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const View: React.FC<{ s: number; alpha: number }> = ({ s, alpha }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={W} height={H} {...(dpr() ? { dpr: dpr() } : {})} shadows gl={{ antialias: false, stencil: false, toneMappingExposure: 1.12 }}
      camera={{ fov: 40, near: 0.1, far: 60 }}>
      <Inner s={s} />
    </ThreeCanvas>
  </AbsoluteFill>
);

const Overlay: React.FC<{ s: number; t: number }> = ({ s, t }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!;
    g.clearRect(0, 0, W, H);
    if (s === 3) rings(g, 540, 560, t - HIT);
    if (s === 3 && t > HIT && t < HIT + 0.3) { g.fillStyle = `rgba(255,250,235,${0.65 * (1 - (t - HIT) / 0.3)})`; g.fillRect(0, 0, W, H); }
    popWord(g, t);
  }, [s, t]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

export const MotionDemo3D: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  let s = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i]) s = i;
  const dissolve = (s === 1 || s === 3) && t < SHOTS[s] + XF;
  return (
    <AbsoluteFill style={{ background: "#1a1420" }}>
      {dissolve ? <View key="base" s={s - 1} alpha={1} /> : null}
      <View key={dissolve ? "over" : "base"} s={s} alpha={dissolve ? (t - SHOTS[s]) / XF : 1} />
      <Overlay s={s} t={t} />
      <Audio src={staticFile("motion/voice.wav")} />
    </AbsoluteFill>
  );
};
