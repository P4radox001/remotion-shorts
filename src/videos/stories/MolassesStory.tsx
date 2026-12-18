// MolassesStory "The Sticky Wave" (facts + sources in public/molasses/SCRIPT.md), ~64 s, English VO + captions.
// Built to the gauge of the reference Shorts (see D:\Ricks Clips\gauge-japanstory): voice from frame 1 at ~220 wpm with
// no acting gaps, ~17 shots, every shot moving (start and end in motion), full-rate animation, darker grade with one
// dark shot, push-in as the default move.
// One world: a North End street (cobbles, brick rows, an elevated railway on steel girders), the molasses tank beside
// it, the harbor behind. The wave is a polar heightfield around the tank whose front R(tau) slows down and settles.
// Two small sets far off to the side: the treasurer's office (also the engineer's desk) and a kitchen (honey jars).
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, bodySide, handPoint, Expr, FrontOpts, Outfit, Pen } from "../bridge/toon";
import { idle, beatsFrom, blinkAt, ease, spring, gesture, jolt } from "../bridge/life";
import { SU } from "../bridge/cast";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, SharpenEffect } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { applyMood, MoodName } from "../bridge/moods3d";
import { lam, prop, box, canvasTex, plaster, woodPlanks, closeRoom, rnd } from "../bridge/look3d";
import { sign } from "../bridge/inserts3d";
import { ShotState, frame, V3 } from "../bridge/shots3d";
import { Card3D } from "../bridge/card3d";
import { person, ricksLook } from "../bridge/people";
import { capWords, chunkWords, Word } from "../bridge/captions";
import WORDS_RAW from "../../../public/molasses/words.json";

const FPS = 30, W = 1080, H = 1920;
const WR = WORDS_RAW as [number, string, number][];
const w = (i: number) => WR[i][0];
const END = WR[WR.length - 1][0] + WR[WR.length - 1][2];
export const MOLASSES_FRAMES = Math.round((END + 0.3) * FPS);
const WORDS: Word[] = WR.map(([s, x]) => [s, x]);
const CHUNKS = chunkWords(WORDS, 3, 16);
const BEATS = beatsFrom(WORDS.map(([s, x]) => [s - 2 / 30, x] as [number, string]));
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/** camera progress that never stops: half linear, half eased (moving at both ends of the shot) */
const glide = (u: number) => 0.45 * clamp01(u) + 0.55 * ease(u);

// ---- shots (cuts on word starts, a couple of frames early) ----
const SH: [number, string][] = [
  [0, "hook"], [w(15), "boston"], [w(34), "money"], [w(49), "test"], [w(73), "leak"], [w(78), "paint"],
  [w(94), "burst"], [w(102), "wave"], [w(119), "damage"], [w(139), "lucky"], [w(145), "unlucky"], [w(150), "fridge"],
  [w(167), "stuck"], [w(191), "rescue"], [w(198), "harbor"], [w(204), "rule"], [w(219), "sweet"],
];
const shotAt = (t: number) => { let i = 0; for (let k = 0; k < SH.length; k++) if (t >= SH[k][0] - 2 / FPS) i = k; return i; };
const SWAPS = SH.map(([s]) => Math.round(s * FPS));
const T_BURST = w(101);

// ---- world layout (metres): street along x at z 0, tank behind it, harbor further back ----
const TX = 0, TZ = -21, TR = 13, TH = 15;      // the tank: 90 ft across, 50 ft tall
const OFFICE_X = 320, KITCHEN_X = -320;        // interior sets, far off to the side

// ---- the wave: polar heightfield around the tank ----
const FR = (tau: number) => TR + 50 * (1 - Math.exp(-Math.max(0, tau) / 3.3));        // front radius, starts ~15 m/s
const CREST = (tau: number) => 7.2 * Math.exp(-Math.max(0, tau) / 2.4);                // crest height above the settled sheet
const depthAt = (r: number, th: number, tau: number) => {
  if (tau <= 0) return 0;
  const R = FR(tau) * (1 + 0.035 * Math.sin(5 * th + 0.7) + 0.02 * Math.sin(11 * th + tau));
  if (r > R + 0.4 || TZ + r * Math.cos(th) < -42.5) return 0;   // stops at the harbor wall: the water just turns brown
  const edge = clamp01((R + 0.4 - r) / 2.6), base = 0.6 + 0.9 * (1 - Math.min(1, r / 70)) + 1.6 * Math.exp(-tau / 2);
  const L = Math.min(9, 3 + 2 * tau), c = CREST(tau) * Math.exp(-(((R - 1.2 - r) / L) ** 2));
  return edge * (base + c);
};

// ---- painted textures ----
const brickFacade = (cols: number, rows: number, wall: string, trim: string, seed: number) => canvasTex(512, 1024, (g) => {
  g.fillStyle = wall; g.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 12) for (let x = (y / 12) % 2 ? -14 : 0; x < 512; x += 28) {   // bricks
    const k = rnd(x * 3.1 + y * 7.7 + seed) * 0.16 - 0.08;
    g.fillStyle = k > 0 ? `rgba(255,220,190,${k})` : `rgba(40,10,10,${-k})`; g.fillRect(x + 1, y + 1, 26, 10);
  }
  g.fillStyle = "rgba(60,30,25,0.35)"; for (let y = 0; y < 1024; y += 12) g.fillRect(0, y, 512, 1.5);
  const cw = 512 / cols, rh = 1024 / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c * cw + cw * 0.25, y = r * rh + rh * 0.22, ww = cw * 0.5, hh = rh * 0.58;
    g.fillStyle = trim; g.fillRect(x - 6, y - 10, ww + 12, 10); g.fillRect(x - 4, y + hh, ww + 8, 8);   // lintel, sill
    const lit = rnd(seed + r * 13 + c) < 0.2;
    const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, lit ? "#f6d58a" : "#2c3a4c"); gr.addColorStop(1, lit ? "#d9a050" : "#5a7088");
    g.fillStyle = gr; g.fillRect(x, y, ww, hh);
    g.fillStyle = trim; g.fillRect(x + ww / 2 - 2, y, 4, hh); g.fillRect(x, y + hh / 2 - 2, ww, 4);   // muntins
  }
});
const cobbles = () => canvasTex(512, 512, (g) => {
  g.fillStyle = "#5e5651"; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 22) for (let x = (y / 22) % 2 ? -16 : 0; x < 512; x += 32) {
    const k = rnd(x + y * 9.1);
    g.fillStyle = `rgb(${120 + 40 * k},${110 + 34 * k},${100 + 30 * k})`;
    g.beginPath(); g.roundRect(x + 2, y + 2, 28, 18, 6); g.fill();
  }
}, [24, 6]);
const steelTex = (streaks: number) => canvasTex(1024, 512, (g) => {
  g.fillStyle = "#7d8a86"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)"; g.fillRect(i * 64, 0, 64, 512); }
  g.fillStyle = "rgba(30,30,35,0.75)";
  for (let r = 0; r < 6; r++) { const y = 8 + r * 99; g.fillRect(0, y - 1, 1024, 2); for (let x = 4; x < 1024; x += 12) { g.beginPath(); g.arc(x, y + 5, 2.2, 0, 7); g.fill(); } }
  for (let c = 0; c < 16; c++) for (let y = 4; y < 512; y += 12) { g.beginPath(); g.arc(c * 64 + 4, y, 2, 0, 7); g.fill(); }
  for (let i = 0; i < streaks; i++) {   // leaks: brown runs down from the seams
    const x = rnd(i * 5.3) * 1024, y0 = 8 + 99 * Math.floor(rnd(i * 2.7) * 5), len = 60 + 220 * rnd(i * 9.1);
    const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, "rgba(70,32,12,0.95)"); gr.addColorStop(1, "rgba(70,32,12,0)");
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 4, y0); g.lineTo(x + 4, y0); g.lineTo(x + 2, y0 + len); g.lineTo(x - 2, y0 + len); g.fill();
  }
});
const brownPaint = () => canvasTex(1024, 512, (g) => {
  g.fillStyle = "#6b3d22"; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,210,170" : "20,8,4"},0.05)`; g.fillRect(rnd(i + 3) * 1024, 0, 10 + 30 * rnd(i + 4), 512); }
  g.fillStyle = "rgba(20,10,5,0.7)";
  for (let r = 0; r < 6; r++) { const y = 8 + r * 99; g.fillRect(0, y - 1, 1024, 2); for (let x = 4; x < 1024; x += 12) { g.beginPath(); g.arc(x, y + 5, 2.2, 0, 7); g.fill(); } }
});
const skyTex = (top: string, mid: string, hor: string, clouds: number) => canvasTex(256, 512, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, top); gr.addColorStop(0.42, mid); gr.addColorStop(0.5, hor); gr.addColorStop(1, hor);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
  g.fillStyle = `rgba(255,255,255,${clouds})`;
  for (let i = 0; i < 9; i++) { const x = rnd(i) * 256, y = 120 + 90 * rnd(i + 7); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x + k * 12, y - (k % 2) * 6, 16 + 6 * k, 9, 0, 0, 7); g.fill(); } }
});

