// "The Plant" (21 s test story on the engine): every office has a plant nobody waters... except the night cleaner.
// Built only from engine pieces: look3d (room, plant, two-tone), moods3d (normal -> lonely -> eerie -> normal),
// inserts3d (calendar flip, phone screen, ghostify), shots3d (insert, top-down), card3d (characters), people.ts (cast),
// captions.ts (pop words). Narration: Fish Audio via Speko, one non-stop take; the scene is time-warped onto it (story time `tw`).
// Sound: public/plant/mix.wav = voice + music bed + SFX (scripts/plant_audio.py). Shot changes are 8-frame dissolves.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, bodySide, handPoint, Expr, Outfit, INK, Pen, fxNote, fxPuff, fxBurst } from "../bridge/toon";
import { idle, blinkAt, gesture, spring, ease, exprTrack } from "../bridge/life";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, GrainEffect } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { SU } from "../bridge/cast";
import { plaster, woodPlanks, lam, box, plant, closeRoom, canvasTex, BOOKS, rnd } from "../bridge/look3d";
import { applyMood, MoodName } from "../bridge/moods3d";
import { calendar, phone, messagesScreen, sign, ghostify } from "../bridge/inserts3d";
import { ShotState, topDown, insert } from "../bridge/shots3d";
import { Card3D } from "../bridge/card3d";
import { person } from "../bridge/people";
import { capWords, chunkWords, Word } from "../bridge/captions";

const FPS = 30, W = 1080, H = 1920;
export const PLANT_FRAMES = Math.round(12.8 * FPS);
// Fish Audio "Energetic Male" take, played from 0.1 s without gaps (reference: narration never stops); word times from transcription
const WORDS: Word[] = [[0.1, "Every"], [0.5, "office"], [0.9, "has"], [1.0, "a"], [1.1, "plant."],
  [1.8, "Nobody"], [2.2, "remembers"], [2.7, "to"], [2.9, "water"], [3.3, "it."],
  [3.8, "Everyone"], [4.3, "thinks"], [4.6, "someone"], [5.0, "else"], [5.3, "does."],
  [5.9, "Nobody"], [6.3, "ever"], [6.7, "asks."],
  [7.3, "But"], [7.5, "every"], [7.8, "night,"], [8.4, "at"], [8.6, "nine,"],
  [9.2, "the"], [9.3, "cleaner"], [9.8, "does."], [10.4, "For"], [10.5, "eleven"], [11.1, "years."]];
