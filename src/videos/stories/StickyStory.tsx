// StickyStory "The Glue That Failed": the true story of the sticky note (facts + sources in public/sticky/SCRIPT.md).
// Built on the PlantStory office (lit 3D set, ink pass, lens blur, grade) with room-lit cards that cast real shadows,
// white glossy faces in the waltz face style. Every beat is timed to public/sticky/words.json (+ VO offset).
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, handPoint, Expr, FrontOpts, Outfit, Pen, fxNote, fxBurst } from "../bridge/toon";
import { idle, blinkAt, ease, spring, wobble, gesture } from "../bridge/life";
import { person } from "../bridge/people";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { applyMood, MoodName } from "../bridge/moods3d";
import { lam } from "../bridge/look3d";
import { sign } from "../bridge/inserts3d";
import { ShotState, insert } from "../bridge/shots3d";
import { Office } from "./PlantStory";

const FPS = 30, W = 1080, H = 1920, VO = 0.3;
export const STICKY_FRAMES = Math.round(74.4 * FPS);
const v = (s: number) => s + VO;   // word time (words.json) -> video time
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ---- cast (our own characters), white glossy faces, waltz face style ----
const look = (o: Outfit, over: Partial<Outfit> = {}): Outfit => ({ ...o, skin: "#e9eef9", faceStyle: "waltz", browK: 1.4, cheeks: false, freckles: false, ...over });
const SPENCER = look(person(5), { top: "doctor", jacket: "#f2f2ee" });   // the chemist, lab coat
const ART = look(person(9));                                              // the choir singer
const BOSS = look(person(4));

// ---- shots: [start (video s), id] ----
const SH: [number, string][] = [
  [0, "hook"], [v(4.4), "fall"], [v(6.2), "lab"], [v(8.3), "micro"], [v(15.0), "nobody"], [v(21.0), "choir"], [v(29.5), "stay"],
  [v(34.8), "boss"], [v(39.7), "lucky"], [v(42.0), "unlucky"], [v(45.3), "press"], [v(51.7), "because"], [v(54.6), "boise"],
  [v(62.3), "launch"], [v(67.1), "today"],
];
const shotAt = (t: number) => { let i = 0; for (let k = 0; k < SH.length; k++) if (t >= SH[k][0]) i = k; return i; };

// ---- sticky notes: one pool of yellow squares on the back wall, desks and side walls, revealed in order ----
const NOTE = 0.13, YEL = ["#ffe45c", "#ffd84a", "#fff07a", "#ffcf3f"];
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
class Notes {
  g = new THREE.Group(); wall: THREE.Mesh[] = []; rain: THREE.Mesh[] = [];
  constructor() {
    const geo = new THREE.PlaneGeometry(NOTE, NOTE), mats = YEL.map((c) => lam({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.12), side: THREE.DoubleSide }));
    for (let i = 0; i < 320; i++) {
      const m = new THREE.Mesh(geo, mats[i % 4]); m.receiveShadow = true;
      // back wall (skip the door 1.35..2.45), then the desk tops
      if (i < 260) {
        let x = -3.6 + 7.2 * rnd(i, 1); if (x > 1.25 && x < 2.55) x = x < 1.9 ? 1.2 : 2.6;
        m.position.set(x, 0.75 + 1.85 * rnd(i, 2), -2.985 + 0.0005 * i); m.rotation.z = (rnd(i, 3) - 0.5) * 0.35;
      } else {
        const dx = i % 2 ? -1.3 : 0.2; m.position.set(dx - 0.6 + 1.2 * rnd(i, 4), 0.773 + 0.0004 * i, -1.1 + 0.55 * rnd(i, 5)); m.rotation.x = -Math.PI / 2; m.rotation.z = rnd(i, 6) * 6.3;
      }
      // the first ones go where the camera sees them: Art's desk, Spencer's corner
      this.wall.push(m); this.g.add(m);
    }
    for (let i = 0; i < 90; i++) { const m = new THREE.Mesh(geo, mats[i % 4]); m.castShadow = true; this.rain.push(m); this.g.add(m); }
  }
  /** show the first n wall/desk notes (each pops in with a little scale overshoot) */
  show(n: number) { this.wall.forEach((m, i) => { const k = clamp01(n - i); m.visible = k > 0; m.scale.setScalar(k > 0 ? spring(k * 0.6) : 1); }); }
  /** notes fluttering down from the ceiling (free samples raining on the town), 0 = none */
  fall(t: number, on: boolean) {
    this.rain.forEach((m, i) => {
      m.visible = on; if (!on) return;
      const per = 2.2 + rnd(i, 7) * 1.4, ph = ((t + rnd(i, 8) * per) % per) / per;
      m.position.set(-2.2 + 3.6 * rnd(i, 9) + 0.25 * Math.sin(t * 2 + i), 3.0 - 3.0 * ph, -2.6 + 3.2 * rnd(i, 10));
      m.rotation.set(0.6 * Math.sin(t * 3 + i), t * (1 + rnd(i, 11)), 0.5 * Math.cos(t * 2.5 + i));
    });
  }
}

