// JapanStory "Why Japan Doesn't Fire You" (facts + sources in public/japan/SCRIPT.md), ~88 s, English VO + English captions.
// Sets: the PlantStory office (desks, door), plus three new rooms built off to the side of it in the same scene:
// a window nook (madogiwa), a bare grey "expulsion room" (oidashibeya) and a small courtroom. Cast from castlib (Dan,
// the boss, Maya, Leo) as room-lit cards (res 2.4) that cast real shadows. The voice is played paragraph by paragraph
// with acting pauses in between (VO paragraphs from public/japan/paras.json), every beat timed to the word clock.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { bodyFront, bodySide, handPoint, Expr, FrontOpts, Outfit, Pen } from "../bridge/toon";
import { idle, beatsFrom, blinkAt, ease, spring, wobble, gesture, jolt } from "../bridge/life";
import { SU } from "../bridge/cast";
import { InkPass, NOINK } from "../bridge/ink";
import { LensBlur, GrainEffect, SharpenEffect } from "../bridge/lensblur";
import { GradeEffect, GRADE_ROOM } from "../bridge/grade";
import { applyMood, MoodName } from "../bridge/moods3d";
import { lam, prop, box, plaster, woodPlanks, canvasTex, closeRoom } from "../bridge/look3d";
import { sign, doc } from "../bridge/inserts3d";
import { ShotState, insert, frame, V3, HEAD_Y } from "../bridge/shots3d";
import { Card3D } from "../bridge/card3d";
import { CAST } from "../bridge/castlib";
import { capWords, chunkWords, Word } from "../bridge/captions";
import { Office } from "./PlantStory";
import { Inserts } from "./japanInserts";
import WORDS_RAW from "../../../public/japan/words.json";
import PARAS from "../../../public/japan/paras.json";

const FPS = 30, W = 1080, H = 1920;
// ---- voice clock -> video clock: each paragraph starts after the previous one plus an acting pause ----
const LEAD = 1.8, GAPS = [1.4, 1.2, 2.0, 0.9, 1.6, 2.2, 1.4, 1.3, 1.4], TAIL = 2.6;
const P = PARAS as [number, number, number][];
const PV: number[] = []; P.forEach(([a, b], k) => PV.push(k ? PV[k - 1] + (P[k - 1][1] - P[k - 1][0]) + GAPS[k - 1] : LEAD));
export const JAPAN_FRAMES = Math.round((PV[P.length - 1] + P[P.length - 1][1] - P[P.length - 1][0] + TAIL) * FPS);
const paraOf = (w: number) => { let k = 0; for (let i = 0; i < P.length; i++) if (w >= P[i][0] - 0.05) k = i; return k; };
/** voice time (words.json) -> video time */
const v = (w: number) => { const k = paraOf(w); return PV[k] + (w - P[k][0]); };
/** word index -> video time of that word */
const WR = WORDS_RAW as [number, string, number][];
const vw = (i: number) => v(WR[i][0]);
const WORDS: Word[] = WR.map(([s, w]) => [v(s), w]);
const CHUNKS = chunkWords(WORDS, 3, 16);
const BEATS = beatsFrom(WORDS.map(([s, w]) => [s - 2 / 30, w] as [number, string]));   // acting lands 2 f before the word
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ramp = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));

// ---- cast ----
const DAN = CAST.dan.o, BOSS = CAST.boss.o, MAYA = CAST.maya.o, LEO = CAST.leo.o;

// ---- shots: [start (video s), id]; paragraph starts from PV, mid-paragraph cuts on word indices (see words.json) ----
// one picture per sentence: the office scenes are cut with close-up inserts (japanInserts.ts) on the key words
const SH: [number, string][] = [
  [0, "tower"], [vw(2), "hook"], [vw(6), "screen"], [vw(10), "clock"], [vw(15), "lunch"], [vw(19), "japan"],
  [PV[1], "law"], [vw(26), "stamp"], [vw(31), "book"], [vw(44), "article"], [vw(54), "invalid"],
  [PV[2], "fired"], [vw(66), "court1"], [vw(73), "back"], [vw(78), "envelope"],
  [PV[3] - 0.4, "quiet"],
  [PV[4], "window"], [vw(102), "nothing"], [vw(107), "planner"], [vw(109), "intray"], [vw(111), "tumble"],
  [PV[5], "room"], [vw(121), "tasks"], [vw(129), "days"], [vw(135), "giveup"],
  [PV[6], "quit"],
  [PV[7], "report"], [vw(164), "rooms"], [vw(172), "denied"],
  [PV[8], "court2"],
  [PV[9], "bored"], [vw(201), "roomsOut"],
];
const shotAt = (t: number) => { let i = 0; for (let k = 0; k < SH.length; k++) if (t >= SH[k][0]) i = k; return i; };
const SWAPS = SH.map(([s]) => Math.round(s * FPS));

