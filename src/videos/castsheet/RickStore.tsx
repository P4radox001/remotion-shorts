// RickStore: "The old lady who never loses" - one location, one story told in 13 shots (research D1/D2 structure:
// an oddity first, a question, "You see," at ~0.65, the outcome last). No voice yet: the captions carry the planned
// narration at ~3.6 words/s so the story can be judged; the voice comes later.
// Camera grammar as RickScene (eased ~1 s compound phases, small roll, 6-frame dissolves). Framing closer than before:
// heads 25-35 % of the width in medium shots, ~45 % in the two close-ups, an over-the-shoulder from behind the cashier.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { RickCard, Look, Pose, P, blink4, idle, propHands, shakeAt, GEST, restHand, walkPose, WALK_STRIDE, SU, talkMouth } from "../bridge/rick2d";
import { buildStore, envMap, sign, word } from "../bridge/rickset";
import { Fx, glint, debris, burst, ring, flash, PropCard, cardPoint, RICK_DIMS } from "../bridge/rickfx";

const W = 1080, H = 1920, FPS = 30, MIX = 6;
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov?: number; roll?: number };
type Shot = { start: number; len: number; keys: Key[]; line: string };
const { W: UW, CHIN } = RICK_DIMS;

// ---------------- shot list (frames) + the narration line each one carries ----------------
const SHOTS: Shot[] = [
  { start: 0, len: 102, line: "This old lady has never lost a single scratch ticket.", keys: [   // 1 two-shot over the counter
    { t: 0, pos: [-1.45, 1.44, 2.5], look: [-0.05, 1.27, -1.5], fov: 50, roll: -1 },
    { t: 1.6, pos: [-1.25, 1.46, 2.1], look: [0.0, 1.28, -1.5], fov: 50, roll: 0.3 },
    { t: 3.4, pos: [-1.15, 1.47, 1.9], look: [0.02, 1.29, -1.5], fov: 50, roll: 0.8 } ] },
  { start: 102, len: 63, line: "Every morning, she walks in,", keys: [   // 2 low wide: she comes in from the door
    { t: 0, pos: [-2.1, 1.28, 1.7], look: [1.5, 1.05, -1.5], fov: 54, roll: 1.5 },
    { t: 2.1, pos: [-1.85, 1.32, 1.35], look: [0.9, 1.05, -1.3], fov: 54, roll: 0.4 } ] },
  { start: 165, len: 50, line: "stares at the ticket roll,", keys: [   // 3 close: she peers at the roll
    { t: 0, pos: [-1.35, 1.28, 1.35], look: [-0.5, 1.08, -1.1], fov: 50, roll: -1 },
    { t: 1.7, pos: [-1.25, 1.3, 1.15], look: [-0.48, 1.1, -1.1], fov: 50, roll: -1.6 } ] },
  { start: 215, len: 40, line: "and walks right back out.", keys: [   // 4 medium: she shakes her head and leaves
    { t: 0, pos: [0.15, 1.45, 2.4], look: [0.7, 1.2, -1.3], fov: 50, roll: 0.5 },
    { t: 1.3, pos: [0.4, 1.46, 2.2], look: [1.2, 1.2, -1.4], fov: 50, roll: 1.2 } ] },
  { start: 255, len: 75, line: "Kyle figured she was just a little weird.", keys: [   // 5 the cashier and the guard
    { t: 0, pos: [-0.35, 1.45, 1.75], look: [-0.3, 1.3, -2.1], fov: 50, roll: -0.8 },
    { t: 1.3, pos: [-0.3, 1.46, 1.45], look: [-0.28, 1.31, -2.1], fov: 50, roll: 0 },
    { t: 2.5, pos: [-0.28, 1.47, 1.35], look: [-0.27, 1.31, -2.1], fov: 50, roll: 0.4 } ] },
  { start: 330, len: 90, line: "Then one day, the roll got down to its last three tickets.", keys: [   // 6 insert: the dispenser
    { t: 0, pos: [-0.3, 1.1, -0.45], look: [-0.75, 0.96, -1.48], fov: 44, roll: 1 },
    { t: 1.5, pos: [-0.45, 1.06, -0.7], look: [-0.75, 0.96, -1.48], fov: 44, roll: 0 },
    { t: 3.0, pos: [-0.5, 1.04, -0.8], look: [-0.75, 0.96, -1.48], fov: 44, roll: -0.5 } ] },
  { start: 420, len: 50, line: "And there she was.", keys: [   // 7 snap to the door: she is already there
    { t: 0, pos: [0.7, 1.5, -0.5], look: [3.2, 1.3, -2.1], fov: 50, roll: -1.5 },
    { t: 0.4, pos: [1.0, 1.5, -0.8], look: [3.2, 1.32, -2.1], fov: 50, roll: 0.4 },
    { t: 1.7, pos: [1.05, 1.5, -0.85], look: [3.2, 1.32, -2.1], fov: 50, roll: 0.6 } ] },
  { start: 470, len: 90, line: "She bought all three.", keys: [   // 8 over the cashier's shoulder
    { t: 0, pos: [0.95, 1.52, -3.55], look: [-0.15, 1.22, -0.85], fov: 50, roll: 1 },
    { t: 1.5, pos: [0.85, 1.5, -3.35], look: [-0.18, 1.24, -0.85], fov: 50, roll: 0 },
    { t: 3.0, pos: [0.8, 1.5, -3.25], look: [-0.2, 1.25, -0.85], fov: 50, roll: -0.4 } ] },
  { start: 560, len: 90, line: "Winner. Winner. Winner.", keys: [   // 9 close: three wins
    { t: 0, pos: [-1.05, 1.42, 1.6], look: [-0.28, 1.28, -0.85], fov: 50, roll: -1.5 },
    { t: 1.5, pos: [-0.95, 1.43, 1.4], look: [-0.26, 1.3, -0.85], fov: 50, roll: 0 },
    { t: 3.0, pos: [-0.92, 1.44, 1.32], look: [-0.25, 1.31, -0.85], fov: 50, roll: 0.8 } ] },
  { start: 650, len: 50, line: "", keys: [   // 10 crash-in on the reaction
    { t: 0, pos: [-0.3, 1.45, 1.8], look: [-0.3, 1.3, -2.1], fov: 50, roll: 1 },
    { t: 0.5, pos: [-0.3, 1.49, 0.95], look: [-0.3, 1.33, -2.1], fov: 50, roll: -1.5 },
    { t: 1.7, pos: [-0.3, 1.5, 0.88], look: [-0.3, 1.34, -2.1], fov: 50, roll: -2 } ] },
  { start: 700, len: 135, line: "You see, every roll is printed with the same number of winners.", keys: [   // 11 the trick, laid out
    { t: 0, pos: [-0.85, 1.28, -0.35], look: [-0.25, 0.8, -1.42], fov: 44, roll: -1 },
    { t: 1.5, pos: [-0.2, 1.3, -0.3], look: [0.15, 0.8, -1.42], fov: 44, roll: 0 },
    { t: 3.0, pos: [0.45, 1.3, -0.3], look: [0.6, 0.8, -1.42], fov: 44, roll: 0.8 },
    { t: 4.5, pos: [0.3, 1.5, 0.25], look: [0.25, 0.8, -1.42], fov: 48, roll: 0.5 } ] },
  { start: 835, len: 90, line: "She just counts every loser that everyone else buys.", keys: [   // 12 the lady spying by the rack
    { t: 0, pos: [0.75, 1.45, 4.3], look: [-1.25, 1.2, 0.5], fov: 50, roll: 1 },
    { t: 1.5, pos: [0.55, 1.45, 3.95], look: [-1.28, 1.22, 0.5], fov: 50, roll: 0 },
    { t: 3.0, pos: [0.5, 1.45, 3.85], look: [-1.3, 1.23, 0.5], fov: 50, roll: -0.5 } ] },
  { start: 925, len: 90, line: "So now, Kyle counts too.", keys: [   // 13 ending: both counting, eyes on the roll
    { t: 0, pos: [1.45, 1.5, 2.7], look: [1.55, 1.15, -1.8], fov: 50, roll: -0.8 },
    { t: 1.5, pos: [1.55, 1.5, 2.15], look: [1.6, 1.17, -1.85], fov: 50, roll: 0 },
    { t: 3.0, pos: [1.58, 1.5, 2.0], look: [1.62, 1.18, -1.85], fov: 50, roll: 0.3 } ] },
];
export const RICKSTORE_FRAMES = 1015;

