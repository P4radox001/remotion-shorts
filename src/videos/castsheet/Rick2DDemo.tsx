// Rick2D demo: the flat 2D Rick-style figure (bridge/rick2d.ts) on camera-facing cards in a lit 3D shop set
// (research P066: outlined flat figures inside softly lit, unoutlined 3D sets). Sections: turns, expressions,
// two-shot acting, side walk, front walk, gestures + startle. Figures are not relit; they cast real shadows.
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RickCard, Look, Pose, P, FACES, GEST, walkPose, blink4, idle, restHand, SU, WALK_STRIDE, shadowFor, talkMouth , propHands, shakeAt } from "../bridge/rick2d";

const W = 1080, H = 1920, FPS = 30;
export const RICK2D_FRAMES = 1380;
const SEC: [number, string][] = [[0, "TURNS"], [150, "EXPRESSIONS"], [330, "TWO-SHOT"], [480, "SIDE WALK"], [660, "FRONT WALK"], [810, "GESTURES"], [1020, "CAST"], [1110, "STATES"], [1290, "SHOCK"]];
// state recolours (research P146/P155), 30 f each: anger rises from the chin in 6 f; dimming light in steps
const STATES: [Pose["tint"], Pose["face"], string][] = [[undefined, "deadpan", "normal"], [{ kind: "anger", k: 1 }, "angry", "anger"], [{ kind: "drained", k: 1 }, "shock", "drained"], [{ kind: "dim", k: 1 }, "deadpan", "dim light"], [{ kind: "lamp", k: 1 }, "smug", "lamp light"], [{ kind: "grey", k: 1 }, "dots", "grey"]];
// a lineup told apart by headwear + the colour of the one torso garment (research P063)
const CAST: Look[] = [
  { top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1c1c22" }, hair: "#5a3422", seed: 21 },
  { top: "#d9a441", topStyle: "zip", hat: { kind: "beanie", color: "#5e6066", accent: "#4a4c52" }, hair: "#3a2a22", seed: 22 },
  { top: "#8c3b4a", topStyle: "vest", accent: "#efe6d4", buttons: 3, hat: { kind: "bowler", color: "#2b2a30" }, mustache: "#3a2418", seed: 24 },
  { top: "#f08a2c", topStyle: "plain", hat: { kind: "capBack", color: "#f05a28", accent: "#c8441c" }, glasses: "shades", seed: 27 },
  { top: "#5a3a28", topStyle: "vest", accent: "#2f8a84", hat: { kind: "cowboy", color: "#d9c08a", accent: "#7a5030" }, mustache: "#2e1c14", seed: 28 },
];
const CAST_FACES: Pose["face"][] = ["smug", "deadpan", "angry", "happy", "frown"];
const CAST_PROPS: (Pose["prop"] | undefined)[] = [{ kind: "clipboard", hand: 0 }, { kind: "ticket", hand: 1 }, { kind: "dynamite", hand: -1 }, { kind: "camera", hand: 1 }, { kind: "mug", hand: 1 }];
const secAt = (f: number) => { let i = 0; SEC.forEach(([s], k) => { if (f >= s) i = k; }); return i; };
const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
type V3 = [number, number, number];
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const lerpP = (a: P, b: P, k: number): P => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
/** reach in 5 f with a small overshoot that settles over ~3 f (motion report) */
const reach = (f: number, f0: number) => { const t = f - f0; if (t <= 0) return 0; if (t < 5) return ease(t / 5) * 1.06; return 1 + 0.06 * Math.exp(-(t - 5) / 2) * Math.cos((t - 5) * 0.9); };

const MAN: Look = { top: "#c8282a", topStyle: "zip", hair: "#7c4821", hairStyle: "short", seed: 3 };
const HAT_MAN: Look = { ...MAN, hat: { kind: "bowler", color: "#2b2b30" } };
const WOMAN: Look = { top: "#2f8a84", topStyle: "vest", accent: "#dfe8e4", buttons: 4, hair: "#6e3f22", hairStyle: "bun", glasses: "cat", seed: 7 };

// ---------------- the set: lit, glossy, no outlines ----------------
const canvasTex = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, rep: [number, number] = [1, 1]) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; paint(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
};
const rnd = (k: number) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const buildSet = (scene: THREE.Scene) => {
  const root = new THREE.Group();
  scene.background = new THREE.Color("#d9cdb9"); scene.fog = new THREE.Fog("#e2d6c2", 5, 16);
  // floor: warm planks with painted seams and grain, a little gloss
  const planks = canvasTex(1024, 1024, (g) => {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 3; c++) {
      const off = (r % 2) * 170, x = c * 341 + off, y = r * 128, v = 0.88 + 0.16 * rnd(r * 7 + c);
      g.fillStyle = `rgb(${196 * v | 0},${140 * v | 0},${92 * v | 0})`; g.fillRect(x % 1024, y, 341, 128); if (x + 341 > 1024) g.fillRect(0, y, (x + 341) % 1024, 128);
      g.strokeStyle = "rgba(90,50,25,0.18)"; g.lineWidth = 2; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(x % 1024, y + 20 + k * 22 + 6 * rnd(r + k)); g.bezierCurveTo((x + 120) % 1024, y + 14 + k * 22, (x + 220) % 1024, y + 30 + k * 22, (x + 341) % 1024, y + 22 + k * 22); g.stroke(); }
      g.fillStyle = "rgba(90,50,25,0.22)"; g.fillRect(x % 1024, y, 3, 128);
    }
    g.fillStyle = "rgba(90,50,25,0.25)"; for (let r = 0; r <= 8; r++) g.fillRect(0, r * 128 - 1, 1024, 3);
  }, [6, 6]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.5, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
  // walls: pale mint plaster over a wood wainscot with a rail
  const wallTex = canvasTex(1024, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#c9dcbd"); gr.addColorStop(1, "#b2cba6"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,255,255,${0.04 * rnd(i)})`; g.fillRect(rnd(i + 1) * 1024, rnd(i + 2) * 330, 30, 20); }
    g.fillStyle = "#8c5a36"; g.fillRect(0, 340, 1024, 172);
    for (let x = 0; x < 1024; x += 128) { g.fillStyle = "#7b4c2c"; g.fillRect(x + 12, 362, 104, 132); g.fillStyle = "#94603a"; g.fillRect(x + 16, 366, 96, 124); }
    g.fillStyle = "#6e4226"; g.fillRect(0, 330, 1024, 16);
  }, [3, 1]);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 4.6), wallMat); back.position.set(0, 2.3, -5); back.receiveShadow = true; root.add(back);
  const left = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), wallMat); left.position.set(-4.6, 2.3, 0); left.rotation.y = Math.PI / 2; left.receiveShadow = true; root.add(left);
  // window: bright sky panel in a white frame, light falls in from it
  const win = new THREE.Group(); win.position.set(-2.2, 1.85, -4.98); win.scale.set(1.35, 1.3, 1);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ color: "#fff4dc", toneMapped: false, fog: false }));
  win.add(glass);
  const fm = new THREE.MeshStandardMaterial({ color: "#f3efe6", roughness: 0.4 });
  for (const [w, h, x, y] of [[1.42, 0.08, 0, 0.58], [1.42, 0.1, 0, -0.58], [0.08, 1.2, -0.67, 0], [0.08, 1.2, 0.67, 0], [0.05, 1.1, 0, 0], [1.3, 0.05, 0, 0.05]] as const) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.08, 2, 0.02), fm); b.position.set(x, y, 0.03); b.castShadow = true; win.add(b);
  }
  root.add(win);
  // shelf unit with glossy product boxes
  const shelf = new THREE.Group(); shelf.position.set(2.3, 0, -4.65);
  const wood = new THREE.MeshStandardMaterial({ color: "#a0683c", roughness: 0.55 });
  for (const y of [0.05, 0.6, 1.15, 1.7, 2.25]) { const b = new THREE.Mesh(new RoundedBoxGeometry(1.9, 0.06, 0.5, 2, 0.015), wood); b.position.y = y; b.castShadow = b.receiveShadow = true; shelf.add(b); }
  for (const x of [-0.95, 0.95]) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.06, 2.3, 0.5, 2, 0.015), wood); b.position.set(x, 1.15, 0); b.castShadow = true; shelf.add(b); }
  const COLS = ["#e2453c", "#f2b33d", "#3f7fc4", "#5aa86a", "#f07aa0", "#ffffff", "#8a5ac8", "#2fb5b0"];
  let k = 0;
  for (const y of [0.08, 0.63, 1.18, 1.73]) for (let x = -0.85; x < 0.8; ) {
    const w = 0.12 + 0.12 * rnd(k), h = 0.18 + 0.26 * rnd(k + 9), m = new THREE.MeshStandardMaterial({ color: COLS[Math.floor(rnd(k + 3) * COLS.length)], roughness: 0.3 });
    const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, 0.22, 2, 0.015), m); b.position.set(x + w / 2, y + h / 2, 0.05 * rnd(k + 5)); b.castShadow = b.receiveShadow = true; shelf.add(b); x += w + 0.03; k++;
  }
  root.add(shelf);
  // counter: red front, pale glossy top
  const counter = new THREE.Group(); counter.position.set(2.6, 0, -2.3); counter.rotation.y = -0.25;
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.95, 0.65, 3, 0.04), new THREE.MeshStandardMaterial({ color: "#c8352e", roughness: 0.45 })); body.position.y = 0.475; body.castShadow = body.receiveShadow = true;
  const top = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.06, 0.75, 3, 0.02), new THREE.MeshStandardMaterial({ color: "#eeeae2", roughness: 0.2 })); top.position.y = 0.98; top.castShadow = top.receiveShadow = true;
  const reg = new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.28, 0.32, 3, 0.04), new THREE.MeshStandardMaterial({ color: "#3a3f4a", roughness: 0.35, metalness: 0.2 })); reg.position.set(0.35, 1.15, 0); reg.castShadow = true;
  counter.add(body, top, reg); root.add(counter);
  // plant in a terracotta pot
  const plant = new THREE.Group(); plant.position.set(-3.3, 0, -3.6);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.5, 32), new THREE.MeshStandardMaterial({ color: "#c46a3e", roughness: 0.6 })); pot.position.y = 0.25; pot.castShadow = true; plant.add(pot);
  const leaf = new THREE.MeshStandardMaterial({ color: "#4f9a4a", roughness: 0.45 });
  for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.2 + 0.08 * rnd(i), 24, 16), leaf); s.position.set(0.3 * (rnd(i + 1) - 0.5), 0.75 + 0.45 * rnd(i + 2), 0.3 * (rnd(i + 3) - 0.5)); s.castShadow = true; plant.add(s); }
  root.add(plant);
  // pendant lamp with a glow
  const lamp = new THREE.Group(); lamp.position.set(0.4, 3.1, -2.6);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 32, 1, true), new THREE.MeshStandardMaterial({ color: "#2f5d58", roughness: 0.35, side: THREE.DoubleSide })); lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: "#fff1c8", toneMapped: false })); bulb.position.y = -0.1; lamp.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.5), new THREE.MeshBasicMaterial({ color: "#2a2228" })); cord.position.y = 0.85; lamp.add(cord);
  const pl = new THREE.PointLight("#ffd9a0", 4, 7, 1.6); pl.position.y = -0.15; lamp.add(pl);
  root.add(lamp);
  // lights: sky fill + warm key through the window side (soft shadows) + the lamp
  root.add(new THREE.HemisphereLight("#e6eeff", "#8a6a50", 0.75));
  // sun through the window: a warm pool on the floor with the frame's shadow in it
  const sun = new THREE.SpotLight("#ffe2b0", 60, 14, 0.42, 0.75, 1.2); sun.position.set(-3.4, 3.6, -7.5); sun.target.position.set(-0.8, 0, -1.2);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005; root.add(sun, sun.target);
  const key = new THREE.DirectionalLight("#fff0da", 2.2); key.position.set(-4, 6, 4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const sc = key.shadow.camera; sc.left = -6; sc.right = 6; sc.top = 6; sc.bottom = -6; sc.near = 0.5; sc.far = 25; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  root.add(key, key.target);
  return root;
};

