// Engine pieces demo (no story, no character): one office room built only from bridge/look3d, lit with the
// bridge/moods3d presets, shot with bridge/shots3d, dressed with bridge/inserts3d. Six 1-second shots:
//   0 wide, normal mood   1 same wide, lonely mood + absence (picture gone -> wall mark, chair pushed away)
//   2 insert: calendar page tears 12 -> 13   3 top-down on the desk: phone with an empty messages screen, eerie mood
//   4 peek through the doorway   5 insert on the shelf: everything ghostified except the gold cup
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "../bridge/ink";
import { LensBlur, GrainEffect } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { plaster, woodPlanks, lam, box, plant, BOOKS, closeRoom } from "../bridge/look3d";
import { applyMood, MoodName } from "../bridge/moods3d";
import { calendar, phone, messagesScreen, sign, doc, ghostify, wallMark } from "../bridge/inserts3d";
import { ShotState, topDown, peek, insert } from "../bridge/shots3d";
import { W, H, FPS } from "./kit";

export const KIT3D_FRAMES = 180;
const WALL_Z = -3, DOOR_X = 1.9, DOOR_W = 1.1, DOOR_H = 2.5;

class Office {
  root = new THREE.Group(); hemi = new THREE.HemisphereLight("#b8c8ea", "#5a4a44", 1.7);
  spot = new THREE.SpotLight("#ffd9a0", 80, 14, 0.75, 0.5, 2); bulb: THREE.Mesh;
  picture = new THREE.Group(); mark: THREE.Mesh; chair = new THREE.Group(); shelf = new THREE.Group(); cup = new THREE.Group();
  cal = calendar(0.42, 10, 3); ph = phone(messagesScreen("Messages", []));
  constructor() {
    const R = this.root, wallM = lam({ map: plaster("#7fa89a") }), trimM = lam({ color: "#e6d6b4" }), woodM = lam({ color: "#2f5a52" });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), lam({ map: woodPlanks("#8a6040", 8, [4, 4]) }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = 2; floor.receiveShadow = true; R.add(floor);
    const z0 = WALL_Z - 0.2, dl = DOOR_X - DOOR_W / 2, dr = DOOR_X + DOOR_W / 2, wz = WALL_Z + 0.05;
    box(R, wallM, -8, dl, 0, 9, z0, WALL_Z); box(R, wallM, dr, 8, 0, 9, z0, WALL_Z); box(R, wallM, dl, dr, DOOR_H, 9, z0, WALL_Z);
    box(R, woodM, -8, dl - 0.12, 0, 1.0, WALL_Z, wz); box(R, woodM, dr + 0.12, 8, 0, 1.0, WALL_Z, wz);
    box(R, trimM, dl - 0.12, dl, 0, DOOR_H + 0.12, z0, WALL_Z + 0.08); box(R, trimM, dr, dr + 0.12, 0, DOOR_H + 0.12, z0, WALL_Z + 0.08); box(R, trimM, dl - 0.12, dr + 0.12, DOOR_H, DOOR_H + 0.12, z0, WALL_Z + 0.08);
    const hall = lam({ color: "#d9c79a" }); box(R, hall, dl - 1, dr + 1, 0, 3.2, -6, -5.9); box(R, lam({ color: "#5a4a3a" }), dl - 1, dr + 1, 0, 0.01, -6, z0);   // corridor behind the door
    closeRoom(R, trimM, WALL_Z);
    // desk + chair
    const deskM = lam({ color: "#9c8a68" }); box(R, deskM, -1.1, 0.5, 0.72, 0.77, -1.2, -0.4);
    for (const [x, z] of [[-1.05, -1.15], [0.45, -1.15], [-1.05, -0.45], [0.45, -0.45]]) box(R, deskM, x - 0.03, x + 0.03, 0, 0.72, z - 0.03, z + 0.03);
    const chM = lam({ color: "#3d5f9a" }); box(this.chair, chM, -0.25, 0.25, 0.42, 0.48, -0.25, 0.25); box(this.chair, chM, -0.25, 0.25, 0.48, 1.0, 0.2, 0.26); box(this.chair, lam({ color: "#2a2a30" }), -0.03, 0.03, 0, 0.42, -0.03, 0.03);
    this.chair.position.set(-0.3, 0, 0.05); R.add(this.chair);
    this.ph.group.rotation.x = -Math.PI / 2; this.ph.group.rotation.z = 0.3; this.ph.group.position.set(-0.2, 0.775, -0.75); R.add(this.ph.group);
    const d = doc("REPORT", 8, "LATE"); d.rotation.x = -Math.PI / 2; d.rotation.z = -0.2; d.position.set(-0.75, 0.772, -0.8); R.add(d);
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16), lam({ color: "#e0e6ea" })); mug.position.set(0.25, 0.82, -0.95); R.add(mug);
    // wall: picture (removed in the lonely shot, leaving its mark), calendar, sign by the door
    box(this.picture, lam({ color: "#2a1a12" }), -0.4, 0.4, -0.3, 0.3, 0, 0.04);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), lam({ color: "#e0a84a" })); art.position.z = 0.042; this.picture.add(art);
    this.picture.position.set(-0.35, 2.1, wz); R.add(this.picture);
    this.mark = wallMark(0.82, 0.62); this.mark.position.set(-0.35, 2.1, wz + 0.005); R.add(this.mark);
    this.cal.group.position.set(0.75, 1.85, wz); R.add(this.cal.group);
    const sg = sign("STAFF\nONLY", "room 4B", 0.42); sg.position.set(dr + 0.45, 1.75, wz + 0.01); R.add(sg);
    // shelf with props (ghostified in the last shot) and the one gold cup
    const sM = lam({ color: "#6a4630" }), sx = -2.9; box(this.shelf, sM, sx, sx + 1.2, 0, 1.9, wz, wz + 0.03); box(this.shelf, sM, sx, sx + 0.04, 0, 1.9, wz, wz + 0.34); box(this.shelf, sM, sx + 1.16, sx + 1.2, 0, 1.9, wz, wz + 0.34); box(this.shelf, sM, sx, sx + 1.2, 1.86, 1.9, wz, wz + 0.34);
    [0.6, 1.2].forEach((y) => box(this.shelf, lam({ color: "#4e3222" }), sx + 0.04, sx + 1.16, y, y + 0.04, wz + 0.02, wz + 0.34));
    for (let i = 0; i < 4; i++) box(this.shelf, lam({ color: BOOKS[i * 2] }), sx + 0.1 + i * 0.07, sx + 0.16 + i * 0.07, 0.64, 0.95, wz + 0.05, wz + 0.25);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 16), lam({ color: "#4a8ac0" })); vase.position.set(sx + 0.85, 0.79, wz + 0.17); this.shelf.add(vase);
    const bx = box(this.shelf, lam({ color: "#c05a4a" }), sx + 0.15, sx + 0.45, 1.24, 1.44, wz + 0.06, wz + 0.28); bx.rotation.y = 0.2;
    const gold = lam({ color: "#e8b830", emissive: new THREE.Color("#3a2a00") });
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.14, 20), gold); bowl.position.y = 0.2; this.cup.add(bowl);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 10), gold); stem.position.y = 0.08; this.cup.add(stem);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20), gold); base.position.y = 0.015; this.cup.add(base);
    this.cup.position.set(sx + 0.85, 1.24, wz + 0.17); R.add(this.shelf, this.cup);
    plant(R, 2.9, -2.4, 1.3); plant(R, -2.2, 3.6, 1.8);
    // light
    this.spot.position.set(-0.3, 3.3, -0.5); this.spot.target.position.set(-0.3, 0.4, -0.6); this.spot.castShadow = true; this.spot.shadow.mapSize.set(2048, 2048); this.spot.shadow.bias = -0.0004;
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.2) })); this.bulb.position.copy(this.spot.position);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: "#140d0a" })); cord.position.set(-0.3, 3.8, -0.5);
    R.add(this.hemi, this.spot, this.spot.target, this.bulb, cord);
  }
}