const sc = (x: number) => { const c = Math.max(0, Math.min(1, x)); return 0.8 * c * c * (3 - 2 * c) + 0.2 * c; };
const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const lerpP = (a: P, b: P, k: number): P => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const camAt = (s: Shot, t: number) => {
  const k = s.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1].t) i++;
  const a = k[i], b = k[i + 1], u = sc((t - a.t) / (b.t - a.t));
  return { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov ?? 50, b.fov ?? 50, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) };
};
const activeShot = (f: number, parity: number) => {
  for (let i = parity; i < SHOTS.length; i += 2) {
    const s = SHOTS[i], a = s.start - MIX / 2, b = s.start + s.len + MIX / 2;
    if (f >= a && f < b) { const wIn = i === 0 ? 1 : Math.min(1, (f - a) / MIX), wOut = i === SHOTS.length - 1 ? 1 : Math.min(1, (b - f) / MIX); return { i, s, w: Math.max(0, Math.min(wIn, wOut)) }; }
  }
  return null;
};
const shotAt = (f: number) => { let i = 0; SHOTS.forEach((s, k) => { if (f >= s.start) i = k; }); return i; };

// ---------------- the cast ----------------
const KYLE: Look = { top: "#d8302c", topStyle: "shirt", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle", nameTag: "KYLE", patch: "#2f7fd0" };
const GRANNY: Look = { top: "#9a7fc4", topStyle: "vest", accent: "#f1e8d6", buttons: 4, hair: "#d9d4cf", hairStyle: "bun", glasses: "round", seed: 7 };
const GUARD: Look = { top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1d2a52" }, mustache: "#3a2418", hair: "#5a3422", seed: 21, belt: "#2a2a30", nameTag: "SECURITY" };

// positions (world, metres)
const SPOT = { kyle: [0.35, -2.25], counter: [-0.25, -0.88], peer: [-0.2, -0.92], doorIn: [2.6, -1.5], doorOut: [2.15, -1.45], door: [3.1, -2.1], rack: [-1.35, 0.6], guard: [-1.0, -2.0], away: [9, 9] } as const;
type XZ = readonly [number, number];
const STEP = 2 * WALK_STRIDE * SU;   // metres per step; 10.5 frames per step (reference relaxed walk)
/** a walk between two spots over [f0, f1] at a constant pace; returns position, the travelled distance and the heading */
const walk = (f: number, f0: number, f1: number, a: XZ, b: XZ) => {
  const k = Math.max(0, Math.min(1, (f - f0) / (f1 - f0))), x = lerp(a[0], b[0], k), z = lerp(a[1], b[1], k);
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) * k;
  return { x, z, moving: f > f0 && f < f1, phase: d / (2 * STEP), v: [b[0] - a[0], b[1] - a[1]] as [number, number] };
};

type Actor = { x: number; z: number; pose: Pose; heading?: [number, number]; walking?: boolean; phase?: number };
const add = (f: number, p: Pose, seed: number): Pose => { const i = idle(f, seed); return { ...p, headTilt: (p.headTilt ?? 0) + i.headTilt, lean: (p.lean ?? 0) + i.lean, bob: (p.bob ?? 0) + i.bob }; };

// scratching: the free hand rubs over the ticket held in the other hand, ~5 strokes a second
const scratchHand = (f: number): P => [-0.12 * UW + 0.05 * UW * Math.sin(f * 1.05), CHIN + 0.34 * UW + 0.03 * UW * Math.cos(f * 2.1)];
const WINS = [575, 605, 635];

const granny = (f: number): Actor => {
  const b = (seed = 7) => blink4(f, seed);
  if (f < 102) {   // scratching, wins, holds it up; takes the cash
    const won = f >= 48, up = ease((f - 48) / 5);
    const pose: Pose = won
      ? { face: "grin", turn: 0.55, blink: b(), prop: f < 75 ? { kind: "ticket", hand: -1 } : { kind: "money", hand: 1 }, handL: f < 75 ? lerpP(propHands("ticket", -1).handL!, GEST.holdUp(-1), up) : null, handR: f >= 75 ? propHands("money", 1).handR! : null }
      : { face: "deadpan", turn: 0.55, blink: b(), prop: { kind: "ticket", hand: -1 }, ...propHands("ticket", -1), handR: scratchHand(f) };
    return { x: SPOT.counter[0], z: SPOT.counter[1], pose: add(f, pose, 7) };
  }
  if (f < 165) { const w = walk(f, 104, 159, SPOT.doorIn, SPOT.peer); return { x: w.x, z: w.z, walking: w.moving, phase: w.phase, heading: w.v, pose: { face: "deadpan", blink: b(), turn: -0.2 } }; }
  if (f < 215) {   // peers at the roll: leans in, eyes to the roll, glasses glint
    const lean = ease((f - 168) / 8) * -6;
    return { x: SPOT.peer[0], z: SPOT.peer[1], pose: add(f, { face: "dots", look: -1, turn: -0.55, lean, headTilt: -8, blink: b() }, 7) };
  }
  if (f < 225) return { x: SPOT.peer[0], z: SPOT.peer[1], pose: { face: "frown", turn: 0.1, headTilt: 9 * Math.sin((f - 215) * 1.3), blink: 0 } };   // a head shake
  if (f < 255) { const w = walk(f, 225, 255, SPOT.peer, SPOT.doorOut); return { x: w.x, z: w.z, walking: w.moving, phase: w.phase, heading: w.v, pose: { face: "frown", blink: b() } }; }
  if (f < 420) return { x: SPOT.away[0], z: SPOT.away[1], pose: {} };
  if (f < 470) return { x: SPOT.door[0], z: SPOT.door[1], pose: add(f, { face: "smug", turn: -0.6, blink: b(), handR: GEST.hip(1), handL: GEST.hip(-1) }, 7) };
  if (f < 560) {   // money up, slap on the counter (contact in 3 f), then the tickets
    const SLAP = 498, raise = ease((f - 472) / 8), down = Math.min(1, Math.max(0, (f - SLAP + 3) / 3));
    if (f < SLAP) return { x: SPOT.counter[0], z: SPOT.counter[1], pose: add(f, { face: "smug", turn: 0.55, blink: b(), prop: { kind: "money", hand: 1 }, handR: lerpP(restHand(1, 0.55), [0.45 * UW, CHIN - 0.15 * UW], raise * (1 - down)), handL: GEST.hip(-1) }, 7) };
    if (f < 525) return { x: SPOT.counter[0], z: SPOT.counter[1], pose: { face: "smug", turn: 0.55, blink: 0, handR: [0.55 * UW, CHIN + 0.8 * UW], handL: GEST.hip(-1) } };
    return { x: SPOT.counter[0], z: SPOT.counter[1], pose: add(f, { face: "happy", turn: 0.55, blink: b(), prop: { kind: "ticket", hand: -1 }, ...propHands("ticket", -1) }, 7) };
  }
  if (f < 835) {   // three wins
    const w = WINS.filter((x) => f >= x).length, k = w ? f - WINS[w - 1] : 99;
    const face: Pose["face"] = w === 0 ? "deadpan" : k < 10 ? "grin" : "smug";
    return { x: SPOT.counter[0], z: SPOT.counter[1], pose: add(f, { face, turn: 0.55, blink: b(), prop: { kind: "ticket", hand: -1 }, ...propHands("ticket", -1), handR: k < 8 ? [0.3 * UW, CHIN + 0.25 * UW] : scratchHand(f), headTilt: k < 8 ? 6 : 0 }, 7) };
  }
  if (f < 925) {   // spying from behind a newspaper, then tallying on a clipboard
    if (f < 880) return { x: SPOT.rack[0], z: SPOT.rack[1], pose: add(f, { face: "deadpan", look: 1, turn: 0.35, blink: b(), prop: { kind: "newspaper", hand: 0 }, ...propHands("newspaper") }, 7) };
    const h = propHands("clipboard"), j = 0.02 * UW * Math.sin(f * 1.6);
    return { x: SPOT.rack[0], z: SPOT.rack[1], pose: add(f, { face: "smug", turn: 0.35, blink: b(), prop: { kind: "clipboard", hand: 0 }, handL: h.handL, handR: [h.handR![0] + j, h.handR![1] - 0.1 * UW + j] }, 7) };
  }
  return { x: SPOT.door[0], z: SPOT.door[1], pose: add(f, { face: "angry", turn: -0.65, look: f > 975 ? -1 : 0, blink: b(), handL: GEST.hip(-1), handR: GEST.hip(1) }, 7) };
};

const kyle = (f: number, gx: number): Actor => {
  const base = (p: Pose): Actor => ({ x: SPOT.kyle[0], z: SPOT.kyle[1], pose: add(f, { blink: blink4(f, 11), ...p }, 3) });
  if (f < 102) return f >= 60 && f < 96 ? base({ face: "deadpan", turn: -0.35, prop: { kind: "money", hand: -1 }, handL: lerpP(restHand(-1, -0.35), [-0.75 * UW, CHIN + 0.45 * UW], ease((f - 60) / 6)) }) : base({ face: "deadpan", turn: -0.3 });
  if (f < 255) return base({ face: f > 170 ? "dots" : "deadpan", turn: Math.max(-0.6, Math.min(0.6, (gx - SPOT.kyle[0]) * 0.35)) });
  if (f < 330) { const s = ease((f - 285) / 5); return base({ face: "deadpan", turn: -0.25, headTilt: 9 * s, handL: lerpP(restHand(-1, -0.25), GEST.shrug(-1), s), handR: lerpP(restHand(1, -0.25), GEST.shrug(1), s) }); }
  if (f < 470) return base({ face: "deadpan", turn: 0.2 });
  if (f < 560) return base({ face: f > 498 ? "worried" : "deadpan", turn: -0.4, handR: f > 515 && f < 530 ? [0.3 * UW, CHIN + 0.5 * UW] : null });
  if (f < 650) return base({ face: f >= WINS[0] ? "worried" : "deadpan", turn: -0.4, sweat: f >= WINS[1] });
  if (f < 700) {   // the startle: ring eyes and arms up in 2 f, trembling with shake lines (P090, P093)
    const a = f - 656, up = Math.min(1, Math.max(0, a / 2)), k = a < 30 ? 1 : 0.5;
    if (a < 0) return base({ face: "worried", turn: -0.2 });
    return { x: SPOT.kyle[0], z: SPOT.kyle[1], pose: { face: "shock", turn: -0.15, blink: 0, sweat: true, handL: lerpP(restHand(-1, -0.15), GEST.raise(-1), up), handR: lerpP(restHand(1, -0.15), GEST.raise(1), up), jitter: shakeAt(f, k), shakeLines: true } };
  }
  if (f < 925) return base({ face: "deadpan", turn: -0.3 });
  const h = propHands("clipboard"), j = 0.02 * UW * Math.sin(f * 1.7);
  return base({ face: f > 975 ? "smug" : "deadpan", look: f > 975 ? -1 : 0, turn: 0.25, prop: { kind: "clipboard", hand: 0 }, handL: h.handL, handR: [h.handR![0] + j, h.handR![1] - 0.1 * UW + j], sweat: f > 985 });
};

const guard = (f: number): Actor => {
  const at = { x: SPOT.guard[0], z: SPOT.guard[1] };
  if (f >= 255 && f < 330) { const l = f > 270; return { ...at, pose: { face: l ? "grin" : "deadpan", turn: 0.3, blink: blink4(f, 21), bob: l ? 10 * Math.abs(Math.sin((f - 270) * 0.55)) : 0, headTilt: l ? -8 : 0, handR: l ? GEST.hip(1) : null, handL: l ? [-0.2 * UW, CHIN + 0.55 * UW] : null } }; }
  if (f >= 650 && f < 700) { const a = f - 658; return { ...at, pose: a < 0 ? { face: "deadpan", turn: 0.3, blink: 0 } : { face: "shock", turn: 0.3, blink: 0, sweat: true, hatOff: { t: a, dir: -1 }, jitter: shakeAt(f + 7, 0.8), handL: GEST.raise(-1), handR: GEST.raise(1) } }; }
  return { ...at, pose: add(f, { face: "deadpan", turn: 0.3, blink: blink4(f, 21), hatOff: f >= 700 ? { t: 200, dir: -1 } : undefined }, 21) };
};

// ---------------- the stage ----------------
const LOSERS = [0, 1, 3, 4, 6, 7, 9], STARS = [2, 5, 8], STRIP0 = 712;
const Layer: React.FC<{ parity: number }> = ({ parity }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const set = buildStore();
    const kyleC = new RickCard(1.6), grannyC = new RickCard(1.6), guardC = new RickCard(1.4);
    set.root.add(kyleC.group, grannyC.group, guardC.group);
    const cash = new PropCard(); set.root.add(cash.mesh);
    // the explanation: ten tickets laid out on the counter, losers get a red X one by one, the winners keep a gold star
    const strip = new THREE.Group(); strip.visible = false; set.root.add(strip);
    const marks: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const star = STARS.includes(i);
      const t = sign(0.15, 0.24, (g, Wd, Hd) => { g.fillStyle = "#3f8fe0"; g.fillRect(0, 0, Wd, Hd); g.fillStyle = "#ffffff"; g.fillRect(5, 5, Wd - 10, Hd - 10); g.fillStyle = "#3f8fe0"; g.fillRect(9, 9, Wd - 18, 16);
        word(g, "$5", Wd / 2, 18, 14, "#ffffff"); g.fillStyle = "#c9ccd2"; g.fillRect(9, 30, Wd - 18, Hd - 40); if (star) { word(g, "★", Wd / 2, Hd * 0.6, 26, "#f2b33d", "#271c22", 3); } });
      t.rotation.x = -Math.PI / 2; t.position.set(-0.55 + i * 0.16, 0.79, -1.42); t.rotation.z = (i % 3 - 1) * 0.06; strip.add(t);
      if (!star) { const x = sign(0.14, 0.14, (g, Wd, Hd) => { g.clearRect(0, 0, Wd, Hd); g.strokeStyle = "#d8302c"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(6, 6); g.lineTo(Wd - 6, Hd - 6); g.moveTo(Wd - 6, 6); g.lineTo(6, Hd - 6); g.stroke(); });
        (x.material as THREE.MeshStandardMaterial).transparent = true; x.rotation.x = -Math.PI / 2; x.position.set(-0.55 + i * 0.16, 0.795, -1.42); x.visible = false; strip.add(x); marks.push(x); }
    }
    // effects: glasses glint while she peers, the slap (burst + coins), three wins (burst, ring, glint), final glint
    const tkt = (c: RickCard) => () => cardPoint(c, [-0.11 * UW, CHIN + 0.33 * UW], 0.06);
    const fx: Fx[] = [
      glint(() => cardPoint(grannyC, [-0.12 * UW, CHIN - 0.55 * UW], 0.08), 184, 0.12, 16),
      glint(tkt(grannyC), 46, 0.14, 18),
      burst(() => [-0.15, 0.85, -1.25], 498, 0.45, 10), debris([-0.15, 0.8, -1.25], 499, { n: 7, color: "#f2c94a", size: 0.045, speed: 1.4 }),
      ...WINS.flatMap((w) => [burst(tkt(grannyC), w, 0.55, 12), ring(tkt(grannyC), w + 1, 0.9, 14, "#fff1b0"), glint(tkt(grannyC), w + 4, 0.16, 18)]),
      ...STARS.map((s, k) => glint(() => [-0.55 + s * 0.16, 0.86, -1.38], STRIP0 + 70 + k * 10, 0.14, 26)),
      glint(() => [1.0, 1.25, -1.85], 985, 0.12, 22),
    ];
    fx.forEach((e) => set.root.add(e.obj));
    return { set, kyleC, grannyC, guardC, cash, strip, marks, fx };
  }, [scene]);
  const act = activeShot(f, parity), cam = camera as THREE.PerspectiveCamera;
  if (act) { const c = camAt(act.s, (f - act.s.start) / FPS); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.position.set(...c.pos); cam.lookAt(...c.look); cam.rotateZ((c.roll * Math.PI) / 180); }
  scene.fog = S.set.fog; scene.background = S.set.bg; scene.environment = envMap(gl); scene.environmentIntensity = 0.55;
  gl.toneMappingExposure = WINS.reduce((m, w) => m * flash(f, w, 0.12), 1) * flash(f, 498, 0.08);
  // set state by story time
  const P = S.set.parts!;
  (P.roll5 as THREE.Mesh).scale.set(...((): [number, number, number] => { const r = f < 340 ? 1 : f < 380 ? lerp(1, 0.3, ease((f - 340) / 40)) : f < 560 ? 0.3 : 0.05; return [r, 1, r]; })());
  P.leftTag.visible = f >= 382 && f < 560;
  const sh = shotAt(f); P.clutter.visible = sh !== 10; S.strip.visible = sh === 10;
  S.marks.forEach((m, i) => (m.visible = f >= STRIP0 + i * 9));
  // the cast: walking figures take their side or front/back walk from the camera's point of view
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const stage = (card: RickCard, a: Actor, lk: Look, facing: number | null) => {
    let po = a.pose;
    if (a.walking && a.heading) {
      const [vx, vz] = a.heading, sx = vx * right.x + vz * right.z, sz = vx * fwd.x + vz * fwd.z;
      po = Math.abs(sx) > Math.abs(sz) * 0.8 ? { ...walkPose(a.phase!, Math.sign(sx)), ...po, turn: Math.sign(sx) } : { ...walkPose(a.phase!, 0), ...po, back: sz > 0, turn: 0 };
    }
    // seen from behind (the over-the-shoulder from back of the counter): the back view, no props
    const toCam = Math.atan2(cam.position.x - a.x, cam.position.z - a.z);
    if (facing !== null && Math.cos(toCam - facing) < -0.2) po = { ...po, back: true, prop: undefined };
    card.place(a.x, a.z, cam.position, a.x < 8); card.autoInk(cam, H); card.draw(lk, po);
  };
  const g = granny(f), k = kyle(f, g.x), gu = guard(f);
  stage(S.kyleC, k, KYLE, 0); stage(S.grannyC, g, GRANNY, null); stage(S.guardC, gu, GUARD, 0);
  // the slapped cash lies on the counter after the slap
  if (f >= 498 && f < 560) { S.cash.draw("money", 4); S.cash.place([-0.15, 0.78, -1.25], cam.position); } else S.cash.mesh.visible = false;
  S.fx.forEach((e) => e.update(f, cam));
  return <primitive object={S.set.root} dispose={null} />;
};