// story time: the scene was staged on a 21.3 s clock; phrase starts are pinned to where the voice says them now
const TW_NEW = [0, 0.1, 1.8, 3.8, 5.9, 7.3, 9.2, 10.4, 12.8], TW_OLD = [0, 0.1, 3.11, 6.31, 9.79, 12.62, 15.4, 17.84, 21.3];
const lerpKnots = (x: number, a: number[], b: number[]) => {
  if (x <= a[0]) return b[0];
  for (let i = 1; i < a.length; i++) if (x <= a[i]) return b[i - 1] + ((x - a[i - 1]) / (a[i] - a[i - 1])) * (b[i] - b[i - 1]);
  return b[b.length - 1] + (x - a[a.length - 1]) * ((b[b.length - 1] - b[b.length - 2]) / (a[a.length - 1] - a[a.length - 2]));
};
const tw = (tn: number) => lerpKnots(tn, TW_NEW, TW_OLD);
const twInv = (to: number) => lerpKnots(to, TW_OLD, TW_NEW);
// acting on the words (voice clock): expression snaps 2 f before the keyword, with a blink straddling every swap
const act = (keys: [number, Expr][]) => exprTrack<Expr>(keys.map(([k, e], i) => [i ? k - 2 / FPS : 0, e]));
const ACT = {
  ana0: act([[0, "neutral"], [1.1, "smile"]]),          // "plant."
  ben0: act([[0, "neutral"], [0.5, "smug"]]),           // "office"
  kit0: act([[0, "smile"], [1.1, "grin"]]),
  kit2: act([[0, "neutral"], [4.3, "whistle"]]),        // "thinks"
  ana2: act([[0, "neutral"], [4.6, "smug"]]),           // "someone else does"
  cln4: act([[0, "neutral"], [8.6, "relief"]]),         // "nine,"
  cln5: act([[0, "smile"], [10.5, "smile_closed"]]),    // "eleven"
};
const DISSOLVE = 8;   // frames; the outgoing shot keeps playing on top and fades out
const CHUNKS = chunkWords(WORDS);
const SHOTS = [0, 3.0, 6.2, 9.6, 12.4, 15.2];
const YEARS = 17.84;
const WALL_Z = -3, DOOR_X = 1.9, DOOR_W = 1.1, DOOR_H = 2.5;
const ANA: Outfit = person(4), BEN: Outfit = person(9), KIT: Outfit = person(5), CLEANER: Outfit = person(6);

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
// ---- bright office set dressing (our own designs: generic office furniture, no props from any reference) ----
/** blue carpet tiles: flat colour, 0.5 m tiles with thin seams and a faint alternating pile direction */
const carpet = () => canvasTex(512, 512, (g) => {
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? "#2d4fbf" : "#2a4ab6"; g.fillRect(i * 128, j * 128, 128, 128); }
  g.fillStyle = "rgba(10,20,60,0.35)"; for (let k = 0; k <= 4; k++) { g.fillRect(k * 128 - 1, 0, 2, 512); g.fillRect(0, k * 128 - 1, 512, 2); }
}, [8, 7]);
/** painted block wall: warm apricot, 0.4 x 0.2 m blocks in stagger, thin darker joints and a slight tone change per block */
const blockWall = () => canvasTex(512, 512, (g) => {
  const bw = 128, bh = 64;
  for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) {
    const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh, k = rnd(r * 13 + c * 7 + 40);
    g.fillStyle = k > 0.66 ? "#f8d9b6" : k > 0.33 ? "#f5d3ae" : "#f7d6b2"; g.fillRect(x, y, bw, bh);
    g.fillStyle = "rgba(160,96,60,0.45)"; g.fillRect(x, y, bw, 3); g.fillRect(x, y, 3, bh);   // joints
    g.fillStyle = "rgba(255,255,255,0.25)"; g.fillRect(x + 3, y + 3, bw - 6, 3);               // lit top bevel
  }
}, [16 / 1.6, 9 / 1.6]);
/** light cookie for the low sun through a window out of frame: four panes split by a cross bar */
const windowCookie = () => canvasTex(256, 256, (g) => {
  g.fillStyle = "#000"; g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#fff"; for (const [x, y] of [[48, 40], [132, 40], [48, 132], [132, 132]]) g.fillRect(x, y, 76, 84);
});
/** suspended ceiling: off-white 0.6 m tiles with thin grey grid lines */
const ceilTiles = () => canvasTex(256, 256, (g) => {
  g.fillStyle = "#eceef2"; g.fillRect(0, 0, 256, 256); g.fillStyle = "#a9b0bc"; g.fillRect(0, 0, 256, 4); g.fillRect(0, 0, 4, 256);
}, [16 / 0.6, 12 / 0.6]);
const dressOffice = (S: THREE.Group, wz: number) => {
  const M = (c: string) => lam({ color: c }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.45, 2.5) });
  // light panels in the ceiling grid
  for (let x = -3; x <= 3; x += 1.8) for (let z = -2.1; z <= 4.5; z += 2.2) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 1.2), glow); p.position.set(x, 3.89, z); S.add(p); }
  // desks: an open laptop (back to camera), a pen cup, a paper tray, a desk lamp
  const silver = M("#c3c9d2"), dark = M("#2a2e36");
  const laptop = (x: number) => { box(S, silver, x - 0.16, x + 0.16, 0.775, 0.79, -0.98, -0.74); const s = box(S, silver, x - 0.16, x + 0.16, 0.79, 1.0, -0.735, -0.72); s.rotation.x = -0.18; };
  laptop(-0.2);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.11, 14), M("#e0453c")); cup.position.set(-1.85, 0.83, -0.72); S.add(cup);
  for (const [i, c] of (["#f2c230", "#3a6ad0", "#2a2e36"] as const).entries()) { const pc = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), M(c)); pc.position.set(-1.86 + 0.012 * i, 0.9, -0.72 + 0.01 * (i - 1)); pc.rotation.z = 0.12 * (i - 1); S.add(pc); }
  box(S, M("#3c4450"), -0.9, -0.62, 0.775, 0.8, -1.05, -0.82); box(S, M("#f6f6f2"), -0.88, -0.64, 0.8, 0.83, -1.03, -0.84);   // tray + papers
  const lamp = new THREE.Group(); lamp.position.set(0.82, 0.775, -1.0); S.add(lamp);
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.025, 18), dark); lb.position.y = 0.012;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 8), dark); arm.position.set(-0.04, 0.19, 0); arm.rotation.z = 0.25;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.11, 18, 1, true), M("#2f8a5f")); shade.position.set(-0.1, 0.36, 0); shade.rotation.z = 0.7; (shade.material as THREE.Material).side = THREE.DoubleSide;
  lamp.add(lb, arm, shade);
  // back wall: two filing cabinets with a printer and binders, a wall clock up high, a corkboard, a water cooler
  const cab = M("#b9c3ce"), hand = M("#5a6470");
  for (const x0 of [-1.75, -1.05]) {
    box(S, cab, x0, x0 + 0.68, 0, 0.74, WALL_Z, WALL_Z + 0.46);
    for (const y of [0.2, 0.44, 0.66]) box(S, hand, x0 + 0.26, x0 + 0.42, y - 0.012, y + 0.012, WALL_Z + 0.46, WALL_Z + 0.48);
  }
  box(S, M("#dfe2e8"), -1.65, -1.2, 0.74, 0.95, WALL_Z + 0.06, WALL_Z + 0.42); box(S, dark, -1.6, -1.25, 0.87, 0.885, WALL_Z + 0.42, WALL_Z + 0.425);   // printer
  for (let i = 0; i < 5; i++) box(S, M(BOOKS[i]), -0.92 + 0.07 * i, -0.86 + 0.07 * i, 0.74, 1.04 - 0.02 * (i % 2), WALL_Z + 0.08, WALL_Z + 0.36);   // binders
  const clock = new THREE.Group(); clock.position.set(-2.75, 2.75, wz + 0.03); S.add(clock);   // above the glass, clear of the close-ups on the desks
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 32), M("#fbfbf8")); face.rotation.x = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.02, 8, 32), M("#c0392b"));
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.1, 0.01), dark); hh.position.set(0.03, 0.04, 0.03); hh.rotation.z = -0.9;
  const mh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.15, 0.01), dark); mh.position.set(0, 0.075, 0.035);
  clock.add(face, rim, hh, mh);
  box(S, M("#b07a48"), 3.35, 4.25, 1.35, 2.05, WALL_Z, WALL_Z + 0.04); box(S, M("#d2a066"), 3.4, 4.2, 1.4, 2.0, WALL_Z + 0.04, WALL_Z + 0.05);   // corkboard, right of the cooler
  for (const [i, c] of (["#fff176", "#ff9aa2", "#9ad0ff", "#ffffff", "#b5e6a0"] as const).entries()) { const n = box(S, M(c), 3.48 + 0.15 * i, 3.6 + 0.15 * i, 1.55 + 0.2 * (i % 2), 1.7 + 0.2 * (i % 2), WALL_Z + 0.05, WALL_Z + 0.055); n.rotation.z = 0.08 * (i % 3 - 1); }
  box(S, M("#e9edf2"), 2.8, 3.12, 0, 0.95, WALL_Z + 0.05, WALL_Z + 0.37);   // water cooler
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 20), M("#8cc4ee")); bottle.position.set(2.96, 1.12, WALL_Z + 0.21); S.add(bottle);
};
const GX = -1.95;   // right edge of the glass partition
/** the second open office seen through the glass: carpet, ceiling with panels, two rows of desks with monitors and a
 *  few seated coworkers (cheap static cards facing the room), all a little cooler so the near room stays the subject */
