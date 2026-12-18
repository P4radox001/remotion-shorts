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
import { RickCard, Look, Pose, blink4, idle, propHands, shakeAt, GEST, restHand, walkPose, WALK_STRIDE, SU, shadowFor } from "../bridge/rick2d";
import { buildStore, buildFort } from "../bridge/rickset";
import { Fx, glint, dust, debris, sparks, burst, ring, flash, PropCard, cardPoint, RICK_DIMS } from "../bridge/rickfx";

const W = 1080, H = 1920;
type V3 = [number, number, number];
/** a camera key: position, look-at, vertical fov, roll (deg) at time t (s from the shot start) */
type Key = { t: number; pos: V3; look: V3; fov?: number; roll?: number };
type Shot = { set: "fort" | "store"; start: number; len: number; keys: Key[] };
const MIX = 6;   // dissolve length in frames (P038)
const FPS = 30;

// --- shot list (frames at 30 fps); each shot runs MIX/2 frames into its neighbours so the dissolve mixes two moving pictures
const X = 225;   // the store shots start after the two exterior shots
const DROP = 182;   // the worker drops the box (exterior)
const HIT = X + 415;   // the terminal shows WINNER! and the cashier startles
const SHOTS: Shot[] = [
  // E1. sunlit exterior, low in the grass: crane up + push toward the fort while the worker crosses the path
  { set: "fort", start: 0, len: 120, keys: [
    { t: 0, pos: [2.6, 0.5, 7.4], look: [0.4, 1.7, -4.0], fov: 52, roll: 1.5 },
    { t: 1.4, pos: [2.0, 0.85, 6.2], look: [0.2, 1.55, -3.0], fov: 52, roll: 0.5 },
    { t: 2.8, pos: [1.6, 1.15, 5.3], look: [0.0, 1.35, -2.0], fov: 51, roll: -0.5 },
    { t: 4.0, pos: [1.45, 1.25, 5.0], look: [-0.05, 1.3, -1.8], fov: 51, roll: -0.8 } ] },
  // E2. medium two-shot: the boss points at the fort, the worker holds the box; push-in with a drift left
  { set: "fort", start: 120, len: 105, keys: [
    { t: 0, pos: [-1.9, 1.32, 3.9], look: [0.15, 1.25, -0.8], fov: 50, roll: -1.5 },
    { t: 1.2, pos: [-1.55, 1.38, 3.3], look: [0.2, 1.3, -0.75], fov: 50, roll: -0.4 },
    { t: 2.4, pos: [-1.3, 1.42, 2.95], look: [0.22, 1.32, -0.7], fov: 50, roll: 0.5 },
    { t: 3.5, pos: [-1.22, 1.43, 2.85], look: [0.23, 1.32, -0.7], fov: 50, roll: 0.7 } ] },
  // 1. medium-wide on the cashier behind the counter, the customer in the foreground: slow push-in with a drift right
  { set: "store", start: X + 0, len: 135, keys: [
    { t: 0, pos: [1.25, 1.42, 2.6], look: [0.05, 1.22, -2.0], fov: 52, roll: -1.2 },
    { t: 1.3, pos: [1.05, 1.45, 2.15], look: [0.12, 1.24, -2.0], fov: 52, roll: 0 },
    { t: 2.6, pos: [0.85, 1.47, 1.75], look: [0.18, 1.25, -2.05], fov: 51, roll: 0.8 },
    { t: 4.5, pos: [0.72, 1.48, 1.5], look: [0.22, 1.26, -2.1], fov: 51, roll: 1.2 } ] },
  // 2. medium close on the customer with the ticket (head ~28 -> 34 % of the width): push-in + tilt up a touch
  { set: "store", start: X + 135, len: 105, keys: [
    { t: 0, pos: [0.75, 1.36, 3.25], look: [-0.55, 1.2, -0.75], fov: 48, roll: 1.5 },
    { t: 1.1, pos: [0.5, 1.4, 2.85], look: [-0.58, 1.25, -0.75], fov: 48, roll: 0.3 },
    { t: 2.2, pos: [0.36, 1.43, 2.62], look: [-0.6, 1.29, -0.75], fov: 48, roll: -0.6 },
    { t: 3.5, pos: [0.32, 1.44, 2.55], look: [-0.6, 1.3, -0.75], fov: 48, roll: -0.8 } ] },
  // 3. a long take (P042): down from the LOTTERY header, across to the winners wall, push on the guard, then a fast
  //    pull-out to the whole store (pull-outs are short and fast, P051)
  { set: "store", start: X + 240, len: 165, keys: [
    { t: 0, pos: [0.9, 2.35, 0.2], look: [0.2, 2.25, -4.4], fov: 50, roll: 0 },
    { t: 1.2, pos: [0.2, 1.75, 0.6], look: [-0.7, 1.55, -3.8], fov: 50, roll: -2 },
    { t: 2.2, pos: [-0.5, 1.55, 1.0], look: [-2.1, 1.35, -2.8], fov: 50, roll: -2.5 },
    { t: 3.4, pos: [-0.9, 1.5, 0.6], look: [-2.3, 1.3, -2.6], fov: 50, roll: -1.5 },
    { t: 4.1, pos: [0.6, 1.95, 4.3], look: [-0.2, 1.15, -2.0], fov: 54, roll: 1.5 },
    { t: 5.5, pos: [0.5, 1.92, 4.05], look: [-0.2, 1.15, -2.0], fov: 54, roll: 1.8 } ] },
  // 4. crash-in on the cashier as he startles (fast push-in, P034), then a creep; ends near 35 % head width
  { set: "store", start: X + 405, len: 105, keys: [
    { t: 0, pos: [1.0, 1.46, 2.3], look: [0.45, 1.28, -2.2], fov: 50, roll: 0.6 },
    { t: 0.55, pos: [0.75, 1.5, 0.95], look: [0.55, 1.33, -2.25], fov: 50, roll: -1.8 },
    { t: 3.5, pos: [0.7, 1.5, 0.78], look: [0.56, 1.34, -2.25], fov: 50, roll: -2.2 } ] },
];export const RICKSCENE_FRAMES = X + 510;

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
const BOSS: Look = { top: "#8c3b4a", topStyle: "vest", accent: "#efe6d4", buttons: 3, hat: { kind: "bowler", color: "#2b2a30" }, mustache: "#3a2418", seed: 24 };
const WORKER: Look = { top: "#d9a441", topStyle: "zip", hat: { kind: "flatcap", color: "#6a5a4a", accent: "#4a3e34" }, hair: "#3a2a22", seed: 22 };
const GUARD: Look = { top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1c1c22" }, mustache: "#3a2418", hair: "#5a3422", seed: 21 };

const Layer: React.FC<{ parity: number }> = ({ parity }) => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const set = buildStore(), fort = buildFort();
    const kyle = new RickCard(1.6), cust = new RickCard(1.6), guard = new RickCard(1);
    set.root.add(kyle.group, cust.group, guard.group);
    // outside, in the sun, the figures cast their shadows (P178)
    const boss = new RickCard(1.6).setShadow(shadowFor("sun")), worker = new RickCard(1.6).setShadow(shadowFor("sun"));
    fort.root.add(boss.group, worker.group);
    const root = new THREE.Group(); root.add(set.root, fort.root);
    // effects (research D5), every one tied to a story moment
    const box = new PropCard(); fort.root.add(box.mesh);
    const { W: UW, CHIN } = RICK_DIMS, boxHand = CHIN + 0.72 * UW;
    const boxAt = (): [number, number, number] => cardPoint(worker, [0, boxHand], 0.02);
    const landAt = (): [number, number, number] => { const p = boxAt(); return [p[0], 0.1 * UW * SU, p[2]]; };
    const fxOut: Fx[] = [burst(() => { const p = landAt(); return [p[0], 0.25, p[2] + 0.05]; }, DROP + 4, 0.75), dust([0.23, 0.02, 0.25], DROP + 6, { size: 0.55 }), debris([0.23, 0.05, 0.3], DROP + 6, { n: 8, color: "#d4b07a" })];
    const tk = (dx: number, dy: number) => () => cardPoint(cust, [0.19 * UW + dx * UW, CHIN + 0.32 * UW + dy * UW], 0.06);
    const termScreen = (): [number, number, number] => [1.1, 1.41, -1.3];
    const fxIn: Fx[] = [glint(tk(0.1, -0.12), X + 150, 0.16), glint(tk(-0.08, 0.1), X + 172, 0.12), glint(tk(0.12, 0.14), X + 200, 0.14),
      burst(termScreen, HIT, 0.85), ring(termScreen, HIT + 1, 1.4, 15, "#fff1b0"), sparks([1.1, 1.41, -1.25], HIT + 2, { n: 18 })];
    fxOut.forEach((e) => fort.root.add(e.obj)); fxIn.forEach((e) => set.root.add(e.obj));
    return { root, set, fort, kyle, cust, guard, boss, worker, box, boxAt, landAt, fx: [...fxOut, ...fxIn] };
  }, [scene]);
  const act = activeShot(f, parity);
  const cam = camera as THREE.PerspectiveCamera;
  if (act) {
    const t = (f - act.s.start) / FPS, c = camAt(act.s, t);
    cam.fov = c.fov; cam.updateProjectionMatrix();
    cam.position.set(...c.pos); cam.lookAt(...c.look); cam.rotateZ((c.roll * Math.PI) / 180);
  }
  const shot = act?.i ?? 0, lf = act ? f - act.s.start : 0, out = act?.s.set === "fort";
  S.fort.root.visible = out; S.set.root.visible = !out;
  S.fx.forEach((e) => e.update(f, cam));
  gl.toneMappingExposure = flash(f, HIT) * flash(f, DROP + 4, 0.12);   // brightness steps at the impacts (P159)
  // the terminal flips to WINNER! in one frame at the hit, its glow grows over ~13 f (P107)
  const P = S.set.parts!; P.tscrWin.visible = f >= HIT; P.tscr.visible = f < HIT; P.tGlow.visible = f >= HIT;
  if (f >= HIT) { const k = Math.min(1, (f - HIT) / 13); P.tGlow.scale.setScalar(0.4 + 0.9 * k); }
  const kit = out ? S.fort : S.set; scene.fog = kit.fog; scene.background = kit.bg;
  // poses: near-static holds with a slight sway between actions (P081)
  const add = (p: Pose, seed: number): Pose => { const i = idle(f, seed); return { ...p, headTilt: (p.headTilt ?? 0) + i.headTilt, lean: (p.lean ?? 0) + i.lean, bob: (p.bob ?? 0) + i.bob }; };
  let kp: Pose = { face: "deadpan", turn: -0.2, blink: blink4(f, 11) };
  if (shot === 5) {   // the startle: ring eyes and arms up in 2 f on the hit, trembling with shake lines (P090, P093)
    const hit = HIT - (X + 405), after = lf - hit;
    if (after >= 0) {
      const up = Math.min(1, after / 2), k = after < 45 ? 1 : Math.max(0, 1 - (after - 45) / 30);
      kp = { face: "shock", turn: -0.1, blink: 0, sweat: true, handL: lerpP(restHand(-1, 0.2), GEST.raise(-1), up), handR: lerpP(restHand(1, 0.2), GEST.raise(1), up), jitter: k > 0 ? shakeAt(f, k) : undefined, shakeLines: after > 2 && after < 50 };
    }
  }
  const custFace: Pose["face"] = shot === 3 ? (lf > 40 ? "grin" : "happy") : shot >= 4 ? "grin" : "smug";
  const cp: Pose = { face: custFace, turn: 0.55, blink: blink4(f, 31), prop: { kind: "ticket", hand: 1 }, ...propHands("ticket", 1) };
  const gp: Pose = { face: "deadpan", turn: 0.35, blink: blink4(f, 21) };
  const m = S.set.marks;
  S.kyle.place(m.kyle.x, m.kyle.z, cam.position); S.kyle.autoInk(cam, H); S.kyle.draw(KYLE, kp.jitter ? kp : add(kp, 3));
  S.cust.place(m.customer.x, m.customer.z, cam.position); S.cust.autoInk(cam, H); S.cust.draw(CUSTOMER, add(cp, 5));
  S.guard.place(m.guard.x, m.guard.z, cam.position); S.guard.autoInk(cam, H); S.guard.draw(GUARD, add(gp, 9));
  // exterior: the worker walks across the path (10.5 f per step, planted feet) and stops by the boss holding a box
  const steps = Math.min(f / 10.5, 7), wx = -3.6 + steps * 2 * WALK_STRIDE * SU, walking = f / 10.5 < 7;
  const dropped = f >= DROP, wk: Pose = walking ? { ...walkPose(steps / 2, 1), face: "deadpan", blink: blink4(f, 41) }
    : dropped ? { face: "shock", turn: -0.45, blink: 0, sweat: true, handL: lerpP(propHands("box").handL!, GEST.raise(-1), Math.min(1, (f - DROP) / 3)), handR: lerpP(propHands("box").handR!, GEST.raise(1), Math.min(1, (f - DROP) / 3)) }
    : add({ face: f > 160 ? "frown" : "deadpan", turn: -0.45, blink: blink4(f, 41) }, 13);
  if (!dropped) Object.assign(wk, { prop: { kind: "box", hand: 0 }, ...propHands("box") });
  // the boss: points, then after the crash his face fills purple from the chin up (P155) and he trembles (P093)
  const mad = f - (DROP + 8), bp0: Pose = { face: mad >= 0 ? "angry" : f > 130 ? "smug" : "deadpan", turn: 0.4, blink: blink4(f, 43), handR: f > 128 && mad < 0 ? GEST.point(1) : null, handL: GEST.hip(-1) };
  const bp: Pose = mad >= 0 ? { ...bp0, tint: { kind: "anger", k: Math.min(1, mad / 6) }, jitter: mad > 6 ? shakeAt(f, 0.8) : undefined, handR: GEST.hip(1) } : add(bp0, 17);
  // the dropped box: falls in 4 frames (P082), lands tilted and stays
  if (out && dropped) { const k = Math.min(1, (f - DROP) / 4) ** 2, a = S.boxAt(), b = S.landAt(); S.box.draw("box", f - DROP >= 4 ? 7 : 0); S.box.place([a[0], a[1] + (b[1] - a[1]) * k, a[2]], cam.position); } else S.box.mesh.visible = false;
  S.boss.place(S.fort.marks.boss.x, S.fort.marks.boss.z, cam.position); S.boss.autoInk(cam, H); S.boss.draw(BOSS, bp);
  S.worker.place(walking ? wx : wx, S.fort.marks.worker.z, cam.position); S.worker.autoInk(cam, H); S.worker.draw(WORKER, wk);
  return <primitive object={S.root} dispose={null} />;
};
const lerpP = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// captions: one or two words, bold white with a dark outline, a fixed slot at 70 % height, swapped instantly (P115-P118)
const WORDS0: [number, string][] = [[2, "Kyle"], [14, "sells"], [24, "tickets"], [38, "all"], [46, "day."], [70, "Same"], [82, "counter,"], [100, "same"], [110, "faces."],
  [140, "Then"], [150, "this"], [160, "guy"], [172, "shows"], [184, "up"], [196, "with"], [206, "a"], [214, "ticket."],
  [244, "The"], [252, "whole"], [264, "store"], [278, "goes"], [290, "quiet."], [320, "Even"], [334, "the"], [342, "guard"], [356, "stops."], [380, "Because"],
  [410, "that"], [420, "ticket"], [434, "is"], [444, "a"], [452, "winner."]];
const WORDS: [number, string][] = [[2, "Every"], [12, "morning,"], [30, "the"], [38, "boss"], [50, "counts"], [62, "his"], [70, "crates."], [96, "Today"], [108, "one"], [116, "is"],
  [126, "missing."], [150, "So"], [158, "he"], [166, "blames"], [180, "the"], [188, "new"], [196, "guy."], ...WORDS0.map(([t, w]): [number, string] => [t + X, w])];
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
      <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.0 }} camera={{ fov: 50, near: 0.05, far: 400 }}>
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