// ---------------- captions: the planned narration, ~3.6 words/s from each shot's start (P115-P118) ----------------
const CAPS: { f: number; text: string }[] = SHOTS.flatMap((s) => s.line ? s.line.split(" ").map((w, i) => ({ f: s.start + 3 + Math.round((i * FPS) / 3.6), text: w })) : []);
const NUNITO = "https://fonts.googleapis.com/css2?family=Nunito:wght@900&display=block";
const Captions: React.FC = () => {
  const [h] = useState(() => delayRender("caption font"));
  useEffect(() => {
    let done = false; const finish = () => { if (!done) { done = true; continueRender(h); } };
    fetch(NUNITO).then((r) => r.text()).then((css) => Promise.all([...css.matchAll(/url\((https:[^)]+\.woff2)\)/g)].map((m) => new FontFace("Nunito", `url(${m[1]})`, { weight: "900" }).load().then((ff) => document.fonts.add(ff))))).catch(() => undefined).finally(finish);
    const to = setTimeout(finish, 8000); return () => clearTimeout(to);
  }, [h]);
  const f = useCurrentFrame(); let text = ""; for (const c of CAPS) if (f >= c.f) text = c.text;
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: H * 0.703, transform: "translateY(-50%)", textAlign: "center", fontFamily: "Nunito, 'Arial Black', sans-serif", fontWeight: 900, fontSize: 78, lineHeight: 1, color: "#ffffff", WebkitTextStroke: "15px #000000", paintOrder: "stroke fill", textShadow: "4px 6px 8px rgba(0,0,0,0.45)", whiteSpace: "nowrap" }}>{text}</div>
    </AbsoluteFill>
  );
};

const LayerCanvas: React.FC<{ parity: number }> = ({ parity }) => {
  const f = useCurrentFrame(), act = activeShot(f, parity);
  return (
    <AbsoluteFill style={{ opacity: parity === 0 ? (act ? 1 : 0) : act ? act.w : 0 }}>
      <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }} camera={{ fov: 50, near: 0.05, far: 400 }}>
        <Layer parity={parity} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
export const RickStore: React.FC = () => (
  <AbsoluteFill style={{ background: "#dfe4ea" }}>
    <LayerCanvas parity={0} />
    <LayerCanvas parity={1} />
    <Captions />
  </AbsoluteFill>
);
// talkMouth is kept for when the voice lands (quoted lines only, P151)
void talkMouth;