const backOffice = (S: THREE.Group, wallM: THREE.Material, trimM: THREE.Material, z0: number) => {
  const BZ = -8.2, M = (c: string) => lam({ color: c }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.25, 2.35) });
  // glass: mullions, sill, head and a faint blue pane
  box(S, trimM, -8, GX, 0.92, 0.97, z0 - 0.02, WALL_Z + 0.06); box(S, trimM, -8, GX, 2.33, 2.38, z0 - 0.02, WALL_Z + 0.04);
  for (let x = GX; x > -8; x -= 1.3) box(S, trimM, x - 0.04, x, 0.95, 2.35, z0, WALL_Z + 0.03);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(-8 - GX, 1.4), new THREE.MeshBasicMaterial({ color: "#bfe0ff", transparent: true, opacity: 0.16, depthWrite: false }));
  pane.position.set((GX - 8) / 2, 1.65, WALL_Z - 0.1); pane.layers.set(NOINK); S.add(pane);
  // room shell
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(-8 - GX, z0 - BZ), lam({ map: carpet(), color: "#dfe6ff" })); fl.rotation.x = -Math.PI / 2; fl.position.set((GX - 8) / 2, 0.002, (z0 + BZ) / 2); fl.receiveShadow = true; S.add(fl);
  const cl = new THREE.Mesh(new THREE.PlaneGeometry(-8 - GX, z0 - BZ), lam({ map: ceilTiles(), color: "#ffffff", emissive: new THREE.Color("#55534f") })); cl.rotation.x = Math.PI / 2; cl.position.set((GX - 8) / 2, 3.3, (z0 + BZ) / 2); S.add(cl);
  box(S, M("#6fa8dc"), -8, GX, 0, 3.3, BZ - 0.1, BZ); box(S, wallM, GX, GX + 0.1, 0, 3.3, BZ, z0); box(S, wallM, -8.1, -8, 0, 3.3, BZ, z0);   // side walls close the room (no void at grazing angles); sky-blue accent far wall: the glass never reads as blank
  for (let x = -7.4; x < GX - 0.6; x += 1.5) box(S, M("#f2c230"), x, x + 0.9, 1.6, 2.2, BZ, BZ + 0.03);   // yellow pin boards on it
  for (let x = -6.6; x <= -2.6; x += 1.6) for (const z of [-4.4, -6.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 1.2), glow); p.position.set(x, 3.29, z); S.add(p); }
  // two rows of desks, each with a monitor beside the seat and a chair
  const desk = M("#b8a27a"), mon = M("#2a2e36"), scr = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.8, 1.15) }), chair = M("#3d5f9a");
  const seats: [number, number][] = [];
  for (const z of [-4.0, -6.2]) for (const x of [-6.9, -5.3, -3.7, -2.6]) {
    if (x > -2.7 && z > -5) continue;   // keep the near corner clear behind the plant
    box(S, desk, x - 0.6, x + 0.6, 0.72, 0.77, z, z + 0.65); box(S, desk, x - 0.58, x + 0.58, 0.1, 0.72, z + 0.62, z + 0.65);
    box(S, mon, x + 0.12, x + 0.5, 0.82, 1.1, z + 0.2, z + 0.24); box(S, mon, x + 0.29, x + 0.33, 0.77, 0.82, z + 0.22, z + 0.26);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), scr); sc.position.set(x + 0.31, 0.96, z + 0.19); sc.rotation.y = Math.PI; S.add(sc);
    box(S, chair, x - 0.42, x - 0.02, 0.42, 1.0, z - 0.45, z - 0.38);
    seats.push([x - 0.22, z - 0.2]);
  }
  // coworkers: our own cast (people.ts), seated, drawn once onto small cards
  const who = [11, 14, 7, 12, 3], eye = new THREE.Vector3(-3, 1.5, 9);
  const crowd: Crowd[] = [];
  seats.filter((_, i) => i % 2 === 0 || i === 3).slice(0, who.length).forEach(([x, z], i) => {
    const c = new Card3D(0.7); c.lit(0.75, 0.25); c.place(x, z, eye, 0.35);
    const m: Crowd = { card: c, who: person(who[i]), seed: who[i], sit: true, facing: i % 2 ? 0.3 : -0.3, expr: (["neutral", "smile", "bored", "neutral", "smug"] as Expr[])[i] };
    c.draw((p) => bodyFront(p, m.who, { mode: "sit", expr: m.expr, seed: m.seed, blink: 0, facing: m.facing, look: i % 2 ? 0.5 : -0.5 }), 1);
    S.add(c.group); crowd.push(m);
  });
  // two standing near the glass (heads clear the sill), chatting
  for (const [x, z, id, fc, ex] of [[-3.2, -3.75, 8, 0.4, "grin"], [-2.7, -3.85, 13, -0.4, "smile"]] as [number, number, number, number, Expr][]) {
    const c = new Card3D(0.7); c.lit(0.75, 0.25); c.place(x, z, eye);
    const m: Crowd = { card: c, who: person(id), seed: id, sit: false, facing: fc, expr: ex };
    c.draw((p) => bodyFront(p, m.who, { mode: "stand", expr: ex, seed: id, blink: 0, facing: fc, look: Math.sign(fc) }), 1);
    S.add(c.group); crowd.push(m);
  }
  return crowd;
};
/** a coworker in the back office: drawn once at build time; a story can redraw them to react (look, expression) */
export type Crowd = { card: Card3D; who: Outfit; seed: number; sit: boolean; facing: number; expr: Expr };
class Office {
  root = new THREE.Group(); set = new THREE.Group(); chairs = new THREE.Group(); plantG = new THREE.Group(); cast = new THREE.Group();
  hemi = new THREE.HemisphereLight("#b8c8ea", "#5a4a44", 1.7); spot = new THREE.SpotLight("#ffd9a0", 80, 14, 0.8, 0.5, 2);
  hall = new THREE.PointLight("#ffc98a", 6, 8, 2);
  cal = calendar(0.42, 2, 0); ph = phone(messagesScreen("Team chat", [["Ana", "lunch at 12?"], ["Ben", "meeting moved to 3"], ["Kit", "who took my mug?"], ["Ana", "lol"]]));
  ana = new Card3D(); ben = new Card3D(); kit = new Card3D(); cleaner = new Card3D();
  leaves: { m: THREE.MeshLambertMaterial; c: THREE.Color }[] = [];
  bright: boolean;
  /** bright office: the coworkers behind the glass */
  crowd: Crowd[] = [];
  /** bright office only: warm low sun through a window off screen-left, cast as a four-pane patch with shadows */
  sun = new THREE.SpotLight("#ffc25a", 120, 18, 0.2, 0.05, 1.4);
  /** bright: clean modern office (flat pale walls, blue carpet tiles, ceiling grid with light panels, dressed desks and
   *  back wall). Off = the original Plant/Sticky look, unchanged. */
  constructor(opts: { bright?: boolean } = {}) {
    const B = (this.bright = !!opts.bright);
    // bright walls: a neutral emissive lift so the violet shade fill does not turn white paint lavender
    const S = this.set, wallM = B ? lam({ map: blockWall(), emissive: new THREE.Color("#3a2c22") }) : lam({ map: plaster("#86a6b8") }), trimM = lam({ color: B ? "#f2f2ee" : "#e6d6b4" }), woodM = lam({ color: B ? "#8b97a6" : "#34506a" });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 14), lam({ map: B ? carpet() : woodPlanks("#8a6040", 8, [4, 4]) }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = 2; floor.receiveShadow = true; S.add(floor);
    const z0 = WALL_Z - 0.2, dl = DOOR_X - DOOR_W / 2, dr = DOOR_X + DOOR_W / 2, wz = WALL_Z + 0.05;
    if (B) {   // left of GX the back wall is a glass partition (sill 0.95 m, head 2.35 m) onto a second open office
      box(S, wallM, GX, dl, 0, 9, z0, WALL_Z); box(S, wallM, -8, GX, 0, 0.95, z0, WALL_Z); box(S, wallM, -8, GX, 2.35, 9, z0, WALL_Z);
      this.crowd = backOffice(S, wallM, trimM, z0);
    } else box(S, wallM, -8, dl, 0, 9, z0, WALL_Z); box(S, wallM, dr, 8, 0, 9, z0, WALL_Z); box(S, wallM, dl, dr, DOOR_H, 9, z0, WALL_Z);
    const wh = B ? 0.12 : 1.0;   // bright: a skirting board, not a dark wainscot
    box(S, woodM, -8, dl - 0.12, 0, wh, WALL_Z, wz); box(S, woodM, dr + 0.12, 8, 0, wh, WALL_Z, wz);
    box(S, trimM, dl - 0.12, dl, 0, DOOR_H + 0.12, z0, WALL_Z + 0.08); box(S, trimM, dr, dr + 0.12, 0, DOOR_H + 0.12, z0, WALL_Z + 0.08); box(S, trimM, dl - 0.12, dr + 0.12, DOOR_H, DOOR_H + 0.12, z0, WALL_Z + 0.08);
    box(S, lam({ color: "#e0cc9a", emissive: new THREE.Color("#4a3418") }), dl - 1, dr + 1, 0, 3.2, -6, -5.9); box(S, lam({ color: "#5a4a3a" }), dl - 1, dr + 1, 0, 0.01, -6, z0);
    if (B) closeRoom(S, trimM, WALL_Z, 3.9, lam({ map: ceilTiles(), color: "#ffffff", emissive: new THREE.Color("#55534f") })); else closeRoom(S, trimM, WALL_Z);
    // two desks with chairs, a mug, the phone, a sign by the door, the calendar
    const deskM = lam({ color: "#a8946e" }), chM = lam({ color: "#3d5f9a" });
    for (const dx of [-1.3, 0.2]) {
      box(S, deskM, dx - 0.7, dx + 0.7, 0.72, 0.77, -1.15, -0.5); box(S, deskM, dx - 0.68, dx + 0.68, 0.1, 0.72, -1.13, -1.1);   // top + modesty panel
      for (const sx of [-0.65, 0.65]) box(S, deskM, dx + sx - 0.03, dx + sx + 0.03, 0, 0.72, -0.56, -0.5);
      box(this.chairs, chM, dx - 0.24, dx + 0.24, 0.42, 0.48, -1.7, -1.22); box(this.chairs, chM, dx - 0.24, dx + 0.24, 0.48, 1.0, -1.76, -1.7); box(this.chairs, lam({ color: "#2a2a30" }), dx - 0.03, dx + 0.03, 0, 0.42, -1.5, -1.44);
    }
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16), lam({ color: "#e0e6ea" })); mug.position.set(0.5, 0.82, -0.7); S.add(mug, this.chairs);
    this.ph.group.rotation.x = -Math.PI / 2; this.ph.group.rotation.z = 0.25; this.ph.group.position.set(-1.15, 0.775, -0.78); S.add(this.ph.group);
    this.cal.group.position.set(0.95, 1.85, wz); S.add(this.cal.group);
    const sg = sign("OFFICE 3", "", 0.4); sg.position.set(dr + 0.45, 1.75, wz + 0.01); S.add(sg);
    // the plant (its own group: it wilts and recovers, and stays in colour when the room is ghostified)
    plant(this.plantG, 0, 0, 1.7); this.plantG.position.set(-2.35, 0, -2.4);
    this.plantG.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial; if (m?.color && m.color.g > m.color.r * 1.15) this.leaves.push({ m, c: m.color.clone() }); });
    // light
    this.spot.position.set(-0.6, 3.3, -0.9); this.spot.target.position.set(-0.9, 0.4, -1.3); this.spot.castShadow = true; this.spot.shadow.mapSize.set(2048, 2048); this.spot.shadow.bias = -0.0004;
    this.hall.position.set(DOOR_X, 2.0, -4.6);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.2) })); bulb.position.copy(this.spot.position);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: "#140d0a" })); cord.position.set(-0.6, 3.8, -0.9);
    if (B) {   // bright: the light comes from the ceiling panels, plus a low warm sun through a window off screen-left
      dressOffice(S, wz);
      const sun = this.sun; sun.position.set(-7.5, 4.6, 2.2); sun.target.position.set(-0.4, 1.1, -3); sun.map = windowCookie();
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; this.root.add(sun, sun.target);
    } else S.add(bulb, cord);
    for (const c of [this.ana, this.ben, this.kit, this.cleaner]) this.cast.add(c.group);
    this.root.add(this.set, this.plantG, this.cast, this.hemi, this.spot, this.spot.target, this.hall);
  }
  /** 0 = healthy green, 1 = dry and drooping */
  wilt(k: number) {
    const dry = new THREE.Color("#8a7a3a");
    for (const l of this.leaves) l.m.color.copy(l.c).lerp(dry, k);
    this.plantG.scale.set(1 + 0.08 * k, 1 - 0.28 * k, 1 + 0.08 * k);
  }
}