type Light = "day" | "winter" | "dusk" | "inside" | "summer" | "office";
const SKIES: Record<Light, [string, string, string, number]> = {
  day: ["#3e74c4", "#8fb4e0", "#cfdcea", 0.75], winter: ["#5c6f8c", "#9aa8ba", "#c7ccd4", 0.35], dusk: ["#141a33", "#2c3358", "#5a4a5e", 0.05],
  summer: ["#2f6fd0", "#86b6ec", "#e6eef4", 0.8], inside: ["#000", "#000", "#000", 0], office: ["#000", "#000", "#000", 0],
};

// ---- cast (Rick's construction: white bean heads, stick limbs, 1910s clothes) ----
const R = (seed: number, over: Partial<Outfit>) => ricksLook(person(seed, { glasses: undefined, beard: undefined, dress: undefined, ...over }), over);
const MONEY = R(21, { top: "suit", jacket: "#4a3a2e", pants: "#4a3a2e", tie: "#8c3b4a", hairStyle: "slick", hair: "#2e2230", moustache: "#2e2230", glasses: "round", build: "stout" });
const ENGINEER = R(12, { top: "suit", jacket: "#2e3a52", pants: "#2e3a52", tie: "#3f6fb5", hairStyle: "side", hair: "#5a3b2a", glasses: "square" });
const PAINTER = R(77, { top: "apron", jacket: "#5a6a8a", topCol: "#e8dcc4", pants: "#3a4a3a", hat: "cap", cap: "#4a4038" });
const KID1 = R(83, { top: "sweater", jacket: "#a8433a", pants: "#3b3f52", hat: "cap", cap: "#3a4a3a", build: "kid", body: { torso: 0.82, legs: 1.0, tw: 0.74, egg: 0.14 } });
const KID2 = R(88, { top: "shirt", jacket: "#d9a441", pants: "#4a3a30", hairStyle: "pigtails", hair: "#5a3b2a", build: "kid", body: { torso: 0.82, legs: 1.0, tw: 0.74, egg: 0.14 } });
const MAN1 = R(9, { top: "shirt", jacket: "#5d7a3a", pants: "#3b3f52", hat: "cap", cap: "#5a4636" });
const MAN2 = R(5, { top: "suit", jacket: "#45454e", pants: "#45454e", hat: "tophat" });
const WOMAN = R(33, { top: "shirt", jacket: "#7b5ac9", pants: "#2e3a52", hairStyle: "bun", hair: "#3a2a22", dress: "#8c3b4a" });
const SAILOR = R(41, { top: "tee", jacket: "#2e3a52", pants: "#2e3a52", hat: "cap", cap: "#f4f1ea" });

