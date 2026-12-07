// Mood lighting presets for 3D rooms (engine piece): one call switches the grade, the two-tone shadow fill, the
// hemisphere fill and the key-lamp colour together, so a story can go normal -> lonely -> eerie on a beat.
import * as THREE from "three";
import { GradeEffect, GradeParams, GRADE_ROOM } from "./grade";
import { SHADE_FILL } from "./look3d";

export type Mood = {
  grade: GradeParams;
  fill: [number, number, number];            // two-tone shadow colour (SHADE_FILL)
  hemi: [string, string, number];            // sky, ground, intensity
  lamp: string;                              // key lamp colour
  lampK: number;                             // key lamp intensity multiplier
};
export const MOODS = {
  /** warm lamps, cool violet shadows (MotionDemo3D's look) */
  normal: { grade: GRADE_ROOM, fill: [0.46, 0.43, 0.7], hemi: ["#b8c8ea", "#5a4a44", 1.7], lamp: "#ffd9a0", lampK: 1 },
  /** bright modern office (Office bright): white panel light, near-neutral shadows so white walls stay white */
  office: { grade: { ...GRADE_ROOM, ky: [0.035, 0.14, 0.32, 0.55, 0.74, 0.89, 1], sat: [1.18, 1.32, 1.12] }, fill: [0.66, 0.66, 0.74], hemi: ["#eef2fa", "#8a8278", 1.9], lamp: "#fff0dc", lampK: 0.9 },
  /** flat, cool green-cyan, less colour: an office where nothing happens */
  lonely: {
    grade: { ky: [0.04, 0.16, 0.33, 0.51, 0.68, 0.83, 0.97], sat: [0.8, 0.82, 0.85], tintS: [0.01, -0.02], tintM: [0.004, -0.012], tintH: [0, -0.004], vig: [0.22, 0.45] },
    fill: [0.42, 0.56, 0.58], hemi: ["#c8e0d8", "#4a5a50", 1.5], lamp: "#e8f0d8", lampK: 0.75,
  },
  /** dark blue room, one warm bulb: something is wrong */
  eerie: {
    grade: { ky: [0.02, 0.07, 0.2, 0.42, 0.66, 0.85, 1], sat: [1.15, 1.1, 1.0], tintS: [0.05, -0.01], tintM: [0.015, -0.005], tintH: [-0.02, 0.02], vig: [0.3, 0.32] },
    fill: [0.2, 0.24, 0.55], hemi: ["#3a4a90", "#141020", 0.55], lamp: "#ffb060", lampK: 1.1,
  },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const mixGrade = (a: GradeParams, b: GradeParams, t: number): GradeParams => ({
  ky: mix(a.ky, b.ky, t), sat: mix(a.sat, b.sat, t) as GradeParams["sat"], tintS: mix(a.tintS, b.tintS, t) as GradeParams["tintS"],
  tintM: mix(a.tintM, b.tintM, t) as GradeParams["tintM"], tintH: mix(a.tintH, b.tintH, t) as GradeParams["tintH"], vig: mix(a.vig, b.vig, t) as GradeParams["vig"],
});
const ca = new THREE.Color(), cb = new THREE.Color();
/** apply mood `a`, blended toward `b` by t (0..1). Pass whatever the scene has; lamp intensity = base * lampK. */
export const applyMood = (o: { grade?: GradeEffect; hemi?: THREE.HemisphereLight; lamp?: THREE.Light; lampBase?: number },
  a: MoodName, b: MoodName = a, t = 0) => {
  const A = MOODS[a] as Mood, B = MOODS[b] as Mood;
  SHADE_FILL.value.set(...(mix(A.fill, B.fill, t) as [number, number, number]));
  o.grade?.set(mixGrade(A.grade, B.grade, t));
  if (o.hemi) { o.hemi.color.copy(ca.set(A.hemi[0]).lerp(cb.set(B.hemi[0]), t)); o.hemi.groundColor.copy(ca.set(A.hemi[1]).lerp(cb.set(B.hemi[1]), t)); o.hemi.intensity = A.hemi[2] + (B.hemi[2] - A.hemi[2]) * t; }
  if (o.lamp) { o.lamp.color.copy(ca.set(A.lamp).lerp(cb.set(B.lamp), t)); if (o.lampBase !== undefined) o.lamp.intensity = o.lampBase * (A.lampK + (B.lampK - A.lampK) * t); }
};