/** watering can held in the left hand (design units), pouring toward screen-left while `pour` > 0 */
const can = (g: CanvasRenderingContext2D, x: number, y: number, pour: number, t: number) => {
  g.save(); g.translate(x, y); g.rotate(-0.35 * pour);
  g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = INK;
  g.fillStyle = "#4a8a8a"; g.beginPath(); g.roundRect(-34, 0, 68, 58, 10); g.fill(); g.stroke();             // body (hangs below the hand)
  g.beginPath(); g.moveTo(-30, 18); g.lineTo(-92, -22); g.lineWidth = 12; g.stroke(); g.lineWidth = 6; g.strokeStyle = "#4a8a8a"; g.stroke();   // spout
  g.strokeStyle = INK; g.beginPath(); g.arc(0, 0, 22, Math.PI, 0); g.stroke();                               // handle
  g.restore();
  if (pour > 0.3) {                                                                                           // water falling from the spout
    const sx = x - 92 * Math.cos(0.35 * pour) + 6, sy = y - 22 - 10;
    g.fillStyle = "rgba(140,200,255,0.9)";
    for (let i = 0; i < 9; i++) { const k = ((t * 2.2 + i / 9) % 1); g.beginPath(); g.arc(sx - 30 * k - 6 * Math.sin(i), sy + 260 * k * k + 40 * k, 6 - 3 * k, 0, 7); g.fill(); }
  }
};

