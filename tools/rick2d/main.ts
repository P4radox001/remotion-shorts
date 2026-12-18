// Local look check for bridge/rick2d.ts: a sheet of turns, faces, walk phases and gestures on a flat background
// (http://127.0.0.1:5181 via serve.mjs), or ?close for three chest-up close-ups at the reference's close-up size.
import { drawRick, FACES, GEST, walkPose, Look, Pose } from "../../src/videos/bridge/rick2d";

const MAN: Look = { top: "#c8282a", topStyle: "zip", hair: "#7c4821", hairStyle: "short", seed: 3 };
const WOMAN: Look = { top: "#2f8a84", topStyle: "vest", accent: "#dfe8e4", buttons: 4, hair: "#6e3f22", hairStyle: "bun", glasses: "cat", seed: 7 };
const KYLE: Look = { top: "#d8302c", topStyle: "shirt", badge: "#f4f1ea", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle" };

const cv = document.getElementById("c") as HTMLCanvasElement, g = cv.getContext("2d")!;
g.fillStyle = "#cfd8de"; g.fillRect(0, 0, cv.width, cv.height);
const cell = (col: number, row: number, lk: Look, po: Pose, label: string, k = 0.36) => {
  g.save(); g.translate(130 + col * 250, 420 + row * 430); g.scale(k, k); drawRick(g, lk, po); g.restore();
  g.fillStyle = "#222"; g.font = "16px sans-serif"; g.textAlign = "center"; g.fillText(label, 130 + col * 250, 440 + row * 430);
};
if (location.search.includes("talk")) {   // ?talk: the six talking mouth shapes on a close-up, plus the startle
  for (let m = 0; m < 6; m++) { g.save(); g.translate(150 + (m % 3) * 600, 1000 + Math.floor(m / 3) * 900); g.scale(1.2, 1.2); g.translate(0, 300); drawRick(g, MAN, { face: "angry", mouth: m }); g.restore(); }
} else if (location.search.includes("turn")) {   // ?turn: the two-shot poses (3/4 views) big, to inspect the head outline
  ([[WOMAN, { face: "talk", turn: 0.45, handR: GEST.raise(1) }], [MAN, { face: "smug", turn: -0.45, handL: GEST.hip(-1) }], [MAN, { face: "deadpan", turn: 0.45 }]] as [Look, Pose][]).forEach(([lk, po], i) => {
    g.save(); g.translate(300 + i * 600, 1900); g.scale(1.55, 1.55); g.translate(0, 300); drawRick(g, lk, po); g.restore();
  });
} else if (location.search.includes("close")) {
  ([[KYLE, { face: "talk", turn: 0.1 }], [MAN, { face: "shock" }], [WOMAN, { face: "talk", turn: 0.25 }]] as [Look, Pose][]).forEach(([lk, po], i) => {
    g.save(); g.translate(300 + i * 600, 1900); g.scale(1.55, 1.55); g.translate(0, 300); drawRick(g, lk, po); g.restore();
  });
} else {
  [-1, -0.5, 0, 0.5, 1].forEach((t, i) => cell(i, 0, MAN, { turn: t, face: "deadpan", handR: i === 2 ? GEST.hip(1) : null }, `turn ${t}`));
  cell(5, 0, MAN, { back: true }, "back"); cell(6, 0, WOMAN, { back: true, ...walkPose(0.2, 0) }, "back walk");
  FACES.forEach((f, i) => cell(i % 7, 1 + Math.floor(i / 7), i % 2 ? WOMAN : KYLE, { face: f, turn: 0.15 * Math.sin(i) }, f));
  [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75].forEach((p, i) => cell(i, 3, MAN, { ...walkPose(p, 1), face: "deadpan" }, `walk ${p}`));
  (["hip", "point", "raise", "chin", "shrug", "present", "holdUp"] as const).forEach((n, i) =>
    cell(i, 4, KYLE, { face: n === "point" ? "talk" : "smug", turn: 0.2, handR: GEST[n](1), handL: n === "shrug" ? GEST.shrug(-1) : null }, n));
}
