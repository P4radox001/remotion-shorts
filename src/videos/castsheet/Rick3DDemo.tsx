// Rick3D demo: the new 3D Rick-style character (bridge/rick3d.ts) on a studio floor, as a reference reel:
// turnaround, expressions, frozen-hold acting (two characters), side walk, front walk, gestures + a startle.
// Numbers come from D:\Ricks Clips\study\anatomy_report.md and motion_report.md.
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { Rick3D, Pose, Face, V3, walkPose, blink3, reach, GEST } from "../bridge/rick3d";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { NOINK } from "../bridge/ink";

const W = 1080, H = 1920, FPS = 30;
export const RICK3D_FRAMES = 1020;
const SEC: [number, string][] = [[0, "TURNAROUND"], [150, "EXPRESSIONS"], [330, "HOLD + ACTING BEATS"], [480, "SIDE WALK"], [660, "FRONT WALK"], [810, "GESTURES"]];
const secAt = (f: number) => { let i = 0; SEC.forEach(([s], k) => { if (f >= s) i = k; }); return i; };
const FACES: Face[] = ["deadpan", "dots", "smug", "shock", "worried", "closed", "happy", "grin", "gritted", "frown", "talk", "angry"];
const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * c * (c * (6 * c - 15) + 10); };
const lerp3 = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const LIGHT = new THREE.Vector3(-0.55, 0.8, 0.6);