const animate = (o: Office, s: number, t: number, f: number, cam: THREE.Vector3): { st: ShotState; mood: [MoodName, MoodName, number] } => {
  const tn = f / FPS;   // voice clock, for the acting tracks
  const sit = (c: Card3D, who: Outfit, x: number, seed: number, expr: Expr, extra: Partial<Parameters<typeof bodyFront>[2]> = {}, swaps: number[] = []) => {
    const id = idle(t, seed);
    c.place(x, -1.45, cam, 0.35);                                   // on the chair seat
    c.draw((p) => bodyFront(p, who, { mode: "sit", expr, blink: blinkAt(f, seed, swaps), seed, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, look: id.look, facing: 0.1, ...extra }), 1);
  };
  const walk = (c: Card3D, who: Outfit, x0: number, x1: number, z: number, t0: number, t1: number, seed: number, expr: Expr, swaps: number[] = [], over?: (p: Pen) => void) => {
    const k = clamp01((t - t0) / (t1 - t0)), x = x0 + (x1 - x0) * k, dist = Math.abs(x - x0), CYCLE = 2 * 370 * 0.85 * SU;
    c.place(x, z, cam, 0, x1 < x0);
    c.draw((p) => { bodySide(p, who, { mode: k < 1 ? "march" : "stand", phase: (dist / CYCLE) % 1, stride: 0.85, stomp: 1.0, expr, blink: blinkAt(f, seed, swaps), seed }); over?.(p); }, x1 < x0 ? 1 : -1);
  };
  for (const c of [o.ana, o.ben, o.kit, o.cleaner]) c.group.visible = false;
  o.chairs.visible = s < 4;                                            // pushed in for the night
  ghostify(o.set, 0);
  if (s >= 3) o.cal.set(9, 0);                                         // later shots: the days have passed (each render chunk starts fresh)
  if (s === 0) {                                                       // wide: a normal office, the plant in the corner
    o.wilt(0); o.cal.set(3, 0);
    sit(o.ana, ANA, -1.3, 4, ACT.ana0.at(tn), {}, ACT.ana0.swaps); sit(o.ben, BEN, 0.2, 9, ACT.ben0.at(tn), { hands: gesture("chin", 1, t) }, ACT.ben0.swaps);
    const id = idle(t, 5); o.kit.place(0.7, -2.25, cam);   // 0.95 was half off the right edge (viewer audit)
    o.kit.draw((p) => bodyFront(p, KIT, { mode: "stand", expr: ACT.kit0.at(tn), blink: blinkAt(f, 5, ACT.kit0.swaps), seed: 5, facing: -0.4, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash }), 1);
    const p = ease(t / 1.4);   // camera rule: move into place, then hold while they act
    return { st: { cam: [-0.6, 1.5, 7.4 - 0.4 * p], look: [-0.7, 1.1, -1.4], cInf: 3 }, mood: ["normal", "normal", 0] };
  }
  if (s === 1) {                                                       // the calendar keeps tearing: days pass
    const k = (t - 3.2) / 0.75, day = 3 + Math.max(0, Math.floor(k));
    o.cal.set(day, k < 0 ? 0 : clamp01((k - Math.floor(k)) * 2.2)); o.wilt(0.15 * Math.max(0, day - 3));
    return { st: insert([0.95, 1.8, WALL_Z + 0.06], 1.25, [0.1, -0.12, 1], ease((t - 3) / 1.6), 9, 0.02), mood: ["normal", "lonely", clamp01((t - 3) / 3.2)] };
  }
  if (s === 2) {                                                       // everyone walks past it
    o.wilt(0.65); o.cal.set(8, 0);
    const notes = (p: Pen) => {
      if (tn < 4.3) return;
      for (let i = 0; i < 3; i++) {
        const age = ((tn - 4.3) * 0.9 + i / 3) % 1, g = p.g;
        g.save(); g.globalAlpha = Math.min(1, 4 * (1 - age)) * Math.min(1, 6 * age); g.translate(330 + 70 * i + 30 * Math.sin(6 * age + i), 230 - 190 * age); g.scale(0.55, 0.55);
        fxNote(p, i % 2); g.restore();
      }
    };
    walk(o.kit, KIT, -2.1, -0.2, -0.1, 6.2, 9.0, 5, ACT.kit2.at(tn), ACT.kit2.swaps, notes);
    sit(o.ana, ANA, -1.3, 4, ACT.ana2.at(tn), {}, ACT.ana2.swaps);
    return { st: { cam: [0.9, 1.35, 3.6 - 0.15 * Math.min(1, t - 6.2)], look: [-2.0, 0.95, -2.1], cInf: 5 }, mood: ["lonely", "lonely", 0] };
  }
  if (s === 3) {                                                       // the team chat: lunch, meetings, mugs... never the plant
    o.wilt(0.8);
    return { st: topDown([-1.15, 0.775, -0.78], 0.62 - 0.06 * Math.min(1, t - 9.6), 0.3, 5), mood: ["lonely", "lonely", 0] };
  }
  if (s === 4) {                                                       // night: the cleaner comes in
    o.wilt(1);
    const puff = (p: Pen) => { const u = (t - 12.6) / 0.6; if (u <= 0 || u >= 1) return; p.g.save(); p.g.translate(150, 790); fxPuff(p, u); p.g.restore(); };
    const kx = clamp01((t - 12.6) / 2.6), kz = clamp01((t - 12.6) / 0.9);
    const cx = DOOR_X + (-0.5 - DOOR_X) * kx, cz = -3.3 + 1.3 * kz, dist = Math.abs(cx - DOOR_X) + 1.3 * kz, CYC = 2 * 370 * 0.85 * SU;
    const walking = kx < 1, idc = idle(t, 6);
    o.cleaner.place(cx, cz, cam);
    o.cleaner.draw((p) => { bodyFront(p, CLEANER, { mode: walking ? "march" : "stand", phase: (dist / CYC) % 1, lift: 45, expr: ACT.cln4.at(tn), blink: blinkAt(f, 6, ACT.cln4.swaps), seed: 6, facing: 0.35, tilt: walking ? 0 : idc.tilt, headTilt: idc.headTilt }); puff(p); }, 1);
    const k4 = 0.06 * ease(clamp01((t - 12.4) / 2.8)), c4: [number, number, number] = [-3.15 + 0.4 * k4, 1.05, -1.2 - 0.2 * k4];
    return { st: { cam: c4, look: [cx, 1.0, cz], cInf: 5 }, mood: ["eerie", "eerie", 0] };
  }
  // watering; on "For eleven years" the room fades to a pale drawing and only the plant and the cleaner keep their colour
  const pour = spring((t - 15.5) / 0.4), years = clamp01((t - YEARS) / 0.6);
  o.wilt(1 - ease(clamp01((t - 15.8) / 2.6))); ghostify(o.set, years);
  const id = idle(t, 6), hand = { x: -72, y: 0.3, front: true }, expr: Expr = ACT.cln5.at(tn);
  o.cleaner.place(-1.92, -2.05, cam);
  o.cleaner.draw((p) => {
    bodyFront(p, CLEANER, { mode: "stand", expr, blink: expr === "smile_closed" ? 0 : blinkAt(f, 6, ACT.cln5.swaps), seed: 6, facing: -0.45, tilt: id.tilt - 3 * pour, headTilt: id.headTilt - 6, squash: id.squash, look: -0.6, hands: { L: hand } });
    const [hx, hy] = handPoint(CLEANER, hand, 6, -0.45);
    can(p.g, hx, hy + 6, pour, t);
    for (const [dt, sx, sy] of [[0, 70, 150], [0.12, 500, 110], [0.24, 530, 330], [0.36, 40, 380]] as const) {   // sparkles on "eleven years"
      const u = (tn - 10.5 - dt) / 0.55; if (u <= 0 || u >= 1) continue;
      p.g.save(); p.g.translate(sx - 80, sy - 80); p.g.scale(0.32, 0.32); fxBurst(p, u, "#ffe36a", 8, 30, 220); p.g.restore();
    }
  }, 1);
  return { st: { cam: [-3.0, 1.45, 0.75 - 0.35 * ease((t - 15.2) / 2.5)], look: [-2.15, 1.15, -2.2], cInf: 9 }, mood: ["eerie", "normal", clamp01((t - 15.4) / 1.4)] };
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.45, luminanceThreshold: 1.2, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
const shotAt = (t: number) => { let s = 0; for (let i = 0; i < SHOTS.length; i++) if (t >= SHOTS[i]) s = i; return s; };

const Inner: React.FC<{ shot?: number }> = ({ shot }) => {
  const f = useCurrentFrame(), t = tw(f / FPS), s = shot ?? shotAt(t);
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
  const cam = camera as THREE.PerspectiveCamera;
  const first = animate(o, s, t, f, cam.position);                     // camera first, so the cards turn to the right place
  cam.position.set(...first.st.cam);
  const { st, mood } = animate(o, s, t, f, cam.position);
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 80 }, ...mood);
  o.hall.intensity = s === 4 ? 22 : 4;
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.set(...st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = st.cInf; fx.grain.seed = f;
  return (<><primitive object={o.root} dispose={null} />{post}</>);
};

