// UmbrellaSetTest: stills of Mr. Hollis's shop for our own story (study/scripts/umbrella_script.md).
// frame 0: day, wide, Hollis behind the counter  | frame 1: day, the umbrella on its hook (shots 1 and 7)
// frame 2: night, wide, Dale and Hollis watching | frame 3: the clock at 3:07 (shot 9) | frame 4: the dripping umbrella (shot 10)
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { RickCard, shadowFor } from "../bridge/rick2d";
import { RICK_CAST, UMBRELLA_LOOKS } from "../bridge/rickCast";
import { envMap } from "../bridge/rickset";
import { buildHollisShop, setClock } from "../bridge/umbrellaSets";

const W = 1080, H = 1920;
export const UMBRELLASETTEST_FRAMES = 5;
type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number };
const CAMS: Cam[] = [
  { pos: [0.2, 1.5, 4.4], look: [-0.4, 1.55, -1.6], fov: 50 },     // 0 day wide
  { pos: [-1.55, 1.6, -0.9], look: [-2.9, 1.45, -1.65], fov: 40 },  // 1 day: the umbrella on its hook
  { pos: [0.5, 1.4, 4.2], look: [-0.4, 1.35, -1.6], fov: 50 },      // 2 night wide
  { pos: [0.9, 2.05, 0.6], look: [2.94, 2.3, -0.1], fov: 34 },      // 3 night: the clock at 3:07
  { pos: [-1.55, 1.5, -0.9], look: [-2.9, 1.35, -1.65], fov: 40 },  // 4 night: the umbrella dripping
];

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => {
    const day = buildHollisShop("day"), night = buildHollisShop("night");
    const hollisD = new RickCard(1.2).setShadow(shadowFor("sun")), hollisN = new RickCard(1.2), dale = new RickCard(1.2);
    day.root.add(hollisD.group); night.root.add(hollisN.group, dale.group);
    return { day, night, hollisD, hollisN, dale };
  }, []);
  const isNight = f >= 2, set = isNight ? S.night : S.day;
  S.day.root.visible = !isNight; S.night.root.visible = isNight;
  const c = CAMS[f] ?? CAMS[0], cam = camera as THREE.PerspectiveCamera;
  cam.fov = c.fov; cam.updateProjectionMatrix(); cam.position.set(...c.pos); cam.lookAt(...c.look);
  gl.toneMappingExposure = isNight ? 0.85 : 1.05;   // night is darker overall
  scene.fog = set.fog; scene.background = set.bg; scene.environment = envMap(gl); scene.environmentIntensity = isNight ? 0.05 : 0.12;
  setClock(S.night.parts, 3, 7); setClock(S.day.parts, 9, 40);
  S.night.parts.umbrella.visible = false; S.night.parts.umbrellaWet.visible = true;
  if (!isNight) { S.hollisD.place(-0.9, -1.75, cam.position); S.hollisD.autoInk(cam, H); S.hollisD.draw(UMBRELLA_LOOKS.hollisShop, { face: "frown", turn: 0.1 }); }
  else {
    S.hollisN.place(-1.1, -1.75, cam.position); S.hollisN.autoInk(cam, H); S.hollisN.draw(UMBRELLA_LOOKS.hollisShop, { face: "frown", turn: -0.3, tint: { kind: "dim", k: 0.6 } } as never);
    S.dale.place(-0.5, -1.7, cam.position); S.dale.autoInk(cam, H); S.dale.draw(RICK_CAST.dale.look, { face: "deadpan", turn: -0.3, tint: { kind: "dim", k: 0.6 } } as never);
  }
  return <><primitive object={S.day.root} dispose={null} /><primitive object={S.night.root} dispose={null} /></>;
};

export const UmbrellaSetTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1a1a" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }} camera={{ fov: 45, near: 0.05, far: 60 }}>
      <Scene />
    </ThreeCanvas>
  </AbsoluteFill>
);
