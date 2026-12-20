// TownTest: stills along a camera flight through Puddleford, our own town for the umbrella story
// 0 street level, day | 1 Hollis Hardware front | 2 aerial over the town | 3 over the hill toward Drizzleton
// 4 the street in the rain | 5 the town at night from above
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { envMap } from "../bridge/rickset";
import { buildTown, setRain } from "../bridge/umbrellaTown";
import { EffectComposer, N8AO, Bloom, HueSaturation, BrightnessContrast, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";

const W = 1080, H = 1920;
export const TOWNTEST_FRAMES = 6;
type Cam = { pos: [number, number, number]; look: [number, number, number]; fov: number; set: 0 | 1 | 2 };
const CAMS: Cam[] = [
  { pos: [0.5, 1.6, 12], look: [0, 2.6, -60], fov: 50, set: 0 },
  { pos: [1.4, 1.7, 4.5], look: [-4.6, 1.9, -2.6], fov: 50, set: 0 },
  { pos: [7, 30, 22], look: [0, 0, -28], fov: 55, set: 0 },
  { pos: [0, 28, -70], look: [10, 14, -215], fov: 50, set: 0 },
  { pos: [0.5, 1.6, 10], look: [0, 2.4, -50], fov: 50, set: 1 },
  { pos: [7, 26, 22], look: [0, 0, -28], fov: 55, set: 2 },
];
const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera, scene, gl } = useThree();
  const S = useMemo(() => [buildTown("day"), buildTown("rain"), buildTown("night")], []);
  const c = CAMS[f] ?? CAMS[0], set = S[c.set];
  S.forEach((s, i) => { s.root.visible = i === c.set; });
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = c.fov; cam.updateProjectionMatrix(); cam.position.set(...c.pos); cam.lookAt(...c.look);
  setRain(S[1].rain, f * 3, cam.position);
  gl.toneMappingExposure = c.set === 2 ? 0.9 : 1.05;
  scene.fog = set.fog; scene.background = set.bg; scene.environment = envMap(gl); scene.environmentIntensity = c.set === 2 ? 0.04 : 0.12;
  return <>{S.map((s, i) => <primitive key={i} object={s.root} dispose={null} />)}</>;
};
export const TownTest: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1a1a" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping, toneMappingExposure: 1.05 }} camera={{ fov: 50, near: 0.1, far: 600 }}>
      <Scene />
      {/* path A, step 1: soft contact shading in corners and under eaves (AO), a glow round lamps and bright windows
          (bloom), then a little more colour and contrast; tone mapping moves to the end of the chain */}
      <EffectComposer multisampling={4}>
        <N8AO aoRadius={1.6} distanceFalloff={1.2} intensity={2.4} quality="high" color="#1d1830" />
        <Bloom luminanceThreshold={0.82} luminanceSmoothing={0.2} intensity={0.55} mipmapBlur />
        <HueSaturation saturation={0.12} />
        <BrightnessContrast contrast={0.06} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
      </EffectComposer>
    </ThreeCanvas>
  </AbsoluteFill>
);
