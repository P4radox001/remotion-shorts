// RickScene: the Rick-style figures in a dense, lit store set, shot with the channel's camera grammar (research D2):
// - the frame is never locked off; moves come in ~1 s phases chained without pauses (P032), compound zoom + drift
//   (P033), eased in and out with an S-curve (P035), slowing in the last fifth of the shot (P036)
// - push-in is the default (P031, median net scale 1.18-1.22); pull-outs are shorter and faster (P051)
// - a small roll rides on the moves (median range 2.7 deg, P053)
// - joins are ~6-frame straight-line cross-dissolves between two moving pictures (P038, P039, P043)
// - heads about a fifth to a quarter of the frame width (P075), attention centre at ~45 % height (P028), the caption
//   at 70 % (P145), deep staging with foreground, middle ground and background (P049)
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { RickCard, Look, Pose, blink4, idle, propHands, shakeAt, GEST, restHand } from "../bridge/rick2d";
import { buildStore } from "../bridge/rickset";

const W = 1080, H = 1920;
type V3 = [number, number, number];
/** a camera key: position, look-at, vertical fov, roll (deg) at time t (s from the shot start) */
type Key = { t: number; pos: V3; look: V3; fov?: number; roll?: number };
type Shot = { start: number; len: number; keys: Key[] };
const MIX = 6;   // dissolve length in frames (P038)
const FPS = 30;

// --- shot list (frames at 30 fps); each shot runs MIX/2 frames into its neighbours so the dissolve mixes two moving pictures
const SHOTS: Shot[] = [
  // 1. medium-wide on the cashier behind the counter, the customer in the foreground: slow push-in with a drift right
  { start: 0, len: 135, keys: [
    { t: 0, pos: [1.25, 1.42, 2.6], look: [0.05, 1.22, -2.0], fov: 52, roll: -1.2 },
    { t: 1.3, pos: [1.05, 1.45, 2.15], look: [0.12, 1.24, -2.0], fov: 52, roll: 0 },
    { t: 2.6, pos: [0.85, 1.47, 1.75], look: [0.18, 1.25, -2.05], fov: 51, roll: 0.8 },
    { t: 4.5, pos: [0.72, 1.48, 1.5], look: [0.22, 1.26, -2.1], fov: 51, roll: 1.2 } ] },
  // 2. close-medium on the customer with the ticket: push-in + tilt up a touch
  { start: 135, len: 105, keys: [
    { t: 0, pos: [0.55, 1.35, 1.85], look: [-0.55, 1.2, -0.75], fov: 48, roll: 1.5 },
    { t: 1.1, pos: [0.38, 1.4, 1.45], look: [-0.58, 1.26, -0.75], fov: 48, roll: 0.3 },
    { t: 2.2, pos: [0.28, 1.43, 1.22], look: [-0.6, 1.3, -0.75], fov: 48, roll: -0.6 },
    { t: 3.5, pos: [0.24, 1.44, 1.12], look: [-0.6, 1.31, -0.75], fov: 48, roll: -0.8 } ] },
  // 3. a long take (P042): down from the LOTTERY header, across to the winners wall, push on the guard, then a fast
  //    pull-out to the whole store (pull-outs are short and fast, P051)
  { start: 240, len: 165, keys: [
    { t: 0, pos: [0.9, 2.35, 0.2], look: [0.2, 2.25, -4.4], fov: 50, roll: 0 },
    { t: 1.2, pos: [0.2, 1.75, 0.6], look: [-0.7, 1.55, -3.8], fov: 50, roll: -2 },
    { t: 2.2, pos: [-0.6, 1.55, 0.7], look: [-2.1, 1.35, -2.8], fov: 50, roll: -2.5 },
    { t: 3.4, pos: [-1.05, 1.5, 0.05], look: [-2.3, 1.3, -2.6], fov: 50, roll: -1.5 },
    { t: 4.1, pos: [0.6, 1.95, 4.3], look: [-0.2, 1.15, -2.0], fov: 54, roll: 1.5 },
    { t: 5.5, pos: [0.5, 1.92, 4.05], look: [-0.2, 1.15, -2.0], fov: 54, roll: 1.8 } ] },
  // 4. crash-in on the cashier as he startles (fast push-in, P034), then a creep
  { start: 405, len: 105, keys: [
    { t: 0, pos: [0.85, 1.46, 1.55], look: [0.25, 1.28, -2.2], fov: 50, roll: 0.6 },
    { t: 0.55, pos: [0.5, 1.5, 0.25], look: [0.33, 1.33, -2.25], fov: 50, roll: -1.8 },
    { t: 3.5, pos: [0.46, 1.5, 0.08], look: [0.34, 1.34, -2.25], fov: 50, roll: -2.2 } ] },
];
export const RICKSCENE_FRAMES = 510;

// S-curve with a little residual speed at the joints, so chained phases flow (P032 + P035)
const sc = (x: number) => { const c = Math.max(0, Math.min(1, x)); return 0.8 * c * c * (3 - 2 * c) + 0.2 * c; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const camAt = (s: Shot, t: number) => {
  const k = s.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1].t) i++;
  const a = k[i], b = k[i + 1], u = sc((t - a.t) / (b.t - a.t));
  return { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov ?? 50, b.fov ?? 50, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) };
};
/** shots of one layer (parity) and their visibility weight: a straight-line ramp over MIX frames centred on each join */
const activeShot = (f: number, parity: number) => {
  for (let i = parity; i < SHOTS.length; i += 2) {
    const s = SHOTS[i], a = s.start - MIX / 2, b = s.start + s.len + MIX / 2;
    if (f >= a && f < b) {
      const wIn = i === 0 ? 1 : Math.min(1, (f - a) / MIX), wOut = i === SHOTS.length - 1 ? 1 : Math.min(1, (b - f) / MIX);
      return { i, s, w: Math.max(0, Math.min(wIn, wOut)) };
    }
  }
  return null;
};

