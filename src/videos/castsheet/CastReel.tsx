// Cast reel: Ben and Kit in the PlantStory office (lit 3D set, cast shadows, ink pass, lens blur, grade), 12 poses then
// 12 expressions with the camera pushed in. Hands blend from the last pose to the next with a spring, a small dip
// anticipates every change, blinks hide the expression swaps, idle sway keeps them alive.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, Expr, FrontOpts } from "../bridge/toon";
import { idle, spring, wobble, blinkAt, ease } from "../bridge/life";
import { person, ricksLook } from "../bridge/people";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, GrainEffect, SharpenEffect } from "../bridge/lensblur";
import { Card3D } from "../bridge/card3d";
import { sofa } from "../bridge/sofa";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { applyMood } from "../bridge/moods3d";
import { Office } from "../stories/PlantStory";

const FPS = 30, W = 1080, H = 1920;
type Hand = { x: number; y: number; front?: boolean };
type Hands = { L: Hand; R: Hand };
type Beat = { name: string; expr: Expr; hands?: Partial<Hands>; o?: Partial<FrontOpts> };
const POSES: Beat[] = [
  { name: "Stand", expr: "smile" },
  { name: "Wave", expr: "grin", o: { wave: 0 } },
  { name: "Cheer", expr: "laugh", hands: { L: { x: -62, y: -0.95 }, R: { x: 62, y: -0.95 } } },
  { name: "Point", expr: "stern", hands: { R: { x: 80, y: 0.2 } } },
  { name: "Hands on hips", expr: "smug", hands: { L: { x: -38, y: 0.8 }, R: { x: 38, y: 0.8 } } },
  { name: "Think", expr: "neutral", hands: { R: { x: 12, y: -0.02, front: true } }, o: { look: 0.6 } },
  { name: "Facepalm", expr: "pained", hands: { R: { x: 4, y: -0.45, front: true } } },
  { name: "Shrug", expr: "nervous", hands: { L: { x: -58, y: 0.25 }, R: { x: 58, y: 0.25 } } },
  { name: "Walk", expr: "whistle", o: { mode: "stroll", facing: 0.4 } },
  { name: "Back", expr: "neutral", o: { back: true } },
  { name: "Walk away", expr: "neutral", o: { mode: "stroll", back: true } },
  { name: "Sit", expr: "smile", o: { mode: "sit" } },
  { name: "Shock", expr: "shock", o: { mode: "fall" } },
  { name: "Dizzy", expr: "dazed", o: { tilt: -8, headTilt: -10 } },
];
const EXPRS: [Expr, string][] = [["neutral", "Neutral"], ["smile", "Smile"], ["grin", "Grin"], ["laugh", "Laugh"], ["stern", "Stern"], ["smug", "Smug"],
  ["nervous", "Nervous"], ["shock", "Shock"], ["pained", "Pained"], ["dazed", "Dizzy"], ["whistle", "Whistle"], ["relief", "Relief"]];
const POSE_S = 1.6, EXPR_S = 1.1, T_POSE = POSES.length * POSE_S;
export const REEL_FRAMES = Math.round((T_POSE + EXPRS.length * EXPR_S) * FPS);
const BEN = ricksLook(person(9)), KIT = ricksLook(person(5));   // ricksLook sets the cool white face
const REST: Hands = { L: { x: -49, y: 1.04 }, R: { x: 49, y: 1.04 } };
const SWAPS = [...POSES.map((_, k) => Math.round(k * POSE_S * FPS)), ...EXPRS.map((_, k) => Math.round((T_POSE + k * EXPR_S) * FPS))];
const lerpH = (a: Hand, b: Hand, k: number): Hand => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, front: k > 0.5 ? b.front : a.front });
const handsOf = (b?: Beat): Hands => ({ L: b?.hands?.L ?? REST.L, R: b?.hands?.R ?? REST.R });
const plain = (b?: Beat) => !b?.o?.mode && b?.o?.wave === undefined;   // poses whose hands can blend