// ---- extra sets, off to the side of the office (same scene, own lamps) ----
const NOOK_X = 14, ROOM_X = 28, COURT_X = -14, TOWER_X = 120;
class Extras {
  g = new THREE.Group(); mug: THREE.Group; puddle: THREE.Mesh; tube: THREE.Mesh; roomLamp: THREE.PointLight; gavel: THREE.Group;
  paper: THREE.Mesh; letter: THREE.Mesh; stampDoc: THREE.Mesh; art16: THREE.Mesh; invalid: THREE.Mesh; backpay: THREE.Mesh; tokyo: THREE.Mesh;
  nookSign: THREE.Mesh; roomSign: THREE.Mesh; stack: THREE.Group; lamps: THREE.SpotLight[] = [];
  ins = new Inserts(vw); weed: THREE.Mesh;
  constructor() {
    const G = this.g; G.add(this.ins.g);
    // office additions: a coffee mug on Dan's desk (it tips over), a TOKYO sign, wall signs that pop in
    this.mug = new THREE.Group();
    const mugM = prop("#f2f2ee"), cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 18), mugM); cup.position.y = 0.05; cup.castShadow = true;
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.04, 18), prop("#5a3420")); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.092;
    this.mug.add(cup, coffee); this.mug.position.set(0.48, 0.77, -0.82); G.add(this.mug);
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), prop("#6a3e24")); this.puddle.rotation.x = -Math.PI / 2; this.puddle.position.set(0.36, 0.772, -0.8); G.add(this.puddle);
    const pin = (m: THREE.Mesh, x: number, y: number, z = -2.94) => { m.position.set(x, y, z); G.add(m); return m; };
    this.tokyo = pin(sign("TOKYO", "", 0.5, "#c0392b"), -0.6, 2.25);
    this.art16 = pin(sign("ARTICLE 16", "LABOR CONTRACT ACT", 0.62, "#2f5fa8"), -1.3, 1.95);
    this.invalid = pin(sign("INVALID", "", 0.55, "#c83a3a"), -0.2, 1.75);
    this.backpay = pin(sign("+ BACK PAY", "", 0.55, "#2f8a5f"), 0.4, 2.0);
    // boss desk papers: the resignation letter and the clean paperwork; the news report
    this.letter = doc("RESIGNATION", 6, "", 0.22); this.letter.rotation.x = -Math.PI / 2; G.add(this.letter);
    this.stampDoc = doc("RESIGNATION", 6, "APPROVED", 0.22); this.stampDoc.rotation.x = -Math.PI / 2; G.add(this.stampDoc);
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), lam({ map: canvasTex(420, 560, (c) => {
      c.fillStyle = "#f3efe4"; c.fillRect(0, 0, 420, 560); c.fillStyle = "#271c22"; c.textAlign = "center";
      c.font = "900 54px sans-serif"; c.fillText("BUSINESS", 210, 70); c.fillRect(24, 88, 372, 5);
      c.font = "900 40px sans-serif"; ["REPORT: 200", "STAFF MOVED TO", "'EXPULSION", "ROOMS'"].forEach((l, i) => c.fillText(l, 210, 150 + i * 48));
      c.fillStyle = "rgba(39,28,34,0.25)"; for (let i = 0; i < 9; i++) c.fillRect(30, 360 + i * 20, i % 4 === 3 ? 200 : 360, 8);
      c.font = "700 20px sans-serif"; c.fillStyle = "rgba(39,28,34,0.7)"; c.fillText("2024 · company denies claims", 210, 345);
    }) }));
    this.paper.rotation.x = -Math.PI / 2; this.paper.position.set(-1.25, 0.775, -0.75); this.paper.rotation.z = 0.12; G.add(this.paper);

    // window nook (madogiwa): back wall with a big window onto a bright city sky, one desk, a chair, a dead plant
    const N = new THREE.Group(); N.position.x = NOOK_X; G.add(N);
    const nWall = lam({ map: plaster("#a9b8c0") }), trim = prop("#e6d6b4");
    const nf = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), lam({ map: woodPlanks("#8a6040", 8, [3, 3]) })); nf.rotation.x = -Math.PI / 2; nf.position.z = 1; nf.receiveShadow = true; N.add(nf);
    const wx0 = -1.1, wx1 = 1.1, wy0 = 0.85, wy1 = 2.45;
    box(N, nWall, -5, wx0, 0, 4, -3.2, -3); box(N, nWall, wx1, 5, 0, 4, -3.2, -3); box(N, nWall, wx0, wx1, 0, wy0, -3.2, -3); box(N, nWall, wx0, wx1, wy1, 4, -3.2, -3);
    for (const x of [wx0, 0, wx1]) box(N, trim, x - 0.04, x + 0.04, wy0, wy1, -3.12, -2.98);
    for (const y of [wy0, wy1]) box(N, trim, wx0 - 0.06, wx1 + 0.06, y - 0.04, y + 0.04, -3.12, -2.96);
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.6), new THREE.MeshBasicMaterial({ map: canvasTex(512, 340, (c) => {
      const gr = c.createLinearGradient(0, 0, 0, 340); gr.addColorStop(0, "#7fb6e8"); gr.addColorStop(1, "#d8ecf8"); c.fillStyle = gr; c.fillRect(0, 0, 512, 340);
      c.fillStyle = "#9cb2c6"; for (let i = 0; i < 14; i++) { const w = 26 + (i * 37) % 30, h = 90 + (i * 53) % 150; c.fillRect(i * 38 - 8, 340 - h, w, h); }
      c.fillStyle = "#b8c8d6"; for (let i = 0; i < 10; i++) { const h = 60 + (i * 71) % 90; c.fillRect(i * 55 + 12, 340 - h, 40, h); }
    }) })); sky.position.set(0, 1.6, -3.6); sky.layers.set(NOINK); N.add(sky);
    box(N, prop("#a8946e"), -0.65, 0.65, 0.72, 0.77, -2.15, -1.5); box(N, prop("#a8946e"), -0.63, 0.63, 0.1, 0.72, -2.13, -2.1);
    for (const sx of [-0.6, 0.6]) box(N, prop("#a8946e"), sx - 0.03, sx + 0.03, 0, 0.72, -1.56, -1.5);
    closeRoom(N, trim, -3);
    this.nookSign = sign("MADOGIWA-ZOKU", "window-side tribe", 0.62, "#8a4f2f"); this.nookSign.position.set(-1.75, 1.8, -2.95); N.add(this.nookSign);
    const nl = new THREE.SpotLight("#fff4e0", 60, 12, 0.9, 0.6, 2); nl.position.set(0.3, 2.6, -3.3); nl.target.position.set(0, 0.4, -1.2); nl.castShadow = true; nl.shadow.mapSize.set(1024, 1024); nl.shadow.bias = -0.0004;
    N.add(nl, nl.target); this.lamps.push(nl);
    // a tumbleweed (a scribbled ball of twigs) that rolls across the empty desk on "Nothing to do"
    this.weed = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(256, 256, (c) => {
      c.strokeStyle = "#8a6a3a"; c.lineCap = "round"; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 70; i++) { c.lineWidth = 3 + 4 * r(); c.beginPath(); const a = r() * 6.3, rr = 40 + 70 * r(); c.arc(128 + 18 * (r() - 0.5), 128 + 18 * (r() - 0.5), rr, a, a + 1 + 2 * r()); c.stroke(); }
      c.strokeStyle = "#5a4224"; for (let i = 0; i < 18; i++) { c.lineWidth = 3; c.beginPath(); const a = r() * 6.3; c.arc(128, 128, 30 + 80 * r(), a, a + 0.9); c.stroke(); }
    }) }));
    this.weed.visible = false; this.weed.layers.set(NOINK); N.add(this.weed);

    // expulsion room (oidashibeya): bare grey walls, one desk pushed against the wall, a flickering tube light
    const R = new THREE.Group(); R.position.x = ROOM_X; G.add(R);
    // lonely but clean: flat cool blue-grey paint (no mottled smudges), a paler floor
    const grey = lam({ color: "#aebdc7", emissive: new THREE.Color("#1e2a33") }), lino = lam({ color: "#a3aab0" });
    const rf = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), lino); rf.rotation.x = -Math.PI / 2; rf.position.z = 0.5; rf.receiveShadow = true; R.add(rf);
    box(R, grey, -2.4, 2.4, 0, 3.4, -3.2, -3); box(R, grey, -2.6, -2.4, 0, 3.4, -3.2, 3); box(R, grey, 2.4, 2.6, 0, 3.4, -3.2, 3);
    box(R, prop("#cfd3d6"), -2.4, 2.4, 3.4, 3.5, -3.2, 3);
    const dk = prop("#b9b4a8");
    box(R, dk, -0.55, 0.55, 0.72, 0.76, -3.0, -2.45); box(R, dk, -0.53, 0.53, 0.1, 0.72, -2.99, -2.96);
    for (const sx of [-0.5, 0.5]) box(R, dk, sx - 0.025, sx + 0.025, 0, 0.72, -2.5, -2.45);
    this.stack = new THREE.Group();   // a pile of pointless forms that grows during "pointless tasks"
    for (let i = 0; i < 18; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.29), lam({ color: i % 2 ? "#f6f3ea" : "#ecece4" })); s.position.y = 0.006 + i * 0.013; s.rotation.y = (i % 3 - 1) * 0.05; s.castShadow = true; this.stack.add(s); }
    this.stack.position.set(0.32, 0.76, -2.72); R.add(this.stack);
    this.tube = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.4, 3.6) })); this.tube.position.set(0, 3.35, -1.6); this.tube.layers.set(NOINK); R.add(this.tube);
    this.roomLamp = new THREE.PointLight("#e8f2ff", 9, 9, 2); this.roomLamp.position.set(0, 3.1, -1.6); this.roomLamp.castShadow = true; this.roomLamp.shadow.mapSize.set(1024, 1024); R.add(this.roomLamp);
    this.roomSign = sign("ROOM 4B", "special assignment", 0.5, "#5a6a7a");   // our own label (not the euphemism other videos show) this.roomSign.position.set(1.45, 1.75, -2.95); R.add(this.roomSign);

    // courtroom: wood panels, a raised bench, a gavel on its block
    const C = new THREE.Group(); C.position.x = COURT_X; G.add(C);
    const panel = lam({ map: woodPlanks("#6a4a32", 6, [2, 1]) }), bench = prop("#5a3a24");
    const cf = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), lam({ color: "#7a5a44" })); cf.rotation.x = -Math.PI / 2; cf.position.z = 0.5; cf.receiveShadow = true; C.add(cf);
    box(C, panel, -3, 3, 0, 4, -3.2, -3); box(C, bench, -1.4, 1.4, 0, 1.15, -2.4, -1.6); box(C, prop("#7a5236"), -1.5, 1.5, 1.15, 1.22, -2.45, -1.5);
    const seal = sign("COURT", "", 0.5, "#5a3a24"); seal.position.set(0, 2.45, -2.95); C.add(seal);
    this.gavel = new THREE.Group();
    const gm = prop("#4a2a18"), head = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 18), gm); head.rotation.z = Math.PI / 2; head.castShadow = true;
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.3, 10), gm); handle.position.set(0, 0, 0.15); handle.rotation.x = Math.PI / 2;
    const g2 = new THREE.Group(); g2.add(head, handle); g2.position.set(0, 0.06, -0.14); this.gavel.add(g2);
    const block = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.04, 20), gm); block.position.set(0.0, 1.24, -1.85); block.castShadow = true; C.add(block);
    this.gavel.position.set(0.0, 1.26, -1.71); C.add(this.gavel);
    const cl = new THREE.SpotLight("#ffe2b8", 70, 12, 0.8, 0.5, 2); cl.position.set(-0.8, 3.2, 0.2); cl.target.position.set(0, 1.0, -1.8); cl.castShadow = true; cl.shadow.mapSize.set(1024, 1024); cl.shadow.bias = -0.0004;
    C.add(cl, cl.target); this.lamps.push(cl);

    // Tokyo street: a tall glass office tower (Dan's company), two neighbours, a road, a sky with a far skyline
    const T = new THREE.Group(); T.position.x = TOWER_X; G.add(T);
    const facade = (cols: number, rows: number, glass: [string, string], frame: string, seed: number, stone = false) => canvasTex(512, 1024, (c) => {
      c.fillStyle = frame; c.fillRect(0, 0, 512, 1024);
      const cw = 512 / cols, rh = 1024 / rows; let s = seed;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
        const x = k * cw + (stone ? cw * 0.22 : 3), y = r * rh + (stone ? rh * 0.2 : 3), w = cw * (stone ? 0.56 : 1) - (stone ? 0 : 6), h = rh * (stone ? 0.6 : 1) - (stone ? 0 : 6);
        const g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, glass[0]); g.addColorStop(1, glass[1]); c.fillStyle = g; c.fillRect(x, y, w, h);
        if (rnd() < 0.12) { c.fillStyle = "rgba(255,226,160,0.55)"; c.fillRect(x, y, w, h); }          // a lit office
        else if (rnd() < 0.25) { c.fillStyle = "rgba(255,255,255,0.18)"; c.fillRect(x, y, w * 0.4, h); } // sky glint
      }
      if (!stone) { c.fillStyle = "rgba(255,255,255,0.10)"; c.beginPath(); c.moveTo(0, 1024); c.lineTo(512, 300); c.lineTo(512, 520); c.lineTo(0, 1024); c.fill(); }   // big diagonal reflection
    });
    const tower = (x: number, z: number, w: number, h: number, d: number, tex: THREE.Texture, crown?: string) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam({ map: tex })); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; T.add(m);
      if (crown) box(T, lam({ color: crown }), x - w / 2 - 0.3, x + w / 2 + 0.3, h, h + 1.2, z - d / 2 - 0.3, z + d / 2 + 0.3);
      return m;
    };
    tower(0, -32, 16, 58, 14, facade(8, 30, ["#5f8fbf", "#a9cbe6"], "#d9dee4", 7), "#c7ccd2");                  // the company
    box(T, lam({ map: facade(6, 3, ["#7aa4c8", "#bcd7ec"], "#cfd5dc", 9) }), -6, 6, 58, 64, -37, -27);           // stepped crown
    box(T, prop("#9aa2ab"), -0.25, 0.25, 64, 74, -32.25, -31.75);                                      // mast
    box(T, lam({ map: facade(10, 1, ["#4d6a86", "#9fbcd6"], "#3a4350", 2) }), -8.2, 8.2, 0, 5.5, -39.2, -24.8);   // glass lobby, door frames
    box(T, prop("#e9ecef"), -4, 4, 5.5, 6.0, -24.8, -22.5);                                            // entrance canopy
    const corp = sign("MIRAI CORP.", "", 9, "#c0392b"); corp.position.set(0, 9.6, -24.85); T.add(corp);
    tower(-23, -38, 18, 44, 14, facade(6, 18, ["#c9b48e", "#e6d6b4"], "#efe6d2", 3, true), "#d8cbb0");            // stone neighbour
    tower(22, -36, 15, 38, 12, facade(7, 20, ["#3d4f63", "#6f8aa3"], "#2e3946", 5), "#3a4654");                  // dark neighbour
    const road = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), lam({ map: canvasTex(256, 256, (c) => {
      c.fillStyle = "#5c6168"; c.fillRect(0, 0, 256, 256); c.fillStyle = "#eef0f2"; for (let i = 0; i < 8; i++) c.fillRect(i * 32 + 6, 0, 18, 256);   // crossing
    }, [10, 1]) })); road.rotation.x = -Math.PI / 2; road.position.z = 5; road.receiveShadow = true; T.add(road);
    box(T, prop("#b9b2a6"), -80, 80, 0, 0.18, -24.8, -17);                                             // pavement
    for (const lx of [-14, 14]) { box(T, prop("#3a4048"), lx - 0.12, lx + 0.12, 0, 7, -18.3, -18.06); box(T, prop("#3a4048"), lx - 0.12, lx + 1.6, 6.9, 7.1, -18.3, -18.06); }
    const city = new THREE.Mesh(new THREE.PlaneGeometry(520, 360), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 720, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, "#5fa2e0"); g.addColorStop(0.75, "#cfe6f6"); g.addColorStop(1, "#e8f2f8"); c.fillStyle = g; c.fillRect(0, 0, 1024, 720);
      c.fillStyle = "rgba(255,255,255,0.9)"; for (const [x, y, s] of [[160, 140, 1], [620, 90, 1.3], [880, 200, 0.8]]) { c.beginPath(); for (const [dx, dy, rr] of [[0, 0, 34], [40, -14, 42], [86, 0, 32], [44, 12, 36]]) c.arc(x + dx * s, y + dy * s, rr * s, 0, 7); c.fill(); }
      c.fillStyle = "#a9bccd"; for (let i = 0; i < 26; i++) { const w = 28 + (i * 37) % 34, h = 60 + (i * 53) % 120; c.fillRect(i * 40 - 6, 720 - h, w, h); }
    }) })); city.position.set(0, 120, -140); city.layers.set(NOINK); T.add(city);
    const sun = new THREE.SpotLight("#fff1dc", 2.6, 0, 0.55, 0.3, 0); sun.position.set(30, 70, 30); sun.target.position.set(0, 15, -30);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; T.add(sun, sun.target); this.lamps.push(sun);
  }
  /** pop-in scale for wall signs (0 hidden .. 1 shown with a little overshoot) */
  pop(m: THREE.Object3D, k: number) { m.visible = k > 0; m.scale.setScalar(k > 0 ? spring(k * 0.7) : 1); }
}