/** micro-insert prop: a sheet resting on tiny sticky spheres on the lower sheet; lift 0..1 peels the top sheet off */
class Micro {
  g = new THREE.Group(); top: THREE.Group;
  constructor() {
    const paper = lam({ color: "#f4f1e8" }), glue = new THREE.MeshLambertMaterial({ color: "#ffe680", emissive: new THREE.Color("#5a4410") });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.006, 0.26), paper); base.receiveShadow = true; this.g.add(base);
    for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 18, 12), glue); s.position.set(-0.17 + 0.0425 * i, 0.021, -0.07 + 0.07 * j); s.castShadow = true; this.g.add(s);
    }
    this.top = new THREE.Group(); const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.004, 0.26), lam({ color: "#ffe45c" })); sheet.position.x = 0.21; sheet.castShadow = true;
    this.top.add(sheet); this.top.position.set(-0.21, 0.041, 0); this.g.add(this.top);
  }
  lift(k: number) { this.top.rotation.z = 1.1 * k; this.top.position.y = 0.041 + 0.05 * k; }
}

// ---- 2D props drawn on a character's card ----
const bookAt = (p: Pen, o: Outfit, seed: number, t: number, drop: number) => {
  const [x, y] = handPoint(o, { x: 0, y: 0.5 }, seed), g = p.g;
  g.save(); g.translate(x, y - 6); g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#271c22";
  g.fillStyle = "#7a2a2a"; g.beginPath(); g.roundRect(-62, -40, 124, 70, 6); g.fill(); g.stroke();          // cover
  g.fillStyle = "#f6f0e0"; g.beginPath(); g.roundRect(-56, -46, 54, 68, 4); g.fill(); g.stroke(); g.beginPath(); g.roundRect(2, -46, 54, 68, 4); g.fill(); g.stroke();
  g.lineWidth = 2.5; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-48, -32 + 12 * i); g.lineTo(-10, -32 + 12 * i); g.moveTo(10, -32 + 12 * i); g.lineTo(48, -32 + 12 * i); g.stroke(); }
  // the bookmark: sticks up out of the pages, or falls away (drop 0..1) tumbling
  const by = -60 + 330 * drop * drop, bx = 30 + 40 * drop, r = 2.4 * drop;
  g.save(); g.translate(bx, by); g.rotate(r); g.fillStyle = drop > 0 ? "#f4f1e8" : "#ffe45c"; g.lineWidth = 4; g.fillRect(-9, -22, 18, 44); g.strokeRect(-9, -22, 18, 44); g.restore();
  g.restore();
  void t;
};
const noteOn = (p: Pen, o: Outfit, seed: number, hx: number, hy: number, k: number) => {
  if (k <= 0) return;
  const [x, y] = handPoint(o, { x: hx, y: hy }, seed), g = p.g, s = 46 * spring(k * 0.7);
  g.save(); g.translate(x, y); g.rotate(-0.12); g.fillStyle = "#ffe45c"; g.strokeStyle = "#271c22"; g.lineWidth = 4;
  g.fillRect(-s / 2, -s / 2, s, s); g.strokeRect(-s / 2, -s / 2, s, s); g.restore();
};