const Inner: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const S = useMemo(() => {
    const root = buildSet(scene);
    // a bright interior: the originals mostly draw no figure shadow here (3 of 13 shots); the set keeps its shadows
    const man = new RickCard(2).setShadow(shadowFor("interior")), woman = new RickCard(1.4).setShadow(shadowFor("interior"));
    const cast = CAST.map(() => new RickCard(1).setShadow(shadowFor("interior")));
    root.add(man.group, woman.group, ...cast.map((k) => k.group));
    return { root, man, woman, cast };
  }, [scene]);
  const cam = camera as THREE.PerspectiveCamera;
  const sec = secAt(f), f0 = SEC[sec][0], lf = f - f0;
  let camPos: V3 = [0, 1.2, 3.4], look: V3 = [0, 1.0, 0];
  let man: Pose = {}, manAt: [number, number] = [0, 0], woman: Pose | null = null, womanAt: [number, number] = [0, 0];
  const swaps: number[] = [];
  switch (sec) {
    case 0: {   // held turns: front -> 3/4 in 4 f, -> profile; hand on hip
      // front -> 3/4 -> profile -> back -> other profile -> front; the back view swaps in on one frame (drawn, not rotated)
      const T = [0, 0.55, 1, 9, -1, -0.55, 0], seg = 150 / T.length, i = Math.min(T.length - 1, Math.floor(lf / seg));
      const prev = T[Math.max(0, i - 1)], cur = T[i], back = cur === 9;
      const turn = back ? 0 : prev === 9 ? cur : prev + (cur - prev) * ease((lf - i * seg) / 4);
      man = { turn, back, face: "deadpan", blink: blink4(f, 3), handR: back ? null : GEST.hip(1), headTilt: -4 };
      camPos = lerp3([0.25, 1.15, 3.5], [0.2, 1.15, 3.1], ease(lf / 150)); look = [0, 0.95, 0]; break;
    }
    case 1: {   // expressions, a new face every 15 f, swaps under a blink, small head beats
      const k = Math.min(FACES.length - 1, Math.floor(lf / 15)); for (let i = 1; i < FACES.length; i++) swaps.push(f0 + i * 15);
      man = { face: FACES[k], mouth: FACES[k] === "talk" ? talkMouth(f, 7) : undefined, blink: blink4(f, 7, swaps), headTilt: 7 * Math.sin(k * 1.7), turn: 0.15 * Math.sin(k * 2.3), handR: k % 3 === 0 ? GEST.raise(1) : null };
      camPos = lerp3([0.08, 1.42, 1.75], [0.05, 1.42, 1.55], ease(lf / 180)); look = [0, 1.36, 0]; break;
    }
    case 2: {   // two-shot: frozen holds, head snaps to a new tilt on each beat, one hand busy
      const beats = [f0 + 10, f0 + 55, f0 + 100], b = beats.filter((x) => f >= x).length;
      const kb = b ? ease((f - beats[b - 1]) / 4) : 1, tl = [0, 8, -6, 10], tPrev = tl[Math.max(0, b - 1)], tNow = tl[b];
      manAt = [0.42, 0]; womanAt = [-0.42, 0.06];
      man = { turn: -0.45, face: b >= 2 ? "smug" : "deadpan", blink: blink4(f, 5, beats), headTilt: tPrev + (tNow - tPrev) * kb, handL: b >= 1 ? GEST.hip(-1) : null, lean: -3 };
      const rk = Math.min(1.06, reach(f, beats[0]));
      woman = { turn: 0.45, face: b >= 1 ? (b === 2 ? "angry" : "talk") : "deadpan", blink: blink4(f, 11, beats), headTilt: -(tPrev + (tNow - tPrev) * kb) * 0.8, lean: 3,
        handR: b >= 1 ? lerpP(restHand(1, 0.45), GEST.raise(1), rk) : null,
        // her quoted line (~1.4 s): only a speaking character's mouth moves, a new shape every 2 frames (P151/P164)
        mouth: f >= beats[0] && f < beats[0] + 42 ? talkMouth(f, 11) : undefined };
      camPos = lerp3([0, 1.15, 3.2], [0, 1.15, 2.8], ease(lf / 150)); look = [0, 1.0, 0]; break;
    }
    case 3: {   // side walk, 12 f per step, planted feet: the body moves 2 strides per step
      const steps = lf / 10.5, x = -2.6 + steps * 2 * WALK_STRIDE * SU;   // 10.5 f per step (reference relaxed walk)
      man = { ...walkPose(steps / 2, 1), face: "deadpan", blink: blink4(f, 9) }; manAt = [x, 0.2];
      camPos = [x * 0.8, 1.1, 3.8]; look = [x, 0.9, 0.2]; break;
    }
    case 4: {   // front walk toward the lens, 12 f per step
      const steps = lf / 12, z = -2.4 + steps * 0.3;   // 12 f per step (reference front walk)
      man = { ...walkPose(steps / 2, 0), face: "dots", blink: blink4(f, 13) }; manAt = [0, z];
      camPos = [0.35, 1.2, z + 3.6 + 0.4 * ease(lf / 150)]; look = [0, 1.0, z]; break;
    }
    case 7: {   // state recolours, one every 30 f; anger fills from the chin up over 6 f, dim light steps down in 3 steps
      const k = Math.min(STATES.length - 1, Math.floor(lf / 30)), t0 = lf - k * 30, [tint, face] = STATES[k];
      const prog = tint?.kind === "anger" ? Math.min(1, t0 / 6) : tint?.kind === "dim" ? Math.min(1, t0 / 18) : 1;
      man = { face, tint: tint ? { ...tint, k: prog } : undefined, blink: blink4(f, 19) };
      camPos = [0.1, 1.3, 2.2]; look = [0, 1.2, 0]; break;
    }
    case 8: {   // shock (research P085 + P093): ring eyes and arms up on the hit, the hat flies off, the body trembles
      const hit = 18, after = lf - hit;
      if (after < 0) man = { face: "deadpan", blink: blink4(f, 23), turn: 0.1 };
      else {
        const up = ease(after / 2), k = after < 40 ? 1 : Math.max(0, 1 - (after - 40) / 25);
        man = { face: "shock", blink: 0, turn: 0.1, handL: lerpP(restHand(-1, 0.2), GEST.raise(-1), up), handR: lerpP(restHand(1, 0.2), GEST.raise(1), up),
          hatOff: { t: after, dir: 1 }, jitter: k > 0 ? shakeAt(f, k) : undefined, shakeLines: after > 2 && after < 45 };
      }
      camPos = [0.2, 1.2, 3.3]; look = [0.15, 0.95, 0]; break;
    }
    case 5: {   // gestures: reach in 5 f, hold; ends on a startle
      const G: [keyof typeof GEST | "startle", Pose["face"]][] = [["hip", "smug"], ["point", "talk"], ["raise", "deadpan"], ["chin", "deadpan"], ["shrug", "frown"], ["present", "happy"], ["holdUp", "grin"], ["startle", "shock"]];
      const k = Math.min(G.length - 1, Math.floor(lf / 26)), gf = f0 + k * 26, [name, face] = G[k];
      for (let i = 1; i < G.length; i++) swaps.push(f0 + i * 26);
      const w = reach(f, gf), base: Pose = { turn: 0.2, face, blink: blink4(f, 17, swaps), headTilt: 5 };
      if (name === "startle") {   // research P090: ring eyes on one frame, sweat drop, arms up in ~2 f, the body stays in place
        const up = ease((f - gf) / 2);
        man = { ...base, blink: 0, headTilt: 0, handL: lerpP(restHand(-1, 0.2), GEST.raise(-1), up), handR: lerpP(restHand(1, 0.2), GEST.raise(1), up) };
      } else if (name === "shrug") man = { ...base, handL: lerpP(restHand(-1, 0.2), GEST.shrug(-1), w), handR: lerpP(restHand(1, 0.2), GEST.shrug(1), w), headTilt: 10 * w };
      else man = { ...base, handR: lerpP(restHand(1, 0.2), GEST[name](1), w), handL: name === "point" ? GEST.hip(-1) : null,
        prop: name === "holdUp" ? { kind: "ticket", hand: 1 } : name === "present" ? { kind: "phone", hand: 1 } : undefined };
      camPos = lerp3([0.35, 1.15, 3.0], [0.3, 1.2, 2.6], ease(lf / 210)); look = [0, 1.0, 0]; break;
    }
  }
  S.cast.forEach((k, i) => {
    if (sec !== 6) { k.place(0, 0, cam.position, false); return; }
    const pr = CAST_PROPS[i], x = -1.12 + i * 0.56;
    const p: Pose = { face: CAST_FACES[i], turn: -x * 0.12, blink: blink4(f, 30 + i), ...idle(f, 30 + i), prop: pr, ...(pr ? propHands(pr.kind, pr.hand < 0 ? -1 : 1) : {}) };
    k.place(x, i % 2 ? -0.35 : 0.15, cam.position); k.autoInk(cam, H); k.draw(CAST[i], p);   // a staggered row, all five in the vertical frame
  });
  if (sec === 6) { camPos = lerp3([0, 1.15, 7.4], [0, 1.15, 6.9], ease((f - 1020) / 90)); look = [0, 0.95, 0]; S.man.place(0, 0, cam.position, false); }
  if (sec !== 3 && sec !== 4 && sec !== 6) {   // (also the STATES section)   // standing sections: a near-static hold with a slight sway (research P081)
    const add = (p: Pose, seed: number): Pose => { const i = idle(f, seed); return { ...p, headTilt: (p.headTilt ?? 0) + i.headTilt, lean: (p.lean ?? 0) + i.lean, bob: (p.bob ?? 0) + i.bob }; };
    man = add(man, 3); if (woman) woman = add(woman, 7);
  }
  cam.position.set(...camPos); cam.lookAt(...look);
  if (sec !== 6) { S.man.place(manAt[0], manAt[1], cam.position); S.man.autoInk(cam, H); S.man.draw(sec === 8 ? HAT_MAN : MAN, man); }
  if (woman) { S.woman.place(womanAt[0], womanAt[1], cam.position); S.woman.autoInk(cam, H); S.woman.draw(WOMAN, woman); } else S.woman.place(0, 0, cam.position, false);
  return <primitive object={S.root} dispose={null} />;
};

const Labels: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H);
    g.font = "900 60px sans-serif"; g.textAlign = "center"; g.lineWidth = 12; g.strokeStyle = "#241726"; g.fillStyle = "#fff"; g.lineJoin = "round";
    const s = SEC[secAt(f)][1]; g.strokeText(s, W / 2, 140); g.fillText(s, W / 2, 140);
    if (secAt(f) === 7) { const k = Math.min(STATES.length - 1, Math.floor((f - 1110) / 30)); g.font = "800 52px sans-serif"; g.strokeText(STATES[k][2], W / 2, 1760); g.fillText(STATES[k][2], W / 2, 1760); }
    if (secAt(f) === 1) { const k = Math.min(FACES.length - 1, Math.floor((f - 150) / 15)); g.font = "800 52px sans-serif"; g.strokeText(FACES[k], W / 2, 1760); g.fillText(FACES[k], W / 2, 1760); }
  }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

export const Rick2DDemo: React.FC = () => (
  <AbsoluteFill style={{ background: "#d9cdb9" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }} camera={{ fov: 40, near: 0.05, far: 60 }}>
      <Inner />
    </ThreeCanvas>
    <Labels />
  </AbsoluteFill>
);