// cast: told apart by headwear/hair + one garment colour (P063)
const KYLE: Look = { top: "#d8302c", topStyle: "shirt", badge: "#f4f1ea", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle" };
const CUSTOMER: Look = { top: "#2f8a5a", topStyle: "zip", hat: { kind: "cap", color: "#f2b33d", accent: "#d9902a" }, hair: "#4a2e1e", seed: 31 };
const GUARD: Look = { top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1c1c22" }, mustache: "#3a2418", hair: "#5a3422", seed: 21 };

const Layer: React.FC<{ parity: number }> = ({ parity }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const S = useMemo(() => {
    const set = buildStore(scene);
    const kyle = new RickCard(1.6), cust = new RickCard(1.6), guard = new RickCard(1);
    set.root.add(kyle.group, cust.group, guard.group);
    return { set, kyle, cust, guard };
  }, [scene]);
  const act = activeShot(f, parity);
  const cam = camera as THREE.PerspectiveCamera;
  if (act) {
    const t = (f - act.s.start) / FPS, c = camAt(act.s, t);
    cam.fov = c.fov; cam.updateProjectionMatrix();
    cam.position.set(...c.pos); cam.lookAt(...c.look); cam.rotateZ((c.roll * Math.PI) / 180);
  }
  const shot = act?.i ?? 0, lf = act ? f - act.s.start : 0;
  // poses: near-static holds with a slight sway between actions (P081)
  const add = (p: Pose, seed: number): Pose => { const i = idle(f, seed); return { ...p, headTilt: (p.headTilt ?? 0) + i.headTilt, lean: (p.lean ?? 0) + i.lean, bob: (p.bob ?? 0) + i.bob }; };
  let kp: Pose = { face: "deadpan", turn: -0.2, blink: blink4(f, 11) };
  if (shot === 3) {   // the startle: ring eyes and arms up in 2 f on the hit, trembling with shake lines (P090, P093)
    const hit = 10, after = lf - hit;
    if (after >= 0) {
      const up = Math.min(1, after / 2), k = after < 45 ? 1 : Math.max(0, 1 - (after - 45) / 30);
      kp = { face: "shock", turn: -0.1, blink: 0, sweat: true, handL: lerpP(restHand(-1, 0.2), GEST.raise(-1), up), handR: lerpP(restHand(1, 0.2), GEST.raise(1), up), jitter: k > 0 ? shakeAt(f, k) : undefined, shakeLines: after > 2 && after < 50 };
    }
  }
  const custFace: Pose["face"] = shot === 1 ? (lf > 40 ? "grin" : "happy") : shot >= 2 ? "grin" : "smug";
  const cp: Pose = { face: custFace, turn: 0.55, blink: blink4(f, 31), prop: { kind: "ticket", hand: 1 }, ...propHands("ticket", 1) };
  const gp: Pose = { face: "deadpan", turn: 0.35, blink: blink4(f, 21) };
  const m = S.set.marks;
  S.kyle.place(m.kyle.x, m.kyle.z, cam.position); S.kyle.autoInk(cam, H); S.kyle.draw(KYLE, kp.jitter ? kp : add(kp, 3));
  S.cust.place(m.customer.x, m.customer.z, cam.position); S.cust.autoInk(cam, H); S.cust.draw(CUSTOMER, add(cp, 5));
  S.guard.place(m.guard.x, m.guard.z, cam.position); S.guard.autoInk(cam, H); S.guard.draw(GUARD, add(gp, 9));
  return <primitive object={S.set.root} dispose={null} />;
};
const lerpP = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// captions: one or two words, bold white with a dark outline, a fixed slot at 70 % height, swapped instantly (P115-P118)
const WORDS: [number, string][] = [[2, "Kyle"], [14, "sells"], [24, "tickets"], [38, "all"], [46, "day."], [70, "Same"], [82, "counter,"], [100, "same"], [110, "faces."],
  [140, "Then"], [150, "this"], [160, "guy"], [172, "shows"], [184, "up"], [196, "with"], [206, "a"], [214, "ticket."],
  [244, "The"], [252, "whole"], [264, "store"], [278, "goes"], [290, "quiet."], [320, "Even"], [334, "the"], [342, "guard"], [356, "stops."], [380, "Because"],
  [410, "that"], [420, "ticket"], [434, "is"], [444, "a"], [452, "winner."]];
const Captions: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H);
    let w = ""; for (const [t, s] of WORDS) if (f >= t) w = s;
    g.font = '900 92px "Arial Black", Impact, sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.lineWidth = 18; g.strokeStyle = "#16121a"; g.strokeText(w, W / 2, H * 0.703); g.fillStyle = "#ffffff"; g.fillText(w, W / 2, H * 0.703);
  }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};

const LayerCanvas: React.FC<{ parity: number }> = ({ parity }) => {
  const f = useCurrentFrame(), act = activeShot(f, parity);
  const op = parity === 0 ? (act ? 1 : 0) : act ? act.w : 0;   // the even layer sits underneath at full strength
  return (
    <AbsoluteFill style={{ opacity: op }}>
      <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }} camera={{ fov: 50, near: 0.05, far: 60 }}>
        <Layer parity={parity} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};

export const RickScene: React.FC = () => (
  <AbsoluteFill style={{ background: "#dfe4ea" }}>
    <LayerCanvas parity={0} />
    <LayerCanvas parity={1} />
    <Captions />
  </AbsoluteFill>
);