const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera } = useThree();
  const S = useMemo(() => {
    const root = new THREE.Group();
    const man = new Rick3D({ top: "#c8282a", topStyle: "zip", hair: "#2a1a1c", hairStyle: "short" });
    const woman = new Rick3D({ top: "#2f8a84", topStyle: "vest", accent: "#dfe8e4", buttons: 4, hair: "#6a3f2a", hairStyle: "bun", glasses: "cat" });
    root.add(man.root, woman.root);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: "#d9cdb8" })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; root.add(floor);
    const tiles = new THREE.GridHelper(60, 40, "#b9ab94", "#b9ab94"); tiles.position.y = 0.002; tiles.layers.set(NOINK); root.add(tiles);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 20), new THREE.MeshLambertMaterial({ color: "#8fb0d6" })); wall.position.set(0, 10, -9); wall.receiveShadow = true; root.add(wall);
    const hemi = new THREE.HemisphereLight("#dfe6f6", "#8a7a6a", 1.5); root.add(hemi);
    const sun = new THREE.DirectionalLight("#fff1dc", 2.4); sun.position.copy(LIGHT).multiplyScalar(12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 1; sc.far = 40; sun.shadow.bias = -0.0005; sc.layers.enable(NOINK);
    root.add(sun, sun.target);
    return { root, man, woman, sun };
  }, []);
  const fx = useMemo(() => ({ tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1) }), []);
  const post = useMemo(() => (<EffectComposer multisampling={4}><primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /></EffectComposer>), [fx]);

  const { man, woman } = S, c = man, cam = camera as THREE.PerspectiveCamera;
  const sec = secAt(f), f0 = SEC[sec][0], lf = f - f0;
  woman.root.visible = sec === 2;
  let camPos: V3 = [0, 1.1, 4], look: V3 = [0, 0.9, 0];
  const swaps: number[] = [];
  switch (sec) {
    case 0: {   // turntable: one full turn, hand on hip, deadpan
      man.set({ x: 0, z: 0, yaw: (lf / 150) * Math.PI * 2, hand: { R: GEST.hip(c, 1) }, head: { roll: 0.06 }, lean: 0.05, face: "deadpan", blink: blink3(f, 3) }, LIGHT);
      camPos = lerp3([0, 1.0, 4.2], [0, 1.0, 3.7], ease(lf / 150)); look = [0, 0.82, 0]; break;
    }
    case 1: {   // expressions: a new face every 15 f, swaps hidden under a blink; small head beats
      const k = Math.min(FACES.length - 1, Math.floor(lf / 15)); for (let i = 1; i < FACES.length; i++) swaps.push(f0 + i * 15);
      man.set({ x: 0, z: 0, yaw: 0, face: FACES[k], blink: blink3(f, 7, swaps), head: { roll: 0.08 * Math.sin(k * 1.7), yaw: 0.15 * Math.sin(k * 2.3) }, hand: { R: k % 3 === 0 ? GEST.raise(c, 1) : null } }, LIGHT);
      camPos = lerp3([0.15, 1.25, 1.35], [0.1, 1.25, 1.15], ease(lf / 180)); look = [0, 1.18, 0]; break;
    }
    case 2: {   // two characters, frozen holds; on each beat the head snaps to a new tilt (3-4 f), one hand busy
      const beats = [f0 + 10, f0 + 55, f0 + 100];
      const b = beats.filter((x) => f >= x).length;
      const tilt = (seed: number) => [0, 0.12, -0.1, 0.16][b] * seed;
      const snap = (x: number) => ease((f - x) / 4);
      const kb = b > 0 ? snap(beats[b - 1]) : 1, prevTilt = (seed: number) => [0, 0, 0.12, -0.1][b] * seed;
      man.set({ x: 0.42, z: 0, yaw: -0.35, face: b >= 2 ? "smug" : "deadpan", blink: blink3(f, 5, beats), lean: -0.05, head: { roll: prevTilt(1) + (tilt(1) - prevTilt(1)) * kb, yaw: -0.2 }, hand: { L: b >= 1 ? GEST.hip(c, -1) : null } }, LIGHT);
      woman.set({ x: -0.42, z: 0.05, yaw: 0.35, face: b >= 1 ? "talk" : "deadpan", blink: blink3(f, 11, beats), lean: 0.04, head: { roll: -prevTilt(0.8) - (tilt(0.8) - prevTilt(0.8)) * kb, yaw: 0.25 },
        hand: { R: b >= 1 ? lerp3(woman.restHand(1).toArray() as V3, GEST.point(woman, 1), Math.min(1, reach(f, beats[0], 5))) : null } }, LIGHT);
      camPos = lerp3([0, 1.05, 3.3], [0, 1.05, 2.9], ease(lf / 150)); look = [0, 0.95, 0]; break;
    }
    case 3: {   // side walk across the floor (10.5 f per step), camera tracks
      const steps = lf / 10.5, x = -3.2 + steps * 1.1 * c.W, ph = (steps / 2) % 1;
      man.set({ x, z: 0, yaw: Math.PI / 2, face: "deadpan", blink: blink3(f, 9), ...walkPose(c, ph) }, LIGHT);
      camPos = [x * 0.7, 1.0, 4.0]; look = [x * 0.85, 0.85, 0]; break;
    }
    case 4: {   // front walk toward the camera (12 f per step), camera backs off a little
      const steps = lf / 12, z = -6.2 + steps * 1.1 * c.W, ph = (steps / 2) % 1;
      man.set({ x: 0, z, yaw: 0, face: "dots", blink: blink3(f, 13), ...walkPose(c, ph), look: [0, 0] }, LIGHT);
      camPos = [0.3, 1.1, z + 4.2 - 0.3 * ease(lf / 150)]; look = [0, 0.9, z]; break;
    }
    case 5: {   // gestures, 30 f each: reach in 5 f with a small overshoot, then hold; ends on a startle
      const G: [keyof typeof GEST | "startle", number, Face][] = [["hip", 1, "smug"], ["point", 1, "deadpan"], ["raise", 1, "talk"], ["holdUp", 1, "happy"], ["reach", 1, "dots"], ["shrug", 0, "frown"], ["chin", 1, "deadpan"], ["startle", 0, "shock"]];
      const k = Math.min(G.length - 1, Math.floor(lf / 26)), gf = f0 + k * 26, [name, side, face] = G[k];
      for (let i = 1; i < G.length; i++) swaps.push(f0 + i * 26);
      const w = Math.min(1.08, reach(f, gf, 5));
      const to = (s: number, n: keyof typeof GEST) => lerp3(c.restHand(s).toArray() as V3, GEST[n](c, s), w);
      let pose: Pose = { x: 0, z: 0, yaw: -0.25, face, blink: blink3(f, 17, swaps) };
      if (name === "shrug") pose = { ...pose, hand: { L: to(-1, "shrug"), R: to(1, "shrug") }, head: { roll: 0.12 * w } };
      else if (name === "startle") {   // face snaps in 1 f, head back ~15 deg over 3 f, body recoils
        const k3 = ease((f - gf) / 3), rec = ease((f - gf) / 8);
        pose = { ...pose, head: { pitch: 0.26 * k3, roll: -0.05 }, tip: -0.12 * rec, bob: 0.04 * rec, hand: { L: lerp3(c.restHand(-1).toArray() as V3, GEST.behindHead(c, -1), rec * 0.5), R: lerp3(c.restHand(1).toArray() as V3, GEST.shrug(c, 1), rec) } };
      } else pose = { ...pose, hand: side > 0 ? { R: to(1, name), L: name === "point" ? GEST.hip(c, -1) : null } : {}, head: { roll: 0.08, yaw: name === "point" ? 0.35 : 0 } };
      man.set(pose, LIGHT);
      camPos = lerp3([0.4, 1.05, 3.0], [0.3, 1.1, 2.5], ease(lf / 210)); look = [0, 0.95, 0]; break;
    }
  }
  cam.layers.enable(NOINK);   // the character lives on NOINK (own outline); no InkPass here to draw that layer
  cam.position.set(...camPos); cam.lookAt(...look);
  return (<><primitive object={S.root} dispose={null} />{post}</>);
};

const Labels: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H);
    g.font = "900 64px sans-serif"; g.textAlign = "center"; g.lineWidth = 12; g.strokeStyle = "#241726"; g.fillStyle = "#fff";
    const s = SEC[secAt(f)][1]; g.strokeText(s, W / 2, 140); g.fillText(s, W / 2, 140);
    if (secAt(f) === 1) { const k = Math.min(FACES.length - 1, Math.floor((f - 150) / 15)); g.font = "800 52px sans-serif"; g.strokeText(FACES[k], W / 2, 1760); g.fillText(FACES[k], W / 2, 1760); }
  }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

export const Rick3DDemo: React.FC = () => (
  <AbsoluteFill style={{ background: "#8fb0d6" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: false, stencil: false, toneMappingExposure: 1.0 }} camera={{ fov: 40, near: 0.05, far: 100 }}>
      <Inner />
    </ThreeCanvas>
    <Labels />
  </AbsoluteFill>
);