const animate = (o: Office, s: number, ts: number): { st: ShotState; mood: MoodName } => {
  const lonely = s >= 1;
  o.picture.visible = !lonely; o.mark.visible = lonely;
  o.chair.position.set(lonely ? 0.6 : -0.3, 0, lonely ? 0.6 : 0.05); o.chair.rotation.y = lonely ? -0.7 : 0;
  o.cal.set(12, s === 2 ? Math.min(1, Math.max(0, (ts - 0.2) / 0.6)) : s > 2 ? 1 : 0);
  ghostify(o.shelf, s === 5 ? 1 : 0);
  switch (s) {
    case 0: return { st: { cam: [-0.4, 1.35, 6.6 - 0.2 * ts], look: [-0.4, 1.3, -1], cInf: 3 }, mood: "normal" };
    case 1: return { st: { cam: [-0.4, 1.35, 6.4 - 0.2 * ts], look: [-0.4, 1.3, -1], cInf: 3 }, mood: "lonely" };
    case 2: return { st: insert([0.75, 1.8, WALL_Z + 0.06], 1.25, [0.1, -0.15, 1], ts, 9, 0.02), mood: "lonely" };
    case 3: return { st: topDown([-0.22, 0.775, -0.76], 0.7 - 0.06 * ts, 0.4, 5), mood: "eerie" };
    case 4: return { st: peek([DOOR_X, 1.5, WALL_Z - 0.1], [-0.3, 1.0, -0.4], 1.6 + 0.1 * ts, 6), mood: "eerie" };
    default: return { st: insert([-2.25, 1.15, WALL_Z + 0.2], 1.6, [0.2, 0.08, 1], ts, 9), mood: "normal" };
  }
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.45, luminanceThreshold: 1.2, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();

const Inner: React.FC = () => {
  const f = useCurrentFrame(), s = Math.min(5, Math.floor(f / 30)), ts = (f % 30) / FPS;
  const { camera, scene } = useThree();
  const o = useMemo(() => new Office(), []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1), grain: new GrainEffect({ amount: 0.014, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /><primitive object={fx.grain} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const { st, mood } = animate(o, s, ts);
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 80 }, mood);
  const cam = camera as THREE.PerspectiveCamera;
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.set(...st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = st.cInf; fx.grain.seed = f;
  return (<><primitive object={o.root} dispose={null} />{post}</>);
};

export const KitDemo3D: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1420" }}>
    <ThreeCanvas width={W} height={H} shadows gl={{ antialias: false, stencil: false, toneMappingExposure: 1.12 }} camera={{ fov: 40, near: 0.05, far: 60 }}>
      <Inner />
    </ThreeCanvas>
  </AbsoluteFill>
);