type Act = { expr: Expr; opts?: Partial<FrontOpts>; hit?: number };
const pose = (seed: number, t: number, f: number, a: Act): FrontOpts => {
  const id = idle(t, seed, BEATS);
  return { mode: "stand", expr: a.expr, seed, look: id.look, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, headFacing: (a.opts?.facing ?? 0) + id.head,
    blink: a.expr === "shock" || a.expr === "scared" ? 0 : blinkAt(f, seed, SWAPS), ...a.opts };
};
/** a small held object drawn at a hand point (cup, roller, coin) */
const heldAt = (p: Pen, o: Outfit, seed: number, hx: number, hy: number, kind: "cup" | "roller" | "pen" | "coins" | "plan") => {
  const [x, y] = handPoint(o, { x: hx, y: hy }, seed), g = p.g;
  g.save(); g.translate(x, y); g.strokeStyle = "#271c22"; g.lineWidth = 4.5; g.lineJoin = "round";
  if (kind === "cup") { g.fillStyle = "#e8e2d4"; g.beginPath(); g.moveTo(-16, -30); g.lineTo(16, -30); g.lineTo(12, 6); g.lineTo(-12, 6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#4a2410"; g.fillRect(-14, -27, 28, 9); }
  if (kind === "roller") { g.fillStyle = "#6b3d22"; g.fillRect(-6, -110, 12, 104); g.strokeRect(-6, -110, 12, 104); g.fillStyle = "#7a4a2a"; g.fillRect(-34, -136, 68, 26); g.strokeRect(-34, -136, 68, 26); }
  if (kind === "pen") { g.rotate(-0.6); g.fillStyle = "#1e1a22"; g.fillRect(-4, -56, 8, 56); g.strokeRect(-4, -56, 8, 56); }
  if (kind === "coins") { g.fillStyle = "#e8c45a"; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(0, -8 - i * 9, 18, 7, 0, 0, 7); g.fill(); g.stroke(); } }
  if (kind === "plan") { g.rotate(Math.PI + 0.1); g.fillStyle = "#3f6fb5"; g.fillRect(-44, -30, 88, 60); g.strokeRect(-44, -30, 88, 60); g.strokeStyle = "#e8eef8"; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.moveTo(-30, 18); g.lineTo(30, 18); g.stroke(); }
  g.restore();
};

class World {
  root = new THREE.Group(); hemi = new THREE.HemisphereLight("#b8c8ea", "#5a4a44", 1.4); sun = new THREE.DirectionalLight("#fff1dc", 2.6);
  lamp = new THREE.PointLight("#ffb868", 0, 14, 2); roomLamp = new THREE.SpotLight("#ffe2b8", 0, 14, 0.9, 0.5, 2);
  sky: THREE.Mesh; skyMats: Record<Light, THREE.MeshBasicMaterial>; water: THREE.Mesh;
  wave: THREE.Mesh; wavePos: THREE.BufferAttribute; waveR: Float32Array; waveT: Float32Array;
  panels: { piv: THREE.Group; tan: THREE.Vector3; out: THREE.Vector3; k: number }[] = []; cap: THREE.Mesh; paint: THREE.Mesh; tankFloor: THREE.Group;
  girders: { m: THREE.Mesh; x: number }[] = []; posts: { m: THREE.Mesh; x: number }[] = []; train: THREE.Group; shove: THREE.Group;
  drips: THREE.Mesh[] = []; rivets: THREE.Mesh[] = []; bucket: THREE.Group; stream: THREE.Mesh; ladder: THREE.Group;
  jarWarm: THREE.Group; jarCold: THREE.Group; ribbon: THREE.Mesh; spoonCold: THREE.Mesh; permit: THREE.Mesh; permitCv = document.createElement("canvas"); permitTex: THREE.CanvasTexture;
  stampK = -1; sigK = -1; boats: THREE.Group[] = [];
  cards: Record<string, Card3D> = {};
  constructor() {
    const G = this.root;
    // lights
    this.sun.position.set(-40, 60, 50); this.sun.target.position.set(0, 0, -10); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); const sc = this.sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 220; this.sun.shadow.bias = -0.0006;
    G.add(this.hemi, this.sun, this.sun.target, this.lamp);
    this.roomLamp.castShadow = true; this.roomLamp.shadow.mapSize.set(1024, 1024); this.roomLamp.shadow.bias = -0.0004; G.add(this.roomLamp, this.roomLamp.target);
    // sky dome (unlit, no ink)
    this.skyMats = Object.fromEntries((Object.keys(SKIES) as Light[]).map((k) => [k, new THREE.MeshBasicMaterial({ map: skyTex(...SKIES[k]), side: THREE.BackSide, fog: false })])) as Record<Light, THREE.MeshBasicMaterial>;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), this.skyMats.day); this.sky.layers.set(NOINK); G.add(this.sky);

    // ground: cobbled street, pavements, yard around the tank, harbor water
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 60), lam({ map: cobbles() })); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 8); ground.receiveShadow = true; G.add(ground);
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(240, 40), lam({ map: canvasTex(256, 256, (g) => { g.fillStyle = "#6f6a5e"; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? "255,250,235" : "30,25,20"},0.08)`; g.fillRect(rnd(i + 1) * 256, rnd(i + 2) * 256, 3, 3); } }, [30, 5]) }));
    yard.rotation.x = -Math.PI / 2; yard.position.set(0, -0.01, -42 + 20); yard.receiveShadow = true; G.add(yard);
    const pave = prop("#a9a093", 0.1);
    box(G, pave, -120, 120, 0, 0.18, 7.5, 10.5); box(G, pave, -120, 120, 0, 0.18, -10.5, -7.5);
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(700, 400), lam({ color: "#ffffff", map: canvasTex(256, 256, (g) => { g.fillStyle = "#b8b8b8"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "rgba(255,255,255,0.55)"; g.lineWidth = 3; for (let i = 0; i < 40; i++) { const x = rnd(i) * 256, y = rnd(i + 9) * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 22, y); g.stroke(); } }, [60, 34]) }, { gloss: 0.8 })); this.water.rotation.x = -Math.PI / 2; this.water.position.set(0, -0.6, -42 - 200); G.add(this.water);
    box(G, prop("#8a7a66", 0.1), -120, 120, -1.5, 0, -44, -42);   // harbor wall
    // brick rows across the street (fronts face the tank) and beside the yard
    const rows: [number, number, number, number, number, string][] = [];
    for (let x = -96, i = 0; x < 96; i++) { const wd = [12, 10, 14][i % 3], h = [13, 16, 11, 18][i % 4]; rows.push([x + wd / 2, 10.5, wd, h, i, ["#9a4a36", "#7e3e30", "#a8614a", "#8a5240"][i % 4]]); x += wd + 0.4; }
    for (const [x, z0, wd, h, i, col] of rows) this.building(G, x, z0, wd, h, 10, col, i, 1);
    for (const [x, wd, h, i] of [[-48, 14, 12, 3], [-33, 12, 9, 6], [36, 14, 10, 1], [52, 12, 14, 7]] as const) this.building(G, x, -10.5, wd, h, 9, "#8a5240", i, -1);
    // the building the wave shoves off its foundation (a small brick house right in the wave's path)
    this.shove = new THREE.Group(); this.shove.position.set(-20, 0, -14); G.add(this.shove);
    this.building(this.shove, 0, 0, 9, 7.5, 7, "#a8614a", 11, 1, true);

    // elevated railway along the street: posts every 8 m, two girders, ties; segments so the middle can bend
    const steel = prop("#3c4a48", 0.35);
    for (let x = -96; x <= 96; x += 8) for (const z of [-4.4, -1.6]) { const m = box(G, steel, x - 0.25, x + 0.25, 0, 5.6, z - 0.25, z + 0.25); this.posts.push({ m, x }); }
    for (let x = -96; x < 96; x += 4) for (const z of [-4.4, -1.6]) { const m = box(G, steel, x, x + 4, 5.6, 6.5, z - 0.3, z + 0.3); this.girders.push({ m, x: x + 2 }); }
    for (let x = -96; x < 96; x += 1.2) { const m = box(G, prop("#4a3426", 0.1), x, x + 0.5, 6.5, 6.7, -5, -1); this.girders.push({ m, x: x + 0.25 }); }
    this.train = new THREE.Group(); G.add(this.train);
    for (let k = 0; k < 2; k++) {
      const car = new THREE.Group(); car.position.x = k * 14.5;
      box(car, prop("#2f6a43", 0.4), -7, 7, 7.0, 10.0, -4.6, -1.4); box(car, prop("#4a3a2e", 0.3), -7.2, 7.2, 10.0, 10.3, -4.8, -1.2);
      const win = lam({ color: "#f1d79a", emissive: new THREE.Color("#5a4010") });
      for (let i = 0; i < 6; i++) box(car, win, -6 + i * 2.1, -5 + i * 2.1, 8.2, 9.4, -1.45, -1.3);
      this.train.add(car);
    }

    // the tank: 12 riveted wall panels (each tips out from its foot when it bursts), a lid, a brown paint skin
    const wallM = lam({ map: steelTex(26), side: THREE.DoubleSide });
    const N = 12;
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2, mid = th + Math.PI / N;
      const geo = new THREE.CylinderGeometry(TR, TR, TH, 8, 1, true, th, (Math.PI * 2) / N); geo.translate(0, TH / 2, 0);
      const out = new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid)), tan = new THREE.Vector3(Math.cos(mid), 0, -Math.sin(mid));
      const piv = new THREE.Group(); piv.position.set(TX + out.x * TR, 0, TZ + out.z * TR);
      const m = new THREE.Mesh(geo, wallM); m.position.set(-out.x * TR, 0, -out.z * TR); m.castShadow = m.receiveShadow = true; piv.add(m); G.add(piv);
      this.panels.push({ piv, tan, out, k: 0.75 + 0.5 * rnd(i * 3.3) });
    }
    this.cap = new THREE.Mesh(new THREE.ConeGeometry(TR + 0.3, 1.6, 48), prop("#6f7a76", 0.3)); this.cap.position.set(TX, TH + 0.8, TZ); this.cap.castShadow = true; G.add(this.cap);
    this.paint = new THREE.Mesh(new THREE.CylinderGeometry(TR + 0.06, TR + 0.06, TH, 64, 1, true), lam({ map: brownPaint() })); this.paint.position.set(TX, 0, TZ); this.paint.castShadow = true; G.add(this.paint);
    this.paint.geometry.translate(0, TH / 2, 0);
    // tank floor (seen from inside during the "test") + a thin sheet of water + a bucket
    this.tankFloor = new THREE.Group(); this.tankFloor.position.set(TX, 0, TZ); G.add(this.tankFloor);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(TR - 0.05, 64), lam({ map: steelTex(0) })); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.02; this.tankFloor.add(fl);
    const wet = new THREE.Mesh(new THREE.CircleGeometry(TR - 0.1, 64), lam({ color: "#6fa6c8", transparent: true, opacity: 0.55 }, { gloss: 0.8 })); wet.rotation.x = -Math.PI / 2; wet.position.y = 0.09; this.tankFloor.add(wet);
    this.bucket = new THREE.Group();
    const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 20, 1, true), prop("#9aa2ab", 0.7)); bk.material.side = THREE.DoubleSide; bk.castShadow = true; this.bucket.add(bk);
    this.stream = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1, 10), lam({ color: "#8ec4e4", transparent: true, opacity: 0.8 })); this.stream.layers.set(NOINK); G.add(this.stream);
    G.add(this.bucket);
    // leak drips and popping rivets
    for (let i = 0; i < 8; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), lam({ color: "#4a2410" }, { gloss: 0.9 })); d.scale.y = 1.6; d.layers.set(NOINK); G.add(d); this.drips.push(d); }
    for (let i = 0; i < 14; i++) { const r = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), prop("#3a3a40", 0.8)); G.add(r); this.rivets.push(r); }
    // the painter's ladder
    this.ladder = new THREE.Group(); G.add(this.ladder);
    const wood = prop("#9a6a3e", 0.1);
    for (const s of [-0.3, 0.3]) box(this.ladder, wood, s - 0.04, s + 0.04, 0, 6, -0.04, 0.04);
    for (let y = 0.3; y < 6; y += 0.35) box(this.ladder, wood, -0.3, 0.3, y - 0.025, y + 0.025, -0.03, 0.03);
    // harbor boats
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Group(); box(b, prop(["#8c3b4a", "#2f5f6a", "#d9a441"][i], 0.3), -4, 4, -0.6, 0.8, -1.4, 1.4); box(b, prop("#efe3c8", 0.2), -1.5, 1.5, 0.8, 2.2, -1, 1);
      b.position.set(-40 + i * 38, 0, -70 - i * 14); b.rotation.y = 0.4 * i; G.add(b); this.boats.push(b);
    }

    // the wave heightfield (polar grid around the tank)
    const NR = 110, NT = 120, pos = new Float32Array((NR + 1) * (NT + 1) * 3), idx: number[] = [];
    this.waveR = new Float32Array((NR + 1) * (NT + 1)); this.waveT = new Float32Array((NR + 1) * (NT + 1));
    for (let a = 0; a <= NR; a++) for (let b = 0; b <= NT; b++) {
      const r = 75 * (a / NR) ** 1.1, th = (b / NT) * Math.PI * 2, k = a * (NT + 1) + b;
      this.waveR[k] = r; this.waveT[k] = th; pos[k * 3] = TX + r * Math.sin(th); pos[k * 3 + 2] = TZ + r * Math.cos(th);
      if (a < NR && b < NT) { const q = k + NT + 1; idx.push(k, q, k + 1, k + 1, q, q + 1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
    this.wavePos = geo.getAttribute("position") as THREE.BufferAttribute;
    this.wave = new THREE.Mesh(geo, lam({ color: "#4f2610", side: THREE.DoubleSide }, { gloss: 1.0, round: 0.4 })); this.wave.receiveShadow = true; this.wave.frustumCulled = false; G.add(this.wave);

    // ---- office (treasurer, later the engineer) ----
    const O = new THREE.Group(); O.position.x = OFFICE_X; G.add(O);
    const of = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), lam({ map: woodPlanks("#7a5236", 10, [3, 3]) })); of.rotation.x = -Math.PI / 2; of.position.z = 1; of.receiveShadow = true; O.add(of);
    const ow = lam({ map: plaster("#6f8a7a") }), trim = prop("#d8c8a8", 0.2);
    box(O, ow, -6, 6, 0, 4, -3.2, -3); box(O, ow, -6.2, -6, 0, 4, -3.2, 4); box(O, ow, 6, 6.2, 0, 4, -3.2, 4);
    box(O, prop("#4a2e1e", 0.3), -6, 6, 0, 1.1, -3.05, -2.98);   // wainscot
    closeRoom(O, trim, -3);
    const desk = prop("#5a3a24", 0.35);
    box(O, desk, -1.2, 1.2, 0.72, 0.8, -1.9, -0.9); box(O, desk, -1.15, -0.7, 0, 0.72, -1.85, -0.95); box(O, desk, 0.7, 1.15, 0, 0.72, -1.85, -0.95);
    const gold = prop("#e8c45a", 0.9);
    for (let i = 0; i < 7; i++) { const h = 0.05 + 0.03 * (i % 4); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 16), gold); c.position.set(-0.8 + i * 0.12, 0.8 + h / 2, -1.05 - 0.05 * (i % 2)); c.castShadow = true; O.add(c); }
    const plate = sign("TREASURER", "", 0.55, "#2f5f6a"); plate.position.set(0.55, 0.92, -0.88); plate.rotation.x = -0.3; O.add(plate);
    const safe = prop("#2e3a3a", 0.6); box(O, safe, -3.4, -2.4, 0, 1.3, -2.95, -2.1); box(O, gold, -3.0, -2.8, 0.55, 0.75, -2.1, -2.05);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.1), lam({ map: canvasTex(320, 220, (g) => { g.fillStyle = "#e9dfc6"; g.fillRect(0, 0, 320, 220); g.strokeStyle = "#5a3a24"; g.lineWidth = 12; g.strokeRect(0, 0, 320, 220); g.fillStyle = "#2f6a43"; g.font = "900 120px serif"; g.textAlign = "center"; g.fillText("$", 160, 160); }) }));
    pic.position.set(1.8, 2.3, -2.95); O.add(pic);
    // permit sheet for the engineer (redrawn: signature + stamp)
    this.permitCv.width = 512; this.permitCv.height = 700; this.permitTex = new THREE.CanvasTexture(this.permitCv); this.permitTex.colorSpace = THREE.SRGBColorSpace;
    this.permit = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.575), lam({ map: this.permitTex })); this.permit.rotation.x = -Math.PI / 2; this.permit.position.set(0.05, 0.805, -1.35); O.add(this.permit);
    this.drawPermit(0, 0);

    // ---- kitchen (honey jars) ----
    const K = new THREE.Group(); K.position.x = KITCHEN_X; G.add(K);
    const kf = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: canvasTex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? "#d8cdb8" : "#3a4a5a"; g.fillRect(x * 32, y * 32, 32, 32); } }, [4, 4]) }));
    kf.rotation.x = -Math.PI / 2; kf.receiveShadow = true; K.add(kf);
    box(K, lam({ map: plaster("#5a7a9a") }), -5, 5, 0, 4, -3.2, -3); closeRoom(K, prop("#f3ead8", 0.2), -3);
    box(K, prop("#a8433a", 0.3), -1.2, 1.2, 0.8, 0.86, -2.2, -1.2); for (const x of [-1.1, 1.1]) box(K, prop("#7a4a2a", 0.2), x - 0.05, x + 0.05, 0, 0.8, -2.1, -1.3);
    // fridge (icebox) on the right
    box(K, prop("#e6e9ee", 0.6), 1.6, 2.6, 0, 1.9, -2.9, -2.1); box(K, prop("#9aa2ab", 0.8), 1.7, 1.78, 0.9, 1.3, -2.1, -2.05);
    const jar = (honey: string, frost: boolean) => {
      const j = new THREE.Group();
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 24), lam({ color: frost ? "#d8eaf8" : "#fff4dc", transparent: true, opacity: frost ? 0.45 : 0.15 }, { gloss: 0.9 })); glass.position.y = 0.13; j.add(glass);
      const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 24), lam({ color: honey }, { gloss: 0.8 })); fill.position.y = 0.1; j.add(fill);
      return j;
    };
    this.jarWarm = jar("#d9820f", false); this.jarWarm.position.set(-0.45, 0.86, -1.7); K.add(this.jarWarm);
    this.jarCold = jar("#7a3e0c", true); this.jarCold.position.set(0.45, 0.86, -1.7); K.add(this.jarCold);
    this.ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 1, 10), lam({ color: "#e8a030" }, { gloss: 0.8 })); K.add(this.ribbon);
    this.spoonCold = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 8), prop("#c8ccd2", 0.9)); this.spoonCold.position.set(0.45, 0.86 + 0.3, -1.7); K.add(this.spoonCold);
    const warmSpoon = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), prop("#c8ccd2", 0.9)); warmSpoon.position.set(-0.45, 0.86 + 0.52, -1.7); warmSpoon.rotation.z = 0.5; warmSpoon.name = "warmSpoon"; K.add(warmSpoon);
    const lw = sign("WARM", "", 0.34, "#c0392b"), lc = sign("COLD", "", 0.34, "#2f5fa8");
    lw.position.set(-0.45, 1.45, -2.95); lc.position.set(0.45, 1.45, -2.95); K.add(lw, lc);

    // character cards
    Card3D.res = 2.2;
    for (const k of ["money", "engineer", "painter", "kid1", "kid2", "man1", "man2", "woman", "sailor", "run1", "run2", "s1", "s2", "s3"]) { const c = new Card3D(); c.lit(0.75); G.add(c.group); this.cards[k] = c; }
    Card3D.res = 1.2;
  }
  building(P: THREE.Object3D, x: number, z0: number, wd: number, h: number, d: number, col: string, i: number, face: 1 | -1, plain = false) {
    const z = z0 + face * d / 2, tex = brickFacade(Math.max(2, Math.round(wd / 3)), Math.max(2, Math.round(h / 3.2)), col, "#e6d6b4", i * 17 + 3);
    const m = new THREE.Mesh(new THREE.BoxGeometry(wd, h, d), [lam({ map: tex }), lam({ map: tex }), lam({ color: "#4a4040" }), lam({ color: "#4a4040" }), lam({ map: tex }), lam({ map: tex })]);
    m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; P.add(m);
    const tr = prop("#d8c8a8", 0.2), zf = z0 + (face > 0 ? 0 : 0);
    box(P, tr, x - wd / 2 - 0.2, x + wd / 2 + 0.2, h - 0.2, h + 0.5, Math.min(zf, zf + face * d) - 0.25, Math.max(zf, zf + face * d) + 0.25);   // cornice
    if (!plain) box(P, prop("#3a2a22", 0.3), x - 0.7, x + 0.7, 0, 2.4, zf - 0.08, zf + 0.08);   // door
    box(P, prop("#8a7a66", 0.1), x - wd / 2, x + wd / 2, 0, 0.6, zf - 0.1, zf + 0.1);   // plinth
  }
  drawPermit(sig: number, stamp: number) {
    const ks = Math.round(sig * 40), kp = stamp > 0 ? 1 : 0;
    if (ks === this.sigK && kp === this.stampK) return; this.sigK = ks; this.stampK = kp;
    const g = this.permitCv.getContext("2d")!;
    g.fillStyle = "#f4efe2"; g.fillRect(0, 0, 512, 700); g.fillStyle = "#271c22"; g.textAlign = "center";
    g.font = "900 54px serif"; g.fillText("TANK PERMIT", 256, 80); g.fillRect(40, 100, 432, 5);
    g.fillStyle = "rgba(39,28,34,0.3)"; for (let i = 0; i < 9; i++) g.fillRect(50, 140 + i * 34, i % 3 === 2 ? 240 : 410, 12);
    g.fillStyle = "#271c22"; g.font = "700 30px serif"; g.textAlign = "left"; g.fillText("ENGINEER:", 50, 520); g.fillRect(50, 600, 410, 3);
    if (sig > 0) {   // a looping scribble that grows left to right
      g.strokeStyle = "#1e2a6a"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath();
      const n = Math.round(80 * sig);
      for (let i = 0; i <= n; i++) { const u = i / 80, x = 70 + 360 * u + 22 * Math.sin(u * 40), y = 580 - 30 * Math.sin(u * 20) * (1 - u * 0.5); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    if (kp) { g.save(); g.translate(330, 300); g.rotate(-0.25); g.strokeStyle = "#c0392b"; g.lineWidth = 10; g.strokeRect(-150, -55, 300, 110); g.fillStyle = "#c0392b"; g.font = "900 64px sans-serif"; g.textAlign = "center"; g.fillText("APPROVED", 0, 22); g.restore(); }
    this.permitTex.needsUpdate = true;
  }
  /** set the wave to wave-clock tau (seconds after the burst) */
  setWave(tau: number) {
    this.wave.visible = tau > 0;
    const p = this.wavePos.array as Float32Array;
    for (let k = 0; k < this.waveR.length; k++) p[k * 3 + 1] = depthAt(this.waveR[k], this.waveT[k], tau) - 0.05;
    this.wavePos.needsUpdate = true; this.wave.geometry.computeVertexNormals();
    // tank panels tip out, the lid drops, rivets fly
    const b = clamp01(tau / 1.4);
    for (const P of this.panels) { P.piv.quaternion.setFromAxisAngle(P.tan, tau > 0 ? Math.min(1.1, 1.3 * P.k * ease(b)) : 0); P.piv.position.set(TX + P.out.x * (TR + 3 * P.k * ease(b)), 0, TZ + P.out.z * (TR + 3 * P.k * ease(b))); }
    this.cap.position.y = tau > 0 ? Math.max(2.2, TH + 0.8 - 9 * ease(clamp01(tau / 1.2))) : TH + 0.8; this.cap.rotation.z = tau > 0 ? 0.25 * ease(b) : 0;
    this.paint.visible = tau <= 0 && this.paint.visible;
    this.rivets.forEach((r, i) => {
      const u = tau - 0.02 * i; r.visible = u > 0 && u < 1.5;
      if (!r.visible) return;
      const a = (i / 14) * Math.PI * 2 + 0.3, v = 14 + 8 * rnd(i);
      r.position.set(TX + Math.sin(a) * (TR + v * u), 4 + 3 * rnd(i + 3) + 12 * u - 9.8 * u * u, TZ + Math.cos(a) * (TR + v * u));
    });
  }
  /** bend the elevated railway near the tank by k (0..1) */
  bend(k: number) {
    for (const g of this.girders) { const s = Math.max(0, 1 - Math.abs(g.x) / 14); g.m.position.y = (g.m.userData.y0 ??= g.m.position.y) - 2.2 * k * Math.sin((s * Math.PI) / 2) ** 2; g.m.rotation.z = -0.12 * k * Math.sign(g.x) * s; }
    for (const p of this.posts) { const s = Math.max(0, 1 - Math.abs(p.x) / 10); p.m.rotation.x = 0.35 * k * s; p.m.rotation.z = 0.1 * k * s * Math.sign(p.x); }
  }
  setLight(l: Light) {
    this.sky.material = this.skyMats[l]; this.sky.visible = l !== "inside" && l !== "office";
    const out = l === "day" || l === "winter" || l === "summer" || l === "dusk";
    this.sun.intensity = l === "day" ? 2.6 : l === "summer" ? 3.0 : l === "winter" ? 1.5 : l === "dusk" ? 0.25 : 0;
    this.sun.color.set(l === "winter" ? "#e8eef8" : l === "dusk" ? "#8a90c0" : "#fff1dc");
    this.hemi.intensity = out ? (l === "dusk" ? 0.4 : 1.4) : 0.8;
    this.lamp.intensity = 0; this.roomLamp.intensity = 0;
  }
}

type Out = { st: ShotState; mood: MoodName; light: Light };
const LIGHT_OF: Record<string, Light> = { hook: "day", boston: "day", money: "office", test: "inside", leak: "day", paint: "day", burst: "winter", wave: "winter",
  damage: "winter", lucky: "winter", unlucky: "winter", fridge: "inside", stuck: "dusk", rescue: "dusk", harbor: "day", rule: "office", sweet: "summer" };
const animate = (W3: World, t: number, f: number, cam: THREE.Vector3): Out => {
  const i = shotAt(t), s = SH[i][1], t0 = SH[i][0], lt = t - t0, dur = (SH[i + 1]?.[0] ?? END + 0.3) - t0, u = lt / dur, g = glide(u);
  const C = W3.cards;
  W3.setLight(LIGHT_OF[s]);
  if (LIGHT_OF[s] === "office") { W3.roomLamp.intensity = 140; W3.roomLamp.position.set(OFFICE_X - 1.8, 3.5, 0.8); W3.roomLamp.target.position.set(OFFICE_X, 0.9, -1.5); }
  for (const c of Object.values(C)) { c.group.visible = false; c.mesh.rotation.z = 0; }
  W3.paint.visible = t >= w(85) && t < T_BURST; W3.paint.scale.y = 1; W3.paint.position.y = 0;
  W3.tankFloor.visible = s === "test"; W3.bucket.visible = false; W3.stream.visible = false; W3.ladder.visible = false;
  W3.drips.forEach((d) => (d.visible = false));
  W3.train.position.x = -140 + 26 * t % 280;
  (W3.water.material as THREE.MeshLambertMaterial).color.set(t > w(198) ? "#6a4422" : "#3c6f8f");
  W3.bend(ease(ramp(t, w(125) - 0.1, w(125) + 0.9)));
  W3.shove.position.set(-20 - 3.5 * ease(ramp(t, w(120), w(121) + 0.4)), 0, -14 + 1.2 * ease(ramp(t, w(120), w(121) + 0.4))); W3.shove.rotation.z = 0.06 * ease(ramp(t, w(120), w(121) + 0.4));
  // wave clock: real time after the burst; the hook is a flash-forward to the wave in the street
  const tau = s === "hook" ? 1.9 + lt * 0.45 : s === "sweet" ? -1 : t - T_BURST;
  W3.setWave(tau);
  if (s === "sweet") W3.bend(0);
  if (s === "sweet") { W3.shove.position.set(-20, 0, -14); W3.shove.rotation.z = 0; for (const P of W3.panels) P.piv.visible = false; W3.cap.visible = false; } else { for (const P of W3.panels) P.piv.visible = true; W3.cap.visible = true; }

  const draw = (c: Card3D, who: Outfit, seed: number, a: Act, extra?: (p: Pen) => void) => {
    const j = a.hit !== undefined && t > a.hit - 0.15 && t < a.hit + 1.2 ? jolt(t, a.hit) : null;
    if (j) c.group.position.y -= j.hop * SU * 0.6;
    c.draw((p) => { const o = pose(seed, t, f, a); if (j) o.squash = (o.squash ?? 0) + j.squash; bodyFront(p, who, o); extra?.(p); }, 1);
  };
  const run = (c: Card3D, who: Outfit, seed: number, expr: Expr, speed = 2.2) => c.draw((p) => bodySide(p, who, { mode: "march", phase: (t * speed + seed * 0.37) % 1, expr, seed, blink: 0 }), 1);
  const surf = (x: number, z: number) => depthAt(Math.hypot(x - TX, z - TZ), Math.atan2(x - TX, z - TZ), tau);

  switch (s) {
    case "hook": {   // flash-forward: people run from a wall of syrup coming down the street; camera tracks with them
      const fr = FR(tau), fx = TX + Math.sqrt(Math.max(0, fr * fr - (2 - TZ) ** 2));
      C.run1.place(fx + 4.5 + 1.2 * lt, 2.2, cam); run(C.run1, MAN1, 9, "scared", 2.6);
      C.run2.place(fx + 7 + 1.4 * lt, 4.0, cam); run(C.run2, WOMAN, 33, "scared", 2.8);
      const k = glide(u);
      return { st: { cam: lerp3([fx + 14, 1.3, 6.8], [fx + 16.5, 1.6, 6.2], k), look: lerp3([fx, 3.2, -1], [fx + 2, 3.6, -1.5], k), cInf: 4, roll: -0.05 }, mood: "normal", light: "day" };
    }
    case "boston": {   // aerial: harbor, the tank beside the street, a train on the elevated line; push down toward the tank
      return { st: { cam: lerp3([55, 48, 60], [26, 20, 30], g), look: lerp3([0, 4, -26], [TX, 7, TZ], g), cInf: 0 }, mood: "normal", light: "day" };
    }
    case "money": {   // the treasurer at his desk: holds the plan upside down, then grins with his coins
      const X = OFFICE_X, plan = t < w(44);
      C.money.place(X, -1.55, cam); draw(C.money, MONEY, 21, { hit: w(47), expr: plan ? (t > w(41) ? "confused" : "proud") : "grin", opts: { facing: 0.1, hands: plan ? gesture("hold_up", spring((t - t0) / 0.3), t) : gesture("offer", spring((t - w(44)) / 0.3), t) } },
        (p) => (plan ? heldAt(p, MONEY, 21, 74, -1.0, "plan") : heldAt(p, MONEY, 21, 72, 0.42, "coins")));
      return { st: frame([X, 1.49, -1.55], t < w(44) ? "mcu" : "cu", { dir: [0.25, 1], push: g }), mood: "normal", light: "office" };
    }
    case "test": {   // inside the empty tank: he tips one bucket in, "called it good"
      const x0 = TX + 1.5, z0 = TZ + 2;
      C.money.place(x0, z0, cam, 0.05);
      const pour = ramp(t, w(62), w(68) + 0.4), good = t > w(70);
      draw(C.money, MONEY, 21, { hit: w(72), expr: good ? "proud" : "neutral", opts: { facing: 0.3, hands: good ? gesture("point_up", spring((t - w(70)) / 0.3), t) : { R: { x: 70, y: 0.4 } } } });
      W3.bucket.visible = true; W3.bucket.position.set(x0 + 0.42, 0.75, z0 + 0.1); W3.bucket.rotation.z = -1.6 * ease(pour);
      W3.stream.visible = pour > 0.05 && pour < 0.98; W3.stream.position.set(x0 + 0.62, 0.38, z0 + 0.1); W3.stream.scale.y = 0.7;
      W3.roomLamp.intensity = 0; W3.lamp.intensity = 260; W3.lamp.position.set(TX, TH - 1.5, TZ + 3); W3.lamp.distance = 40;
      return { st: { cam: lerp3([TX - 6, 9, TZ + 8], [TX - 3, 6, TZ + 5.5], g), look: [x0, 0.6, z0], cInf: 2 }, mood: "eerie", light: "inside" };
    }
    case "leak": {   // close on the tank wall at street level: brown runs, drips; two kids catch them in cups
      const px = TX + 2, pz = TZ + TR + 0.05;
      W3.drips.forEach((d, k) => { const ph = (t * 0.9 + k * 0.37) % 1; d.visible = true; d.position.set(px - 1.6 + 0.45 * k, 3.6 - 3.4 * ph * ph, pz + 0.12); });
      C.kid1.place(px - 0.6, pz + 0.9, cam); draw(C.kid1, KID1, 83, { expr: "love", opts: { facing: 0.4, look: -0.6, hands: { R: { x: 70, y: -0.2 } } } }, (p) => heldAt(p, KID1, 83, 70, -0.2, "cup"));
      C.kid2.place(px + 0.6, pz + 1.0, cam); draw(C.kid2, KID2, 88, { expr: "grin", opts: { facing: -0.3, hands: { L: { x: -70, y: 0.3 } } } }, (p) => heldAt(p, KID2, 88, -70, 0.3, "cup"));
      return { st: { cam: lerp3([px + 2.2, 1.3, pz + 6.4], [px + 1.4, 1.45, pz + 5.2], g), look: lerp3([px, 1.6, pz], [px, 2.0, pz], g), cInf: 9, roll: 0.04 }, mood: "normal", light: "day" };
    }
    case "paint": {   // a painter rolls brown paint over the leaks (the brown skin rises from the ground)
      const k = ease(ramp(t, t0 + 0.1, w(93) + 0.3));
      W3.paint.visible = true; W3.paint.scale.y = Math.max(0.01, k);
      const ang = 0.15, px = TX + Math.sin(ang) * (TR + 0.6), pz = TZ + Math.cos(ang) * (TR + 0.6), py = Math.max(0, TH * k - 3.2);
      W3.ladder.visible = true; W3.ladder.position.set(px, 0, pz - 0.25); W3.ladder.rotation.x = -0.12;
      C.painter.place(px, pz + 0.15, cam, Math.min(py, 2.6)); draw(C.painter, PAINTER, 77, { hit: w(87), expr: t > w(88) ? "smug" : "determined", opts: { facing: -0.2, hands: { R: { x: 62 + 8 * Math.sin(t * 6), y: -0.3 } } } }, (p) => heldAt(p, PAINTER, 77, 62 + 8 * Math.sin(t * 6), -0.3, "roller"));
      return { st: { cam: lerp3([px + 8, 2.4, pz + 13.5], [px + 5.5, 3.2, pz + 11.5], g), look: lerp3([px, 4.0, pz], [px, 5.0, pz], g), cInf: 3 }, mood: "normal", light: "day" };
    }
    case "burst": {   // winter: two workers look up as the rivets go like gunshots; the tank opens (impact kick)
      if (false) C.man1.place(TX - 4, TZ + TR + 6, cam); if (false) draw(C.man1, MAN1, 9, { hit: T_BURST, expr: t > w(99) ? "shock" : "neutral", opts: { facing: -0.4, look: -0.5 } });
      if (false) C.man2.place(TX + 3.5, TZ + TR + 7.5, cam); if (false) draw(C.man2, MAN2, 5, { hit: T_BURST + 0.1, expr: t > w(99) ? "scared" : "smile", opts: { facing: 0.3 } });
      const kick = t > T_BURST ? 0.35 * Math.exp(-(t - T_BURST) * 6) * (Math.floor((t - T_BURST) * FPS) % 2 ? 1 : -1) : 0;
      return { st: { cam: lerp3([TX + 34, 11, 7.5], [TX + 29, 10, 6.5], g).map((v, k) => v + (k === 0 ? kick : k === 1 ? kick * 0.6 : 0)) as V3, look: [TX, 8, TZ], cInf: 1, roll: 0.06 * ease(ramp(t, T_BURST, T_BURST + 0.5)) }, mood: "lonely", light: "winter" };
    }
    case "wave": {   // side-on down the street: the crest is as tall as the house beside it; a man runs for it
      const fr = FR(tau), fx = TX - Math.sqrt(Math.max(0, fr * fr - (1 - TZ) ** 2));
      C.run1.place(fx - 3 - 1.3 * lt, 1.0, cam, 0, true); run(C.run1, MAN1, 9, "scared", 2.8);
      return { st: { cam: lerp3([fx - 12, 2.2, 7.5], [fx - 16, 2.6, 6.5], g), look: lerp3([fx, 4, -2], [fx - 2, 4.2, -2], g), cInf: 2 }, mood: "lonely", light: "winter" };
    }
    case "damage": {   // the house slides off its footing, the el girders sag, two people are carried off
      const sw = ramp(t, w(136) - 0.2, END);
      for (const [k, ox, oz] of [["s1", -10, -4], ["s2", -16, 2]] as const) {
        const x = ox - 8 * sw, z = oz + 3 * sw, c = C[k]; c.place(x, z, cam, Math.max(0, surf(x, z) - 0.6));
        draw(c, k === "s1" ? MAN2 : WOMAN, k === "s1" ? 5 : 33, { expr: "scared", opts: { hands: gesture("hands_up", 1, t) } }); c.mesh.rotation.z = 0.6 * Math.sin(t * 3 + ox);
      }
      return { st: { cam: lerp3([-2, 9, 8.5], [-8, 7.5, 7], g), look: lerp3([-14, 4, -6], [-20, 4.5, -8], g), cInf: 1, roll: -0.05 }, mood: "lonely", light: "winter" };
    }
    case "lucky": case "unlucky": {   // a man watches the sheet of syrup slow to a crawl at his shoes... and stick
      const X = 55, Z = 5, stuck = s === "unlucky";
      const pull = stuck ? Math.max(0, Math.sin((t - w(145)) * 7)) : 0;
      C.man1.place(X, Z, cam, stuck ? -0.05 * ramp(lt, 0, 1.5) + 0.06 * pull : 0);
      draw(C.man1, MAN1, 9, { hit: stuck ? w(146) : w(142), expr: stuck ? "pained" : t > w(141) ? "relief" : "nervous", opts: { facing: stuck ? 0.2 : -0.3, look: stuck ? 0 : -0.7, squash: stuck ? -0.05 * pull : 0, hands: stuck ? gesture("hands_up", 0.6 + 0.4 * pull, t) : t > w(141) ? gesture("shrug", spring((t - w(141)) / 0.3), t) : undefined } });
      return stuck ? { st: { cam: lerp3([X + 1.6, 0.6, Z + 2.6], [X + 1.0, 0.45, Z + 2.0], g), look: [X, 0.55, Z], cInf: 9, roll: 0.06 }, mood: "lonely", light: "winter" }
        : { st: frame([X, 1.49, Z], "mcu", { dir: [-0.6, 1], third: 1, push: g }), mood: "lonely", light: "winter" };
    }
    case "fridge": {   // "honey from the fridge": warm jar pours a ribbon, the cold jar holds its spoon upright
      const X = KITCHEN_X, warm = t < w(162), k = ramp(t, w(159) - 0.2, w(161));
      W3.ribbon.visible = warm && k > 0; W3.ribbon.position.set(-0.45 + 0.05, 0.86 + 0.24 + 0.2 * (1 - k), -1.7); W3.ribbon.scale.y = Math.max(0.05, 0.4 * k);
      W3.spoonCold.rotation.z = !warm ? 0.03 * Math.sin((t - w(164)) * 30) * Math.exp(-(t - w(164)) * 3) : 0;
      W3.roomLamp.intensity = 120; W3.roomLamp.position.set(X - 1.5, 3.4, 0.6); W3.roomLamp.target.position.set(X, 0.9, -1.7);
      const side = warm ? -0.1 : 0.1, from = warm ? lerp3([X - 0.35, 1.55, 1.6], [X - 0.25, 1.4, 1.0], glide(ramp(t, t0, w(162)))) : lerp3([X + 0.1, 1.4, 1.0], [X + 0.3, 1.3, 0.5], glide(ramp(t, w(162), END)));
      return { st: { cam: from, look: [X + side, 1.0, -1.7], cInf: 11 }, mood: "normal", light: "inside" };
    }
    case "stuck": {   // dusk, cold: people caught in the setting sheet, sinking as they pull (the one dark shot)
      const sink = ease(ramp(t, w(184), w(190) + 0.6));
      for (const [k, x, z, o, sd] of [["s1", 36, 3, MAN2, 5], ["s2", 40, 5, WOMAN, 33], ["s3", 43.5, 6.2, MAN1, 9]] as const) {
        const c = C[k], pl = Math.max(0, Math.sin(t * 5 + x));
        c.place(x, z, cam, -0.1 - 0.25 * sink + 0.05 * pl); draw(c, o, sd, { expr: sink > 0.4 ? "scared" : "pained", opts: { hands: gesture("hands_up", 0.5 + 0.5 * pl, t), squash: -0.04 * pl } });
      }
      W3.lamp.intensity = 90; W3.lamp.position.set(44, 4.5, 9); W3.lamp.distance = 30;
      return { st: { cam: lerp3([47, 2.6, 9.3], [44.5, 2.0, 8.8], g), look: [39, 0.9, 4.6], cInf: 6 }, mood: "eerie", light: "dusk" };
    }
    case "rescue": {   // rescuers wade in up to their waists with a lantern
      C.sailor.place(26 + 0.6 * lt, 4, cam, 0.1); draw(C.sailor, SAILOR, 41, { expr: "determined", opts: { facing: -0.4, hands: gesture("offer", 1, t) } });
      C.man2.place(30.5 + 0.4 * lt, 6, cam, 0.05); draw(C.man2, MAN2, 5, { expr: "determined", opts: { facing: -0.3 } });
      W3.lamp.intensity = 70; W3.lamp.position.set(27.5 + 0.6 * lt, 1.6, 4.6); W3.lamp.distance = 22;
      return { st: { cam: lerp3([33.5, 1.8, 9.3], [31.5, 1.5, 8.8], g), look: [28, 0.9, 4.5], cInf: 7 }, mood: "eerie", light: "dusk" };
    }
    case "harbor": {   // aerial over the harbor, the water stained brown
      return { st: { cam: lerp3([-34, 24, -14], [-16, 17, -26], g), look: lerp3([0, 2, -75], [8, 1, -85], g), cInf: 0 }, mood: "normal", light: "day" };
    }
    case "rule": {   // the engineer signs the permit; the stamp comes down on "signature"
      const X = OFFICE_X;
      W3.drawPermit(ramp(t, w(214), w(218)), t > w(218) ? 1 : 0);
      C.engineer.place(X, -1.55, cam); draw(C.engineer, ENGINEER, 12, { hit: w(218), expr: t > w(218) ? "proud" : "determined", opts: { facing: 0.1, look: 0.2, hands: { R: { x: 40 + 30 * ramp(t, w(214), w(218)), y: 0.55, front: true } } } }, (p) => heldAt(p, ENGINEER, 12, 40 + 30 * ramp(t, w(214), w(218)), 0.55, "pen"));
      return { st: t < w(211) ? frame([X, 1.49, -1.55], "mcu", { dir: [0.2, 1], push: g }) : { cam: lerp3([X + 0.1, 1.55, -0.45], [X + 0.05, 1.35, -0.75], ease(ramp(t, w(211), END))), look: [X + 0.05, 0.8, -1.35], cInf: 9 }, mood: "normal", light: "office" };
    }
    case "sweet": {   // summer, the street rebuilt: a woman stops and sniffs the air; the camera settles at the end
      C.woman.place(6 - 0.8 * Math.min(lt, 1.4), 3.5, cam); draw(C.woman, WOMAN, 33, { expr: t > w(230) ? "love" : "smile", opts: { facing: -0.2, look: 0.4, headTilt: 6 * ease(ramp(t, w(230), w(231))) } });
      C.kid1.place(3.2, 5, cam); draw(C.kid1, KID1, 83, { expr: "smile_closed", opts: { facing: 0.3 } });
      const k = ease(clamp01(u * 1.05));
      return { st: { cam: lerp3([9, 1.9, 13], [6.4, 1.7, 9.2], k), look: lerp3([4, 2.6, 0], [5, 1.6, 3.5], k), cInf: 4 }, mood: "normal", light: "summer" };
    }
  }
  return { st: { cam: [0, 10, 40], look: [0, 4, 0], cInf: 0 }, mood: "normal", light: "day" };
};

const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const W3 = useMemo(() => {
    const x = new World();
    x.sun.shadow.camera.layers.enable(NOINK); x.roomLamp.shadow.camera.layers.enable(NOINK);
    return x;
  }, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1), sharp: new SharpenEffect({ amount: 0.6 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /><primitive object={fx.sharp} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  Pen.gloss = 0;
  const first = animate(W3, t, f, cam.position); cam.position.set(...first.st.cam);
  const { st, mood, light } = animate(W3, t, f, cam.position);
  applyMood({ grade: fx.grade, hemi: W3.hemi }, mood);
  W3.hemi.intensity *= light === "dusk" ? 0.35 : light === "office" || light === "inside" ? 0.6 : 0.8;
  const far = 900; if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0);
  const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, new THREE.Vector3(...st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = st.cInf;
  return (<><primitive object={W3.root} dispose={null} />{post}</>);
};

const Captions: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H); capWords(g, CHUNKS, f / FPS, 540, 1500, 80); }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

const GL = { antialias: false, stencil: false, toneMappingExposure: 1.0 } as const;
export const MolassesStory: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1420" }}>
    <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 900 }}>
      <Inner />
    </ThreeCanvas>
    <Captions />
    <Audio src={staticFile("molasses/mix.wav")} />
  </AbsoluteFill>
);