/** pose options for one character at reel time t (lag delays the reaction a little: overlap between the two) */
const poseAt = (t: number, f: number, seed: number, lag: number): FrontOpts => {
  const close = t >= T_POSE;
  const i = close ? Math.min(EXPRS.length - 1, Math.floor((t - T_POSE) / EXPR_S)) : Math.floor(t / POSE_S);
  const t0 = close ? T_POSE + i * EXPR_S : i * POSE_S, tt = t - t0 - lag;
  const b: Beat = close ? { name: "", expr: EXPRS[i][0] } : POSES[i], prev = close ? undefined : POSES[i - 1];
  const id = idle(t, seed), laugh = b.expr === "laugh";
  // anticipation: dip just before the change, then a springy settle
  const next = close ? T_POSE + (i + 1) * EXPR_S : (i + 1) * POSE_S, pre = next - t - lag;
  const dip = pre > 0 && pre < 0.12 ? -0.06 * Math.sin((1 - pre / 0.12) * Math.PI / 2) : 0;
  let hands: Partial<Hands> | undefined;
  if (plain(b) && !close) {
    const k = spring(Math.max(0, tt) / 0.4), from = plain(prev) ? handsOf(prev) : REST, to = handsOf(b);
    hands = { L: lerpH(from.L, to.L, k), R: lerpH(from.R, to.R, k) };
  }
  const opts: FrontOpts = {
    mode: "stand", expr: b.expr, seed, look: id.look, tilt: id.tilt + (laugh ? 3 * Math.sin(t * 9) : 0),
    headTilt: id.headTilt + (laugh ? 6 * Math.sin(t * 9) : 0) + wobble(tt, 0, 4, 2.5), squash: id.squash + dip + wobble(tt, 0, 0.05, 4),
    blink: b.expr === "shock" ? 0 : blinkAt(f, seed, SWAPS), hands, ...b.o,
  };
  if (b.o?.wave !== undefined) opts.wave = 0.5 + 0.5 * Math.sin(t * 8);
  if (b.o?.mode === "stroll") opts.phase = (t * 1.1) % 1;
  if (b.o?.tilt !== undefined) { opts.tilt = b.o.tilt * ease(tt / 0.5) + id.tilt; opts.headTilt = (b.o.headTilt ?? 0) * ease(tt / 0.5) + 4 * Math.sin(t * 3); }
  if (b.o?.look !== undefined) opts.look = b.o.look;
  return opts;
};
const labelAt = (t: number) => (t >= T_POSE ? EXPRS[Math.min(EXPRS.length - 1, Math.floor((t - T_POSE) / EXPR_S))][1] : POSES[Math.floor(t / POSE_S)].name);

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const o = useMemo(() => { Card3D.res = 2.4; const of = new Office(); Card3D.res = 1.2;   // 2.4: twice the card pixels for close-ups
    of.wilt(0); of.cal.set(3, 0); of.ana.group.visible = false; of.cleaner.group.visible = false;
    of.ben.lit(0.8); of.kit.lit(0.8);   // keep the painted values bright (reference face luma ~0.93)
    // key from the upper left (matches the painted light, -120 deg) so the cast shadows fall back-right onto the floor and desks
    of.spot.position.set(-2.4, 3.4, 1.8); of.spot.target.position.set(-0.32, 0.5, 0.0); of.spot.angle = 0.7; of.spot.penumbra = 0.6;
    of.spot.shadow.radius = 4; of.spot.shadow.camera.near = 0.5; of.spot.shadow.camera.far = 12;
    of.spot.shadow.camera.layers.enable(NOINK);   // the cards live on the NOINK layer: without this the shadow map skips them
    const chair = sofa({ seats: 1 }); chair.position.set(0.55, 0, -0.35); chair.rotation.y = -0.45; of.root.add(chair);   // soft 3D armchair, no ink
    return of; }, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 20, nearScale: 1.2 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1), grain: new GrainEffect({ amount: 0.012, cellPx: 1.5 }), sharp: new SharpenEffect({ amount: 0.6 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /><primitive object={fx.sharp} dispose={null} /><primitive object={fx.grain} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  // camera: medium two-shot for the poses, a slow push to a chest-up two-shot for the expressions
  const k = ease((t - T_POSE + 0.4) / 0.8), drift = 0.06 * Math.sin(t * 0.4);
  const cpos: [number, number, number] = [-0.32 + drift, 1.2 + 0.18 * k, 5.8 - 2.4 * k], look: [number, number, number] = [-0.32, 0.95 + 0.25 * k, 0.2];
  cam.position.set(...cpos);
  const gap = 0.46 - 0.15 * k;   // they step together for the close two-shot
  o.ben.place(-0.32 - gap, 0.25, cam.position); o.kit.place(-0.32 + gap, 0.25, cam.position);
  o.ben.draw((p) => bodyFront(p, BEN, poseAt(t, f, 9, 0)), 1);
  o.kit.draw((p) => bodyFront(p, KIT, poseAt(t, f, 5, 0.08)), 1);
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 110 }, "normal", "normal", 0);
  o.hemi.intensity *= 0.55;   // less fill so the key light's shadows read
  cam.lookAt(...look); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.set(...look).sub(cam.position).dot(fwd)); fx.lens.cInf = 6; fx.grain.seed = f;
  return (<><primitive object={o.root} dispose={null} />{post}</>);
};

const Label: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "absolute", top: 120, width: "100%", textAlign: "center", fontFamily: "sans-serif", color: "#fff", textShadow: "0 4px 12px rgba(0,0,0,0.6)" }}>
    <div style={{ fontSize: 40, letterSpacing: 6, opacity: 0.85 }}>{t >= T_POSE ? "EXPRESSIONS" : "POSES"}</div>
    <div style={{ fontSize: 110, fontWeight: 800 }}>{labelAt(t)}</div>
  </div>
);

const GL = { antialias: false, stencil: false, toneMappingExposure: 1.12 } as const;
export const CastReel: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#1a1420" }}>
      <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 60 }}>
        <Inner />
      </ThreeCanvas>
      <Label t={f / FPS} />
    </AbsoluteFill>
  );
};