type Act = { expr: Expr; opts?: Partial<FrontOpts> };
const pose = (o: Outfit, seed: number, t: number, f: number, a: Act, swaps: number[]): FrontOpts => {
  const id = idle(t, seed);
  return { mode: "stand", expr: a.expr, seed, look: id.look, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, blink: a.expr === "shock" ? 0 : blinkAt(f, seed, swaps), ...a.opts };
};
const SWAPS = SH.map(([s]) => Math.round(s * FPS));

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
const animate = (o: Office, n: Notes, mi: Micro, signs: Record<string, THREE.Object3D>, hookPaper: THREE.Mesh, t: number, f: number, cam: THREE.Vector3): { st: ShotState; mood: [MoodName, MoodName, number] } => {
  const s = SH[shotAt(t)][1], t0 = SH[shotAt(t)][0], lt = t - t0;
  const sp = o.kit, art = o.ben, boss = o.ana;
  for (const c of [o.ana, o.ben, o.kit, o.cleaner]) c.group.visible = false;
  for (const k in signs) signs[k].visible = false;
  hookPaper.visible = false; mi.g.visible = false; n.fall(t, false);
  o.cal.set(t > v(21) ? 12 : 3, 0);   // stateless per frame (render chunks start fresh): years have passed after "for years"
  n.wall[7].position.set(-0.55, 1.75, -2.985 + 0.0035); n.wall[7].rotation.set(0, 0, 0.1);   // the note that lets go at the end
  const notesAt = (k: number) => n.show(k);
  notesAt(0);
  const draw = (c: typeof sp, who: Outfit, seed: number, a: Act, extra?: (p: Pen) => void) => c.draw((p) => { bodyFront(p, who, pose(who, seed, t, f, a, SWAPS)); extra?.(p); }, 1);

  if (s === "hook" || s === "fall") {
    // 1968: the chemist proud of his paper on the wall; then it slides off and drops
    signs.y1968.visible = true; hookPaper.visible = true;
    const k = s === "fall" ? ramp(t, v(5.0), v(5.9)) : 0;
    hookPaper.position.set(-1.05 + 0.1 * k, 1.5 - 1.49 * k * k, -2.985 + 0.4 * k); hookPaper.rotation.set(-1.5 * k * k, 0, 0.6 * k);
    sp.place(-0.5, -2.2, cam);
    const proud = s === "hook";
    draw(sp, SPENCER, 5, proud ? { expr: t > v(2.9) ? "smug" : "smile", opts: { hands: { L: { x: -38, y: 0.8 }, R: { x: 38, y: 0.8 } } } }
      : { expr: t > v(5.0) ? (t > v(5.9) ? "pained" : "shock") : "smug", opts: { look: -0.7, hands: t > v(5.0) ? { L: { x: -55, y: 0.25 }, R: { x: 55, y: 0.25 } } : { L: { x: -38, y: 0.8 }, R: { x: 38, y: 0.8 } } } });
    const p = ease(t / 4.4);
    return proud ? { st: { cam: [-0.55, 1.35, 1.2 - 0.9 * p], look: [-0.75, 1.25, -2.5], cInf: 6 }, mood: ["normal", "normal", 0] }
      : { st: { cam: [-0.65, 1.1, 0.0 - 0.15 * lt], look: [-0.85, 0.9, -2.5], cInf: 8, roll: 0.06 * Math.sin(lt) }, mood: ["normal", "normal", 0] };
  }
  if (s === "lab") {
    // Spencer Silver at 3M: the office, he sits at his desk with the boss and Art nearby
    sp.place(0.2, -1.45, cam, 0.35); boss.place(-1.3, -1.45, cam, 0.35); art.place(1.0, -2.0, cam);
    draw(sp, SPENCER, 5, { expr: "smile", opts: { mode: "sit", facing: 0.1 } });
    draw(boss, BOSS, 4, { expr: "neutral", opts: { mode: "sit", facing: 0.15 } });
    draw(art, ART, 9, { expr: "neutral", opts: { facing: -0.4 } });
    const p = ease(lt / 2.1);
    return { st: { cam: [-0.5, 1.5, 6.6 - 0.6 * p], look: [-0.4, 1.0, -1.3], cInf: 2 }, mood: ["normal", "normal", 0] };
  }
  if (s === "micro") {
    // the glue up close: tiny sticky bubbles, the sheet touches each at one point, holds... then lets go
    mi.g.visible = true; mi.lift(ease(ramp(t, v(14.2), v(14.9))) - 0.12 * ease(ramp(t, v(13.0), v(13.4))) * (1 - ramp(t, v(13.6), v(14.1))));
    const p = ease(lt / 6.5);
    return { st: insert([0.35, 0.81, -0.8], 0.75 - 0.25 * p, [0.25, 0.42, 1], 0, 12, 0.03), mood: ["normal", "normal", 0] };
  }
  if (s === "nobody") {
    // he shows everyone; shrugs. "For years": the calendar tears and tears behind him
    sp.place(-0.35 + 0.25 * ease(ramp(t, v(15.0), v(15.9))), -1.95, cam); boss.place(-1.15, -2.05, cam); art.place(0.55, -2.05, cam);
    const show = { hands: { R: { x: 60, y: 0.15 } } };
    draw(sp, SPENCER, 5, { expr: t > v(18.9) ? "stern" : t > v(16.6) ? "nervous" : "grin", opts: { ...show, facing: t > v(18.9) ? 0.5 : -0.2 } }, (p) => noteOn(p, SPENCER, 5, 64, 0.08, 1));
    const shrug = t > v(16.6) ? { hands: { L: { x: -58, y: 0.25 }, R: { x: 58, y: 0.25 } } } : {};
    draw(boss, BOSS, 4, { expr: t > v(16.6) ? "smug" : "neutral", opts: { ...shrug, facing: 0.4 } });
    draw(art, ART, 9, { expr: t > v(16.6) ? "nervous" : "neutral", opts: { ...shrug, facing: -0.4 } });
    const yr = ramp(t, v(18.9), v(21.0)); o.cal.set(3 + Math.floor(yr * 9), (yr * 9) % 1);
    const p = ease(lt / 6);
    return { st: { cam: [-0.15, 1.35, 2.8 - 0.5 * p], look: [-0.25, 1.15, -2.2], cInf: 5 }, mood: ["normal", "lonely", ramp(t, v(16.6), v(18.5))] };
  }
  if (s === "choir" || s === "stay") {
    // Art sings in the choir; the bookmark slips out mid-song. Then the useless glue: it stays, and peels off clean
    art.place(-0.4, -1.9, cam);
    const choir = s === "choir", drop = choir ? ease(ramp(t, v(26.6), v(27.6))) : 0;
    const hold = { hands: { L: { x: -22, y: 0.5, front: true }, R: { x: 22, y: 0.5, front: true } } };
    const expr: Expr = choir ? (t > v(27.9) ? "shock" : "whistle") : t > v(33.0) ? "relief" : t > v(31.6) ? "grin" : t > v(30.2) ? "stern" : "neutral";
    draw(art, ART, 9, { expr, opts: { ...hold, headTilt: choir && t < v(26.6) ? 5 * Math.sin(t * 2.4) : 0 } }, (p) => {
      bookAt(p, ART, 9, t, drop);
      if (choir && t < v(27.9)) for (let i = 0; i < 3; i++) {
        const age = ((t - v(21.5)) * 0.8 + i / 3) % 1, g = p.g;
        g.save(); g.globalAlpha = Math.min(1, 4 * (1 - age)) * Math.min(1, 6 * age); g.translate(360 + 60 * i + 25 * Math.sin(6 * age + i), 250 - 170 * age); g.scale(0.5, 0.5); fxNote(p, i % 2); g.restore();
      }
      if (!choir && t > v(31.6) && t < v(32.6)) { p.g.save(); p.g.translate(250, 330); p.g.scale(0.35, 0.35); fxBurst(p, (t - v(31.6)) / 1.0, "#ffe36a", 8, 30, 220); p.g.restore(); }
    });
    const p = ease(lt / 3);
    return choir ? { st: { cam: [-0.4, 1.45, 0.4 - 0.5 * p], look: [-0.4, 1.2, -1.9], cInf: 13 }, mood: ["eerie", "normal", 0.55] }
      : { st: { cam: [-0.4, 1.3, -0.35 - 0.25 * p], look: [-0.4, 1.05, -1.9], cInf: 14 }, mood: ["normal", "normal", 0] };
  }
  if (s === "boss") {
    // notes on reports for his boss; the boss sticks one back (on Art)
    boss.place(-1.3, -1.45, cam, 0.35); art.place(-0.55, -0.9, cam);
    notesAt(260 + 4 * ramp(t, v(35.9), v(36.6)));
    n.wall.slice(0, 260).forEach((m) => (m.visible = false));
    draw(boss, BOSS, 4, { expr: t > v(38.4) ? "smug" : "neutral", opts: { mode: "sit", facing: 0.3, hands: t > v(38.4) && t < v(39.4) ? { R: { x: 70, y: -0.1 } } : undefined } });
    draw(art, ART, 9, { expr: t > v(38.9) ? "nervous" : "smile", opts: { facing: -0.5, hands: t < v(37.6) ? { L: { x: -55, y: 0.45 } } : undefined } }, (p) => noteOn(p, ART, 9, 0, -0.72, ramp(t, v(38.9), v(39.2))));
    const p = ease(lt / 4.9);
    return { st: { cam: [-0.7, 1.3, 1.6 - 0.4 * p], look: [-0.95, 0.95, -1.1], cInf: 7 }, mood: ["normal", "normal", 0] };
  }
  if (s === "lucky") {
    // everyone at 3M wanted them: notes pop up all over the office
    notesAt(320 * ease(ramp(t, v(40.0), v(41.8))));
    sp.place(0.2, -1.45, cam, 0.35); boss.place(-1.3, -1.45, cam, 0.35); art.place(0.95, -2.0, cam);
    draw(sp, SPENCER, 5, { expr: "grin", opts: { mode: "sit" } }); draw(boss, BOSS, 4, { expr: "smile", opts: { mode: "sit" } });
    draw(art, ART, 9, { expr: "laugh", opts: { hands: { L: { x: -62, y: -0.95 }, R: { x: 62, y: -0.95 } } } });
    return { st: { cam: [-0.5, 1.6, 6.4 - 0.3 * ease(lt / 2.3)], look: [-0.4, 1.1, -1.4], cInf: 2 }, mood: ["normal", "normal", 0] };
  }
  if (s === "unlucky") {
    // ... nobody outside had ever seen one: the empty hallway beyond the door
    notesAt(320);
    return { st: { cam: [1.9, 1.5, 0.9 - 0.25 * ease(lt / 3.3)], look: [1.9, 1.3, -5.5], cInf: 3 }, mood: ["lonely", "lonely", 0] };
  }
  if (s === "press") {
    // 1977, Press 'n Peel in four cities: the shop sign, then the two of them waiting by an untouched stack
    signs.press.visible = true; notesAt(0);
    sp.place(-1.95, -2.35, cam); art.place(-0.95, -2.35, cam);
    const flop = t > v(50.0);
    draw(sp, SPENCER, 5, { expr: flop ? "nervous" : "grin", opts: flop ? {} : { hands: { R: { x: 70, y: -0.2 } } } });
    draw(art, ART, 9, { expr: flop ? "pained" : "smile", opts: flop ? { hands: gesture("chin", 1, t) } : {} });
    const p = ease(ramp(t, v(46.4), v(49.6)));
    return { st: { cam: [-1.45 - 0.05 * p, 1.75 - 0.35 * p, -1.0 + 1.3 * p], look: [-1.45, 1.75 - 0.5 * p, -2.95], cInf: 6 }, mood: ["normal", "lonely", ramp(t, v(50.0), v(51.0))] };
  }
  if (s === "because") {
    // because nobody needs one until they've used one: Spencer thinks it through
    sp.place(-0.5, -1.9, cam);
    draw(sp, SPENCER, 5, { expr: t > v(53.6) ? "smug" : "neutral", opts: { hands: gesture("chin", 1, t), look: 0.5 } });
    return { st: { cam: [-0.5, 1.45, -0.55 - 0.15 * ease(lt / 2.9)], look: [-0.5, 1.3, -1.9], cInf: 14 }, mood: ["lonely", "normal", ramp(t, v(52.2), v(53.8))] };
  }
  if (s === "boise") {
    // 1978, Boise, Idaho: free samples rain down; nine out of ten want more
    signs.boise.visible = true; n.fall(t, t > v(58.6));
    sp.place(-0.75, -1.9, cam); art.place(0.15, -1.9, cam);
    const yes = t > v(59.8);
    draw(sp, SPENCER, 5, { expr: yes ? "laugh" : "grin", opts: yes ? { hands: { L: { x: -62, y: -0.95 }, R: { x: 62, y: -0.95 } } } : { hands: { R: { x: 70, y: 0.05 } } } });
    draw(art, ART, 9, { expr: yes ? "grin" : "smile", opts: yes ? { wave: 0.5 + 0.5 * Math.sin(t * 8) } : {} });
    const p = ease(lt / 7.7);
    return { st: { cam: [-0.3, 1.3, 2.3 - 0.6 * p], look: [-0.3, 1.3, -2.4], cInf: 6 }, mood: ["normal", "normal", 0] };
  }
  if (s === "launch") {
    // 1980, across America, a new name: the wall fills up
    signs.y1980.visible = true; notesAt(260 * ease(ramp(t, v(63.2), v(66.6))));
    sp.place(-0.75, -1.6, cam); art.place(0.15, -1.6, cam);
    draw(sp, SPENCER, 5, { expr: t > v(65.9) ? "grin" : "smile" }); draw(art, ART, 9, { expr: t > v(65.9) ? "laugh" : "smile" });
    const p = ease(lt / 4.8);
    return { st: { cam: [-0.3, 1.4, 1.2 + 2.6 * p], look: [-0.3, 1.45, -2.9], cInf: 3 }, mood: ["normal", "normal", 0] };
  }
  // today: every office on Earth. Not bad for a glue that couldn't hold on (one note lets go and drops)
  notesAt(320);
  const last = n.wall[7], k = ease(ramp(t, v(71.6), v(72.6)));
  last.position.set(-0.55 + 0.15 * k, 1.75 - 1.74 * k * k, -2.985 + 0.6 * k); last.rotation.set(-1.4 * k * k, 0, 0.8 * k);
  sp.place(-0.95, -2.3, cam); art.place(0.35, -1.45, cam, 0.35); boss.place(-1.3, -1.45, cam, 0.35);
  draw(sp, SPENCER, 5, { expr: t > v(72.2) ? "smug" : "smile", opts: { look: t > v(71.6) ? 0.6 : 0, hands: { L: { x: -38, y: 0.8 }, R: { x: 38, y: 0.8 } } } });
  draw(art, ART, 9, { expr: "smile", opts: { mode: "sit" } }); draw(boss, BOSS, 4, { expr: "neutral", opts: { mode: "sit" } });
  const p = ease(lt / 7);
  return t < v(69.7) ? { st: { cam: [-0.4, 1.7, 6.8 - 0.4 * p], look: [-0.4, 1.2, -1.6], cInf: 2 }, mood: ["normal", "normal", 0] }
    : { st: { cam: [-0.7, 1.4, 0.2 - 0.2 * ease((t - v(69.7)) / 4)], look: [-0.75, 1.3, -2.6], cInf: 8 }, mood: ["normal", "normal", 0] };
};