/** hit: time of a big reaction beat -> a startle hop (anticipation dip, hop, head wobble) and a pop of rays */
type Act = { expr: Expr; opts?: Partial<FrontOpts>; hit?: number };
/** the coworkers behind the glass react to what happens in the office (redrawn only when their reaction changes) */
let crowdKey = "";
const crowdReact = (o: Office, t: number, react: Expr | null, tHit: number, look: number) => {
  const step = react ? Math.min(o.crowd.length, Math.floor((t - tHit) / 0.12) + 1) : 0;   // they turn one after another
  const key = `${react}|${step}|${look}`; if (key === crowdKey) return; crowdKey = key;
  o.crowd.forEach((m, i) => {
    const on = react && i < step;
    m.card.draw((p) => bodyFront(p, m.who, { mode: m.sit ? "sit" : "stand", expr: on ? react! : m.expr, seed: m.seed, blink: 0, facing: on ? 0.35 * look : m.facing, look: on ? look : 0.5 * Math.sign(m.facing) }), 1);
  });
};
const pose = (seed: number, t: number, f: number, a: Act): FrontOpts => {
  const id = idle(t, seed, BEATS);   // hold still, act on the beats of the narration
  return { mode: "stand", expr: a.expr, seed, look: id.look, tilt: id.tilt, headTilt: id.headTilt, squash: id.squash, headFacing: (a.opts?.facing ?? 0) + id.head,
    blink: a.expr === "shock" ? 0 : blinkAt(f, seed, SWAPS), ...a.opts };
};
/** a 2D sheet of paper held in a hand (the resignation letter) */
const sheetAt = (p: Pen, o: Outfit, seed: number, hx: number, hy: number) => {
  const [x, y] = handPoint(o, { x: hx, y: hy }, seed), g = p.g;
  g.save(); g.translate(x, y); g.rotate(-0.15); g.fillStyle = "#fdfcf7"; g.strokeStyle = "#271c22"; g.lineWidth = 4.5;
  g.fillRect(-26, -46, 52, 70); g.strokeRect(-26, -46, 52, 70); g.fillStyle = "rgba(39,28,34,0.35)"; for (let i = 0; i < 4; i++) g.fillRect(-18, -34 + i * 12, i === 3 ? 22 : 36, 4);
  g.restore();
};

const fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
// head points for the camera presets: seated at a desk (card raised 0.35 m, legs folded) and standing
const SIT_Y = 1.25;
const BOSS_DESK: V3 = [-1.3, SIT_Y, -1.45], DAN_DESK: V3 = [0.2, SIT_Y, -1.45];
type Out = { st: ShotState; mood: [MoodName, MoodName, number] };
const animate = (o: Office, x: Extras, t: number, f: number, cam: THREE.Vector3): Out => {
  const i = shotAt(t), s = SH[i][1], t0 = SH[i][0], lt = t - t0;
  const dan = o.ben, boss = o.ana, maya = o.kit, leo = o.cleaner;
  for (const c of [dan, boss, maya, leo]) c.group.visible = false;
  for (const m of [x.tokyo, x.art16, x.invalid, x.backpay, x.letter, x.stampDoc]) m.visible = false;
  x.nookSign.visible = true; x.roomSign.visible = true; x.weed.visible = false;
  x.paper.visible = t >= PV[7] - 0.05;   // the news report is not on the desk before the story gets to it
  const dur = (SH[i + 1]?.[0] ?? JAPAN_FRAMES / FPS) - t0, ist = x.ins.shot(s, t, lt, dur);
  if (ist) return { st: ist, mood: ["normal", "normal", 0] };
  // stateless props (render chunks start fresh): mug upright unless the spill shot has happened
  const spill = ease(ramp(t, vw(5) - 0.1, vw(5) + 0.35));
  x.mug.rotation.z = 1.45 * spill; x.mug.position.x = 0.48 - 0.05 * spill; x.puddle.visible = spill > 0.3; x.puddle.scale.setScalar(Math.max(0.01, ease(ramp(t, vw(5) + 0.2, vw(9)))));
  x.stack.children.forEach((c, k) => (c.visible = k < 3 + Math.floor(15 * ramp(t, vw(126), vw(134)))));
  x.gavel.rotation.x = 0;
  const flick = s === "room" || s === "tasks" || s === "giveup" || s === "bored" ? (Math.sin(t * 37) > 0.93 || (t % 3.7) < 0.08 ? 0.35 : 1) : 1;
  x.roomLamp.intensity = 9 * flick; (x.tube.material as THREE.MeshBasicMaterial).color.setScalar(3.4 * flick);
  const draw = (c: Card3D, who: Outfit, seed: number, a: Act, extra?: (p: Pen) => void) => {
    const j = a.hit !== undefined && t > a.hit - 0.15 && t < a.hit + 1.2 ? jolt(t, a.hit) : null;
    if (j) c.group.position.y -= j.hop * SU * (a.opts?.mode === "sit" ? 0.45 : 1);
    c.draw((p) => {
      const o = pose(seed, t, f, a); if (j) o.squash = (o.squash ?? 0) + j.squash;
      bodyFront(p, who, o);
      const u = a.hit !== undefined ? (t - a.hit) / 0.45 : -1;
      if (u > 0 && u < 1) {   // short yellow rays around the head (no flash disc: it covered the face)
        const hc = a.opts?.mode === "sit" ? 566 : 291, e = 1 - (1 - u) ** 3;
        for (let k = 0; k < 10; k++) {
          const an = (k / 10) * Math.PI * 2 + 0.3, r0 = 150 + 20 * e, r1 = r0 + 70 * e * (k % 2 ? 0.7 : 1) * (1 - 0.4 * u);
          p.poly([[300 + r0 * Math.cos(an + 0.07), hc + r0 * Math.sin(an + 0.07)], [300 + r1 * Math.cos(an), hc + r1 * Math.sin(an)], [300 + r0 * Math.cos(an - 0.07), hc + r0 * Math.sin(an - 0.07)]], "#ffd84a", Math.max(2, 5 * (1 - u)));
        }
      }
      extra?.(p);
    }, 1);
  };
  if (o.crowd.length) {   // the glass wall: who is watching, and how they react
    const r: [Expr | null, number, number] = s === "fired" ? ["shock", vw(64), 1] : s === "back" ? ["grin", t0 + 1.3, 1] : s === "quit" ? ["sad", vw(146), 1] : s === "hook" ? ["laugh", vw(5) + 0.2, 1] : [null, 0, 0];
    crowdReact(o, t, t >= r[1] ? r[0] : null, r[1], r[2]);
  }
  const sitAt = (c: Card3D, X: number, Z = -1.45) => c.place(X, Z, cam, 0.35);
  const gavelHit = (tHit: number) => { const k = t - tHit; x.gavel.rotation.x = k < -0.25 ? 0 : k < 0 ? -0.9 * ease((k + 0.25) / 0.25) : -0.9 * Math.exp(-14 * k) * Math.cos(10 * k) * (k < 0.08 ? 1 : 0.4); };
  const N = (v3: [number, number, number], X: number): [number, number, number] => [v3[0] + X, v3[1], v3[2]];

  switch (s) {
    case "tower": {   // establishing: street level in Tokyo, the camera tilts down the glass tower to its entrance
      const p = ease(lt / (SH[i + 1][0] - t0)), X = TOWER_X;
      return { st: { cam: [X + 5, 1.7, 24 - 4 * p], look: [X, 40 - 30 * p, -30], cInf: 1 }, mood: ["normal", "normal", 0] };
    }
    case "hook": {   // Dan at his desk, proud; then knocks the coffee over
      sitAt(dan, 0.2); sitAt(maya, -1.3);
      draw(dan, DAN, 4, { hit: vw(5), expr: t > vw(5) ? "nervous" : "smug", opts: { mode: "sit", facing: 0.1, hands: t > vw(4) && t < vw(6) ? { R: { x: 62, y: 0.55, front: true } } : undefined } });
      draw(maya, MAYA, 33, { expr: t > vw(6) ? "stern" : "neutral", opts: { mode: "sit", facing: 0.35, look: t > vw(5) ? 0.8 : 0 } });
      // open close and a little low (he is proud), slow push in; Dan on the left third so the mug sits in the frame
      return { st: frame(DAN_DESK, "mcu", { dir: [0.3, 1], third: -1, push: ease(lt / 5) }), mood: ["normal", "normal", 0] };
    }
    case "lunch": {   // "fired by lunch": the boss in the doorway, pointing out
      sitAt(dan, 0.2); boss.place(1.85, -2.6, cam);
      draw(dan, DAN, 4, { expr: "nervous", opts: { mode: "sit", facing: 0.4, look: 0.8 } });
      draw(boss, BOSS, 21, { expr: "stern", opts: { hands: gesture("point", spring((t - vw(16)) / 0.3), t), facing: -0.5 } });
      // power shot: low angle up at the boss in the doorway
      return { st: frame([1.85, HEAD_Y, -2.6], "low", { dir: [-0.35, 1], push: ease(lt / 2) }), mood: ["normal", "normal", 0] };
    }
    case "japan": {   // "But Dan works in Japan": TOKYO pops on the wall, Dan relaxes, the boss deflates
      x.pop(x.tokyo, ramp(t, vw(23) - 0.1, vw(23) + 0.4));
      sitAt(dan, 0.2); boss.place(1.0, -2.2, cam);
      draw(dan, DAN, 4, { hit: vw(23), expr: t > vw(23) ? "smug" : "neutral", opts: { mode: "sit", facing: 0.1 } });
      draw(boss, BOSS, 21, { expr: t > vw(23) ? "pained" : "stern", opts: { facing: -0.4, hands: t > vw(23) ? gesture("limp", 1, t) : undefined } });
      return { st: { cam: [0.0, 1.55, 4.6 - 0.4 * ease(lt / 2)], look: [0.0, 1.45, -2.0], cInf: 3 }, mood: ["normal", "normal", 0] };
    }
    case "law": case "article": {   // the boss at his desk tries; ARTICLE 16 on the wall, he reads it, sweats
      x.pop(x.art16, ramp(t, vw(32) - 0.1, vw(32) + 0.4));
      sitAt(boss, -1.3); dan.place(-0.35, -0.95, cam);
      const reading = s === "article";
      draw(boss, BOSS, 21, { hit: reading ? vw(42) : undefined, expr: reading ? (t > vw(42) ? "nervous" : "neutral") : "stern", opts: { mode: "sit", facing: reading ? -0.2 : 0.3, look: reading ? -0.6 : 0.6 } });
      draw(dan, DAN, 4, { expr: reading ? "smug" : "neutral", opts: { facing: -0.5, hands: reading ? { L: { x: -38, y: 0.8 }, R: { x: 38, y: 0.8 } } : undefined } });
      return reading ? { st: { cam: [-1.0, 1.95, 0.6 - 0.35 * ease(lt / 6)], look: [-1.25, 1.75, -2.9], cInf: 9 }, mood: ["normal", "normal", 0] }
        // the boss tries: close on him from screen-left, Dan out of frame
        : { st: frame(BOSS_DESK, "cu", { dir: [-0.45, 1], third: 1, push: ease(lt / 2.5) }), mood: ["normal", "normal", 0] };
    }
    case "invalid": {   // INVALID stamps onto the wall
      x.pop(x.art16, 1); x.pop(x.invalid, ramp(t, vw(57) - 0.15, vw(57) + 0.25));
      sitAt(boss, -1.3); dan.place(-0.35, -0.95, cam);
      draw(boss, BOSS, 21, { hit: vw(57), expr: t > vw(57) ? "pained" : "nervous", opts: { mode: "sit", facing: 0.2 } });
      draw(dan, DAN, 4, { expr: "smug", opts: { facing: -0.4 } });
      const kick = wobble(t, vw(57), 0.03, 9);
      return { st: { cam: [-0.75 + kick, 1.55, 1.9], look: [-0.75, 1.5, -2.5], cInf: 5 }, mood: ["normal", "normal", 0] };
    }
    case "fired": {   // "you're fired": the boss points at the door, Dan walks out
      sitAt(boss, -1.3);
      const out = ramp(t, vw(64) + 0.2, vw(65) + 1.0), xd = -0.3 + 2.2 * out;
      if (out < 0.97) dan.place(xd, -1.0 - 1.4 * out, cam, 0, false);
      draw(boss, BOSS, 21, { expr: t > vw(64) ? "stern" : "neutral", opts: { mode: "sit", facing: 0.4, hands: t > vw(64) ? { R: { x: 92, y: -0.05 } } : undefined } });
      dan.draw((p) => (out > 0 && out < 0.97 ? bodySide(p, DAN, { mode: "stroll", phase: (t * 1.2) % 1, expr: "pained", seed: 4, blink: blinkAt(f, 4, SWAPS) })
        : bodyFront(p, DAN, pose(4, t, f, { expr: "nervous", opts: { facing: 0.3 } }))), 1);
      // high angle looking down on the room: Dan is small as he is sent out
      // from high front-left: the boss on the left, Dan to his right, and Dan walks away to frame right
      return { st: { cam: [-3.0, 2.6, 2.6 - 0.25 * ease(lt / 2.4)], look: [-0.8, 0.95, -1.5], cInf: 4 }, mood: ["normal", "normal", 0] };
    }
    case "court1": case "court2": {   // the court: the gavel comes down for the worker
      const C = COURT_X, first = s === "court1";
      gavelHit(first ? vw(70) : vw(186));
      leo.place(C + 0.0, -2.75, cam);
      draw(leo, LEO, 41, { expr: "stern", opts: { hands: { R: { x: 40, y: 0.1, front: true } }, facing: 0.1 } });   // the judge behind the bench
      if (!first) { dan.place(C - 0.7, -0.6, cam); draw(dan, DAN, 4, { hit: vw(186), expr: t > vw(186) ? "laugh" : "nervous", opts: t > vw(186) ? { hands: gesture("hands_up", spring((t - vw(186)) / 0.3), t) } : {} }); }
      const k = first ? lt / (SH[i + 1][0] - t0) : lt / 4;
      return { st: first ? insert([C, 1.55, -2.2], 1.9 - 0.3 * ease(k), [0.15, 0.2, 1], 0, 7, 0.02) : { cam: [C - 0.3, 1.55, 2.6 - 0.4 * ease(k)], look: [C - 0.2, 1.35, -1.6], cInf: 5 }, mood: ["normal", "normal", 0] };
    }
    case "back": {   // Dan walks back in with a grin; BACK PAY pops
      x.pop(x.backpay, ramp(t, vw(78) - 0.1, vw(78) + 0.4));
      sitAt(boss, -1.3);
      const inK = ramp(t, t0, t0 + 1.4);
      dan.place(1.9 - 1.8 * inK, -2.4 + 1.3 * inK, cam, 0, inK < 1);
      dan.draw((p) => (inK < 1 ? bodySide(p, DAN, { mode: "stroll", phase: (t * 1.2) % 1, expr: "grin", seed: 4, blink: 0 })
        : bodyFront(p, DAN, pose(4, t, f, { expr: "laugh", opts: { hands: gesture("hands_up", spring((t - t0 - 1.4) / 0.3), t) } }))), 1);
      draw(boss, BOSS, 21, { expr: t > vw(78) ? "pained" : "shock", opts: { mode: "sit", facing: 0.3 } });
      // triumph: low angle on the spot he walks into, BACK PAY above him; he enters from frame right
      return { st: frame([0.1, HEAD_Y, -1.1], "low", { dir: [0.15, 1], third: -1, push: ease((lt - 1.4) / 2) }), mood: ["normal", "normal", 0] };
    }
    case "quiet": {   // "So companies found a quieter way": facepalm, then the idea (finger up, smug)
      sitAt(boss, -1.3);
      const idea = t > vw(84);
      draw(boss, BOSS, 21, { expr: idea ? "smug" : "pained", opts: { mode: "sit", facing: 0.15, hands: idea ? gesture("point_up", spring((t - vw(84)) / 0.3), t) : gesture("facepalm", 1, t) } });
      // close, with a slow roll into a dutch tilt as he hatches the plan
      return { st: frame(BOSS_DESK, "cu", { dir: [0.15, 1], push: ease(lt / 2.5), roll: 0.1 * ease(ramp(t, vw(84) - 0.3, vw(84) + 0.6)) }), mood: ["normal", "normal", 0] };
    }
    case "tumble": {   // "Nothing to do": a tumbleweed rolls across his empty desk; he watches it go by
      const X = NOOK_X, k = ramp(lt, 0.1, dur - 0.1), wx = -0.55 + 1.1 * k;   // stays inside the frame (half width ~0.34 m at the desk)
      sitAt(dan, X, -2.45);
      x.weed.visible = true; x.weed.position.set(wx, 0.77 + 0.15 + 0.04 * Math.abs(Math.sin(k * 14)), -1.75); x.weed.rotation.z = -k * 9;
      draw(dan, DAN, 4, { expr: "bored", opts: { mode: "sit", facing: 0, look: Math.max(-1, Math.min(1, wx / 0.7)), headTilt: -3 } });
      return { st: { cam: [X + 0.05, 0.98, -0.25], look: [X, 0.92, -1.9], cInf: 9 }, mood: ["normal", "lonely", 0.4] };
    }
    case "window": case "nothing": {   // the window seat: Dan alone by the window; colleagues walk past behind the glass wall line
      const X = NOOK_X; sitAt(dan, X, -2.45);
      x.pop(x.nookSign, s === "window" ? ramp(t, vw(98) - 0.1, vw(98) + 0.4) : 1);
      const idleDan: Act = s === "window" ? { expr: "neutral", opts: { mode: "sit", facing: -0.3, look: -0.7 } }
        : { expr: t > vw(111) ? "relief" : "neutral", opts: { mode: "sit", facing: 0, look: 0.2 * Math.sin(t * 0.7), headTilt: -4 } };
      draw(dan, DAN, 4, idleDan);
      const p = ease(lt / 6);
      return s === "window" ? { st: { cam: [X + 0.2, 1.5, 1.4 - 0.5 * p], look: [X, 1.3, -2.6], cInf: 4 }, mood: ["normal", "normal", 0] }
        : { st: { cam: [X - 0.1, 1.3, 0.2 - 0.3 * p], look: [X, 1.1, -2.45], cInf: 12 }, mood: ["normal", "lonely", 0.4 * p] };
    }
    case "room": case "tasks": case "giveup": case "bored": {   // the expulsion room: Dan's back to us at a desk facing a bare wall
      const X = ROOM_X, back = s === "room" || s === "bored";
      x.roomSign.visible = true;
      if (s === "tasks") { dan.place(X + 0.05, -2.15, cam); draw(dan, DAN, 4, { expr: "pained", opts: { facing: 0.5, hands: { R: { x: 58, y: 0.55 + 0.08 * Math.sin(t * 9), front: true } } } }); }
      else if (s === "giveup") { dan.place(X - 0.1, -2.1, cam); draw(dan, DAN, 4, { expr: "dazed", opts: { tilt: -6 * ease(lt / 2), headTilt: -10 * ease(lt / 2), hands: gesture("limp", 1, t) } }); }
      else { dan.place(X, -2.15, cam); draw(dan, DAN, 4, { expr: "neutral", opts: { back: true, idle: 0, tilt: s === "bored" ? -3 * ease(lt / 4) : 0 } }); }
      const p = ease(lt / (s === "bored" ? 5 : 3));
      if (s === "room") return { st: { cam: [X + 0.4, 1.7, 1.8 - 0.6 * p], look: [X, 1.2, -2.6], cInf: 4 }, mood: ["lonely", "lonely", 0] };
      if (s === "tasks") return { st: { cam: [X + 0.6, 1.4, 0.4 - 0.2 * p], look: [X + 0.15, 1.15, -2.4], cInf: 8 }, mood: ["lonely", "lonely", 0] };
      if (s === "giveup") return { st: { cam: [X - 0.1, 1.35, 0.5 - 0.3 * p], look: [X - 0.1, 1.2, -2.2], cInf: 9 }, mood: ["lonely", "lonely", 0] };
      return { st: { cam: [X, 1.5, 1.7 - 0.8 * p], look: [X, 1.25, -2.8], cInf: 6 }, mood: ["lonely", "lonely", 0] };
    }
    case "quit": {   // Dan hands in his letter; the boss smiles and stamps it
      sitAt(boss, -1.3); dan.place(-0.55, -0.95, cam);
      const handed = t > vw(146), stamped = t > vw(150);
      x.letter.visible = handed && !stamped; x.stampDoc.visible = stamped;
      for (const d of [x.letter, x.stampDoc]) d.position.set(-1.05, 0.776, -0.75);
      draw(dan, DAN, 4, { expr: handed ? "dazed" : "pained", opts: { facing: -0.5, hands: handed ? undefined : { L: { x: -66, y: 0.35 } } } }, handed ? undefined : (p) => sheetAt(p, DAN, 4, -66, 0.35));
      draw(boss, BOSS, 21, { hit: vw(150), expr: stamped ? "grin" : handed ? "smile" : "neutral", opts: { mode: "sit", facing: 0.3, hands: stamped && t < vw(151) ? { R: { x: 60, y: 0.55 + 0.2 * Math.max(0, Math.sin((t - vw(150)) * 16)), front: true } } : undefined } });
      // a touch high over the desk: both faces, the letter between them, slow push
      return { st: { cam: [-0.9, 1.95, 1.7 - 0.3 * ease(lt / 4)], look: [-0.95, 1.0, -1.0], cInf: 6 }, mood: ["normal", "normal", 0] };
    }
    case "report": {   // the news report on the boss's desk (insert)
      const p = ease(lt / (SH[i + 1][0] - t0));
      return { st: insert([-1.25, 0.78, -0.75], 0.75 - 0.2 * p, [0.05, 1, 0.35], 0, 10, 0.03), mood: ["normal", "normal", 0] };
    }
    case "denied": {   // "The company denied it": the boss, innocent shrug
      sitAt(boss, -1.3);
      draw(boss, BOSS, 21, { expr: "smug", opts: { mode: "sit", facing: 0.2, hands: gesture("shrug", spring((t - t0) / 0.3), t), look: 0.5 } });
      // innocent shrug: close, from screen-right, him on the left third
      return { st: frame(BOSS_DESK, "cu", { dir: [0.35, 1], third: -1, push: ease(lt / 2.4) }), mood: ["normal", "normal", 0] };
    }
  }
  return { st: { cam: [0, 1.5, 4], look: [0, 1.2, -2], cInf: 3 }, mood: ["normal", "normal", 0] };
};

