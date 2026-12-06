// 2.5D view for the tuner: the character card (same Card3D as the stories: lit, unlit ink layer, rim light, blob +
// real cast shadow) in a white room, with the stories' post chain (NEUTRAL tone map -> room grade) and the mood presets.
import * as THREE from "three";
import { EffectComposer, RenderPass, EffectPass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { Card3D } from "../../src/videos/bridge/card3d";
import { lam, SHADE_FILL } from "../../src/videos/bridge/look3d";
import { GradeEffect, GRADE_ROOM } from "../../src/videos/bridge/grade";
import { applyMood, MoodName } from "../../src/videos/bridge/moods3d";
import { Pen } from "../../src/videos/bridge/toon";
import { NOINK } from "../../src/videos/bridge/ink";

export type View3D = { orbit: number; height: number; dist: number; lightAz: number; lightEl: number; mood: MoodName | "white" };

export const make3D = (canvas: HTMLCanvasElement) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(canvas.width, canvas.height, false); renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color("#f4f3f0");
  const cam = new THREE.PerspectiveCamera(40, canvas.width / canvas.height, 0.05, 60);

  // white room: floor + back wall + a soft cove so the corner does not draw a hard line
  const white = lam({ color: "#f4f3f0" });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), white); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), white); wall.position.set(0, 5, -3); wall.receiveShadow = true; scene.add(wall);

  const hemi = new THREE.HemisphereLight("#b8c8ea", "#5a4a44", 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight("#ffd9a0", 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 30 }); sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);

  const card = new Card3D(); card.mesh.castShadow = true; scene.add(card.group);
  cam.layers.enable(NOINK); sun.shadow.camera.layers.enable(NOINK);   // cards live on the NOINK layer (the stories' InkPass enables it)

  const composer = new EffectComposer(renderer, { multisampling: 4 });
  const grade = new GradeEffect(GRADE_ROOM, 1);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new EffectPass(cam, new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade));

  const right = new THREE.Vector3(), sunDir = new THREE.Vector3();
  return (draw: (p: Pen, light: number) => void, v: View3D) => {
    const a = THREE.MathUtils.degToRad(v.orbit);
    cam.position.set(Math.sin(a) * v.dist, v.height, Math.cos(a) * v.dist); cam.lookAt(0, 0.95, 0);
    const az = THREE.MathUtils.degToRad(v.lightAz), el = THREE.MathUtils.degToRad(v.lightEl);
    sun.position.set(Math.sin(az) * Math.cos(el) * 8, Math.sin(el) * 8, Math.cos(az) * Math.cos(el) * 8); sun.target.position.set(0, 0, 0);
    if (v.mood === "white") {                       // neutral studio: white light, grey shadows, no tint or vignette
      applyMood({ grade, hemi, lamp: sun, lampBase: 2.2 }, "normal");
      hemi.color.set("#ffffff"); hemi.groundColor.set("#bdbdbd"); hemi.intensity = 2.0; sun.color.set("#ffffff");
      SHADE_FILL.value.set(0.66, 0.66, 0.7);
      grade.set({ ...GRADE_ROOM, sat: [1, 1, 1], tintS: [0, 0], tintM: [0, 0], tintH: [0, 0], vig: [0, 0.42] });
    } else applyMood({ grade, hemi, lamp: sun, lampBase: 2.2 }, v.mood);
    // the drawing's light: where the sun comes FROM on the upright card, in canvas angles (0 = right, 90 = down)
    cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0);
    sunDir.copy(sun.position).sub(sun.target.position).normalize();
    const sx = sunDir.dot(right), light = Math.atan2(-sunDir.y, sx);
    card.draw((p) => draw(p, light), sx < 0 ? 1 : -1);
    card.place(0, 0, cam.position);
    composer.render();
    return light;
  };
};
