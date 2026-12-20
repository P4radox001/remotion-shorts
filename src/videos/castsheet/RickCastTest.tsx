// RickCastTest: our own four characters (rickCast.ts) in the sunlit outdoor set, checking that the base figure's
// stances, walk, run and sitting hold together in motion and at different distances. Four shots joined by cuts:
//   A 0-4 s    all four standing in relaxed stances, idle sway and blinks; slow push-in
//   B 4-9 s    they walk off to screen-right in profile (11 f per step); the camera trucks along
//   C 9-12 s   they run back to screen-left (8 f per step); the camera pans with them
//   D 12-16 s  each sits on a crate sized to his build; push-in
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { RickCard, Pose, Face, blink4, idle, stance, StanceKind, walkPose, runPose, WALK_STRIDE, RUN_STRIDE, SU, shadowFor, seatFor, BUILDS, Build } from "../bridge/rick2d";
import { RICK_CAST, CastName } from "../bridge/rickCast";
import { buildFort, envMap, woodPlanks } from "../bridge/rickset";

const W = 1080, H = 1920, FPS = 30;
export const RICKCASTTEST_FRAMES = 16 * FPS;
type V3 = [number, number, number];
type Key = { t: number; pos: V3; look: V3; fov: number };
const ORDER: CastName[] = ["dale", "ollie", "lou", "hollis"];
const SHOT = { A: 0, B: 4 * FPS, C: 9 * FPS, D: 12 * FPS };
// a vertical frame is narrow: the five stand close and in two depths (deep staging), front row 0 m, back row -0.55 m
// framing round 3: closer together (0.45 m) so the camera can come in and the figures fill the middle band
const SPACING = 0.55, Z0 = 0.6, ZS = [0, -0.4, 0.05, 0];   // four: wider apart, Mr. Hollis no longer behind Lou
const ease = (t: number) => t * t * (3 - 2 * t);
const camAt = (keys: Key[], t: number) => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], k = ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  const l = (p: V3, q: V3): V3 => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
  return { pos: l(a.pos, b.pos), look: l(a.look, b.look), fov: a.fov + (b.fov - a.fov) * k };
};
const buildOf = (n: CastName): Build => { const b = RICK_CAST[n].look.build; return typeof b === "object" ? b : BUILDS[b ?? "average"]; };
const FACE: Record<CastName, [Face, Face]> = { dale: ["deadpan", "smug"], ollie: ["worried", "shock"], lou: ["happy", "closed"], hollis: ["frown", "angry"] };
const STANCE: Record<CastName, [StanceKind, 1 | -1]> = { dale: ["hip", 1], ollie: ["relaxed", -1], lou: ["hips", 1], hollis: ["think", -1] };

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const set = buildFort({ mow: [-6.0, 7.0, -0.6, 7.5] });   // to the camera and along the whole walk/run   // short grass where they stand, walk and sit
    const cards = ORDER.map(() => new RickCard(1.2).setShadow(shadowFor("sun")));
    cards.forEach((c) => set.root.add(c.group));
    // a crate per character, its top at the seat height that bends that build's knees square
    const wood = new THREE.MeshStandardMaterial({ map: woodPlanks(3), roughness: 0.7 });
    const crates = ORDER.map((n) => {
      const h = seatFor(RICK_CAST[n].look.build) * SU * 0.97;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, h, 0.3), wood); m.position.y = h / 2; m.castShadow = m.receiveShadow = true;
      const slats = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.03, 0.31), new THREE.MeshStandardMaterial({ color: "#7d5532", roughness: 0.85 })); slats.position.y = h * 0.5 - 0.06; m.add(slats);
      set.root.add(m); return m;
    });
    return { set, cards, crates };
  }, [scene]);
  const cam = camera as THREE.PerspectiveCamera;
  const xs = ORDER.map((_, i) => (i - (ORDER.length - 1) / 2) * SPACING);
  const WALK_V = (2 * WALK_STRIDE * SU) / 11, RUN_V = (2 * RUN_STRIDE * SU) / (0.32 * 16);   // m per frame for an average build
  const gx = f < SHOT.C ? Math.max(0, f - SHOT.B) * WALK_V : 2.6 - Math.max(0, f - SHOT.C) * RUN_V;   // the group's centre
  let keys: Key[], t0: number;
  // framing round 3 (P145 bands): camera near head height looking a touch up, so the sky and wall fill the top
  // quarter, the figures the middle band, a strip of short grass the bottom; 5 figures across ~2.2 m need ~5 m
  if (f < SHOT.B) { t0 = SHOT.A; keys = [{ t: 0, pos: [0.2, 1.0, 6.5], look: [0, 1.2, 0], fov: 44 }, { t: 4, pos: [0, 0.98, 6.0], look: [0, 1.2, 0], fov: 44 }]; }
  else if (f < SHOT.C) { t0 = SHOT.B; keys = [{ t: 0, pos: [gx - 0.3, 1.0, 6.3], look: [gx + 0.15, 1.2, 0], fov: 44 }, { t: 5, pos: [gx - 0.2, 1.0, 6.1], look: [gx + 0.2, 1.2, 0], fov: 44 }]; }
  else if (f < SHOT.D) { t0 = SHOT.C; keys = [{ t: 0, pos: [gx + 0.3, 1.0, 6.3], look: [gx - 0.15, 1.2, 0], fov: 44 }, { t: 3, pos: [gx + 0.2, 1.0, 6.1], look: [gx - 0.2, 1.2, 0], fov: 44 }]; }
  else { t0 = SHOT.D; keys = [{ t: 0, pos: [-0.1, 0.92, 6.1], look: [0, 1.05, 0], fov: 44 }, { t: 4, pos: [0, 0.9, 5.6], look: [0, 1.05, 0], fov: 44 }]; }
  const c = camAt(keys, (f - t0) / FPS);
  cam.fov = c.fov; cam.updateProjectionMatrix(); cam.position.set(...c.pos); cam.lookAt(...c.look);
  scene.fog = S.set.fog; scene.background = S.set.bg; scene.environment = envMap(gl); scene.environmentIntensity = 0.1;   // grey room light flattened the shade (light round 2)
  const sitting = f >= SHOT.D;
  ORDER.forEach((n, i) => {
    const card = S.cards[i], lk = RICK_CAST[n].look, B = buildOf(n), id = idle(f, 3 + i * 4), blink = blink4(f, 11 + i * 7);
    const sway = (p: Pose): Pose => ({ ...p, headTilt: (p.headTilt ?? 0) + id.headTilt, lean: (p.lean ?? 0) + id.lean, bob: (p.bob ?? 0) + id.bob });
    let x = xs[i], z = Z0 + ZS[i], po: Pose;
    if (f < SHOT.B) {
      const [k, side] = STANCE[n]; po = sway({ ...stance(k, side, 0.25), face: FACE[n][0], blink });
    } else if (f < SHOT.C) {   // walk right: 11 f per step, the body moves two strides per step so planted feet stay put
      const lf = f - SHOT.B, steps = lf / (11 * B.leg);   // same pace for all: a step takes 11 f x leg length
      x = xs[i] + gx; po = { ...walkPose(steps / 2, 1, WALK_STRIDE, B.leg), face: FACE[n][0], blink };
    } else if (f < SHOT.D) {   // run left: 8 f per step; a planted foot slides 2 strides in 0.32 of a cycle, so the body keeps that pace
      const lf = f - SHOT.C, cyc = lf / (16 * B.leg);
      x = xs[i] + gx; po = { ...runPose(cyc, -1, RUN_STRIDE, B.leg), face: FACE[n][1], blink };
    } else {
      const h = seatFor(lk.build); po = sway({ face: FACE[n][f - SHOT.D > 60 ? 1 : 0], turn: 0.15, sit: h, blink });
    }
    const crate = S.crates[i]; crate.visible = sitting; crate.position.set(xs[i], crate.position.y, Z0 + ZS[i] - 0.16);   // just behind the card: under the seat, legs hang in front
    card.place(x, z, cam.position); card.autoInk(cam, H); card.draw(lk, po);
  });
  return <primitive object={S.set.root} dispose={null} />;
};

export const RickCastTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#8fc0ef" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.12 }} camera={{ fov: 45, near: 0.05, far: 400 }}>
      <Scene />
    </ThreeCanvas>
  </AbsoluteFill>
);