const Captions: React.FC<{ t: number }> = ({ t }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H); capWords(g, CHUNKS, t); }, [t]);   // voice time, not story time
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

/** shot change i starts at new time twInv(SHOTS[i]); during the next DISSOLVE frames the old shot is drawn on top, fading out */
const dissolveAt = (f: number): { from: number; k: number } | null => {
  for (let i = 1; i < SHOTS.length; i++) { const f0 = Math.round(twInv(SHOTS[i]) * FPS); if (f >= f0 && f < f0 + DISSOLVE) return { from: i - 1, k: (f - f0 + 0.5) / DISSOLVE }; }
  return null;
};
// for tools/audit (what the viewer actually sees per beat)
export { animate, Office, tw, twInv, shotAt, ACT, FPS, SHOTS };
const GL = { antialias: false, stencil: false, toneMappingExposure: 1.12 } as const;
export const PlantStory: React.FC = () => {
  const f = useCurrentFrame(), dz = dissolveAt(f);
  return (
    <AbsoluteFill style={{ background: "#1a1420" }}>
      <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 60 }}>
        <Inner />
      </ThreeCanvas>
      {dz && (
        <AbsoluteFill style={{ opacity: 1 - ease(dz.k) }}>
          <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 60 }}>
            <Inner shot={dz.from} />
          </ThreeCanvas>
        </AbsoluteFill>
      )}
      <Captions t={f / FPS} />
      <Audio src={staticFile("plant/mix.wav")} />
    </AbsoluteFill>
  );
};