const Inner: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  const { camera, scene } = useThree();
  const W3 = useMemo(() => {
    Card3D.res = 2.4; const o = new Office({ bright: true }); Card3D.res = 1.2;
    o.wilt(0); o.cal.set(4, 0); o.ph.group.visible = false;
    for (const c of [o.ana, o.ben, o.kit, o.cleaner]) c.lit(0.8);
    const x = new Extras(); o.root.add(x.g);
    o.spot.shadow.camera.layers.enable(NOINK);
    for (const l of x.lamps) l.shadow.camera.layers.enable(NOINK);
    x.roomLamp.shadow.camera.layers.enable(NOINK);
    return { o, x };
  }, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera), lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }), grade: new GradeEffect(GRADE_ROOM, 1),
    sharp: new SharpenEffect({ amount: 0.6 }), grain: new GrainEffect({ amount: 0.012, cellPx: 1.5 }),
  }), [camera, scene]);
  useEffect(() => () => InkPass.prototype.dispose.call(fx.ink), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.tone} dispose={null} /><primitive object={fx.grade} dispose={null} /><primitive object={fx.sharp} dispose={null} /><primitive object={fx.grain} dispose={null} />
    </EffectComposer>
  ), [fx]);
  const cam = camera as THREE.PerspectiveCamera;
  Pen.gloss = 0;
  const { o, x } = W3;
  const first = animate(o, x, t, f, cam.position); cam.position.set(...first.st.cam);
  const { st, mood } = animate(o, x, t, f, cam.position);
  const toOffice = (m: MoodName): MoodName => (m === "normal" ? "office" : m);   // the bright office set wants neutral shadows
  applyMood({ grade: fx.grade, hemi: o.hemi, lamp: o.spot, lampBase: 100 }, toOffice(mood[0]), toOffice(mood[1]), mood[2]);
  o.hemi.intensity *= 0.65;
  const far = SH[shotAt(t)][1] === "tower" ? 300 : 80; if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); }   // the street needs a far sky
  cam.position.set(...st.cam); cam.lookAt(...st.look); cam.rotateZ(st.roll ?? 0); cam.getWorldDirection(fwd);
  fx.lens.focus = Math.max(0.3, tmp.set(...st.look).sub(cam.position).dot(fwd)); fx.lens.cInf = st.cInf; fx.grain.seed = f;
  return (<><primitive object={o.root} dispose={null} />{post}</>);
};

const Captions: React.FC = () => {
  const f = useCurrentFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, W, H); capWords(g, CHUNKS, f / FPS, 540, 1500, 80); }, [f]);
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

const GL = { antialias: false, stencil: false, toneMappingExposure: 1.12 } as const;
export const JapanStory: React.FC = () => (
  <AbsoluteFill style={{ background: "#1a1420" }}>
    <ThreeCanvas width={W} height={H} shadows gl={GL} camera={{ fov: 40, near: 0.05, far: 80 }}>
      <Inner />
    </ThreeCanvas>
    <Captions />
    <Audio src={staticFile("japan/mix.wav")} />{/* voice paragraphs + score + SFX, built by scripts/soundtrack-JapanStory.py */}
  </AbsoluteFill>
);