const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.45, luminanceThreshold: 1.2, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.65 });
  const mip = b.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const W3 = useMemo(() => {
    const o = new Office(); o.wilt(0); o.cal.set(3, 0); o.ph.group.visible = false;
    for (const c of [o.ana, o.ben, o.kit]) c.lit();
    o.spot.shadow.camera.layers.enable(NOINK);   // cards live on NOINK: let the shadow map see them
    const n = new Notes(), mi = new Micro(); mi.g.position.set(0.35, 0.775, -0.8);
    const signs: Record<string, THREE.Object3D> = { y1968: sign("1968", "", 0.42, "#2f5fa8"), y1980: sign("1980", "", 0.42, "#c0392b"), press: sign("PRESS 'N PEEL", "1977", 0.7, "#2f8a5f"), boise: sign("BOISE, IDAHO", "1978", 0.7, "#8a4f2f") };
    signs.y1968.position.set(0.1, 1.95, -2.94); signs.y1980.position.set(-0.3, 2.35, -2.94); signs.press.position.set(-1.45, 1.75, -2.94); signs.boise.position.set(-0.3, 2.3, -2.94);
    const hookPaper = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), lam({ color: "#f6f3ea", side: THREE.DoubleSide })); hookPaper.castShadow = true;
    o.root.add(n.g, mi.g, hookPaper, ...Object.values(signs));
    return { o, n, mi, signs, hookPaper };
  }, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }), bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  Pen.gloss = 0.9;
  const { o, n, mi, signs, hookPaper } = W3;
  const first = animate(o, n, mi, signs, hookPaper, t, f, cam.position); cam.position.set(...first.st.cam);
  const { st, mood } = animate(o, n, mi, signs, hookPaper, t, f, cam.position);
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 95 }, ...mood);
  o.hemi.intensity *= 0.7;
  const [kx, ky] = [wobble(t, v(5.9), 0.02, 9), wobble(t, v(31.8), 0.012, 9)];   // small kicks: the paper hits the floor, "stayed"
  cam.position.set(st.cam[0] + kx, st.cam[1] + ky, st.cam[2]); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.set(...st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = st.cInf;
  return (<><primitive object={o.root} dispose={null} />{post}</>);
};

const GL = { antialias: false, stencil: false, toneMappingExposure: 1.12 } as const;
export const StickyStory: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1420" }}>
    <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 60 }}>
      <Inner />
    </ThreeCanvas>
    <Audio src={staticFile("sticky/mix.wav")} />
  </AbsoluteFill>
);
