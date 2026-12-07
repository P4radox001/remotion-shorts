// CamLab: one frame per character framing preset (shots3d frame / ots / two) on Dan + Maya in the office set,
// to check the camera vocabulary before using it in a story. Frame i = preset i (render as stills).
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, Expr, FrontOpts, Pen } from "../bridge/toon";
import { idle } from "../bridge/life";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, GrainEffect, SharpenEffect } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { ShotState, V3, frame, ots, two, HEAD_Y } from "../bridge/shots3d";
import { Card3D } from "../bridge/card3d";
import { CAST } from "../bridge/castlib";
import { Office } from "./PlantStory";
import { applyMood } from "../bridge/moods3d";

const W = 1080, H = 1920;
const DAN = CAST.dan.o, MAYA = CAST.maya.o;
const DX = 0.35, MX = -0.45, Z = 0.3;
const dan: V3 = [DX, HEAD_Y, Z], maya: V3 = [MX, HEAD_Y, Z];
type Shot = { name: string; st: ShotState; dan: Expr; maya?: Expr; mayaBack?: boolean };
const SHOTS: Shot[] = [
  { name: "wide", st: frame(dan, "wide", { dir: [0.25, 1] }), dan: "neutral", maya: "smile" },
  { name: "mcu (third)", st: frame(dan, "mcu", { third: -1 }), dan: "smug" },
  { name: "cu", st: frame(dan, "cu"), dan: "suspicious" },
  { name: "ecu", st: frame(dan, "ecu"), dan: "surprised" },
  { name: "edge (face at frame edge)", st: frame(dan, "edge", { dir: [0.5, 1], third: 1 }), dan: "smug" },
  { name: "low (looking up)", st: frame(dan, "low"), dan: "evil" },
  { name: "high (looking down)", st: frame(dan, "high"), dan: "sad" },
  { name: "over the shoulder", st: ots(maya, dan, -1), dan: "nervous", mayaBack: true },
  { name: "two-shot", st: two(maya, dan), dan: "grin", maya: "laugh" },
  { name: "cu dutch", st: frame(dan, "cu", { roll: 0.14 }), dan: "scared" },
  { name: "wide, toward the glass", st: frame(maya, "wide", { dir: [0.6, 1], third: 1 }), dan: "neutral", maya: "smile" },
];
export const CAMLAB_FRAMES = SHOTS.length;

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
const Inner: React.FC = () => {
  const f = useCurrentFrame(), s = SHOTS[Math.min(f, SHOTS.length - 1)];
  const { camera, scene } = useThree();
  const o = useMemo(() => {
    Card3D.res = 2.4; const o = new Office({ bright: true }); Card3D.res = 1.2;
    o.wilt(0); o.cal.set(4, 0); o.ph.group.visible = false;
    for (const c of [o.ana, o.ben, o.kit, o.cleaner]) c.lit(0.8);
    o.spot.shadow.camera.layers.enable(NOINK);
    return o;
  }, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1),
    sharp: new SharpenEffect({ amount: 0.6 }), grain: new GrainEffect({ amount: 0.012, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  Pen.gloss = 0;
  cam.position.set(...s.st.cam); cam.lookAt(...s.st.look); cam.rotateZ(s.st.roll ?? 0); cam.getWorldDirection(fwd);
  for (const c of [o.ana, o.ben, o.kit, o.cleaner]) c.group.visible = false;
  const draw = (c: Card3D, who: typeof DAN, seed: number, expr: Expr, extra: Partial<FrontOpts> = {}) => {
    const id = idle(f / 30, seed);
    c.draw((p) => bodyFront(p, who, { mode: "stand", expr, seed, look: id.look, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, blink: 0, ...extra }), 1);
  };
  o.ben.place(DX, Z, cam.position); draw(o.ben, DAN, 4, s.dan, { facing: s.mayaBack ? -0.35 : 0 });
  if (s.maya || s.mayaBack) { o.kit.place(MX, Z, cam.position); draw(o.kit, MAYA, 33, s.maya ?? "neutral", s.mayaBack ? { back: true, idle: 0 } : { facing: 0.3 }); }
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 100 }, "office", "office", 0); o.hemi.intensity *= 0.65;   // as JapanStory
  fx.lens.focus = Math.max(0.3, tmp.set(...s.st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = s.st.cInf; fx.grain.seed = f;
  return (<><primitive object={o.root} dispose={null} />
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /><primitive object={fx.sharp} dispose={null} /><primitive object={fx.grain} dispose={null} />
    </EffectComposer></>);
};

const Label: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H);
    g.font = "800 54px sans-serif"; g.textAlign = "center"; g.lineWidth = 10; g.strokeStyle = "#1a1420"; g.fillStyle = "#fff";
    const t = `${f + 1}. ${SHOTS[Math.min(f, SHOTS.length - 1)].name}`; g.strokeText(t, W / 2, 1780); g.fillText(t, W / 2, 1780);
  }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

const GL = { antialias: false, stencil: false, toneMappingExposure: 1.12 } as const;
export const CamLab: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1420" }}>
    <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 80 }}><Inner /></ThreeCanvas>
    <Label />
  </AbsoluteFill>
);
