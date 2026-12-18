// Local look check for bridge/rick2d.ts: a sheet of turns, faces, walk phases and gestures on a flat background.
// build: npx esbuild tools/rick2d/main.ts --bundle --outfile=tools/rick2d/out.js  then open tools/rick2d/index.html
import { drawRick, FACES, GEST, walkPose, Look, Pose } from "../../src/videos/bridge/rick2d";

const MAN: Look = { top: "#c8282a", topStyle: "zip", hair: "#7c4821", hairStyle: "short" };
const WOMAN: Look = { top: "#2f8a84", topStyle: "vest", accent: "#dfe8e4", buttons: 4, hair: "#6e3f22", hairStyle: "bun", glasses: "cat" };
const KYLE: Look = { top: "#d8302c", topStyle: "shirt", badge: "#f4f1ea", hair: "#8a5228", hairStyle: "side" };

const cv = document.getElementById("c") as HTMLCanvasElement, g = cv.getContext("2d")!;
g.fillStyle = "#cfd8de"; g.fillRect(0, 0, cv.width, cv.height);
const cell = (col: number, row: number, lk: Look, po: Pose, label: string, k = 0.36) => {
  g.save(); g.translate(130 + col * 250, 420 + row * 430); g.scale(k, k); drawRick(g, lk, po); g.restore();
  g.fillStyle = "#222"; g.font = "16px sans-serif"; g.textAlign = "center"; g.fillText(label, 130 + col * 250, 440 + row * 430);
};
// row 0: turns
[-1, -0.6, -0.3, 0, 0.3, 0.6, 1].forEach((t, i) => cell(i, 0, MAN, { turn: t, face: "deadpan", handR: i === 3 ? GEST.hip(1) : null }, `turn ${t}`));
// row 1-2: faces (head close)
FACES.forEach((f, i) => cell(i % 7, 1 + Math.floor(i / 7), i % 2 ? WOMAN : KYLE, { face: f, turn: 0.15 * Math.sin(i) }, f));
// row 3: side walk phases
[0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75].forEach((p, i) => cell(i, 3, MAN, { ...walkPose(p, 1), face: "deadpan" }, `walk ${p}`));
// row 4: gestures
(["hip", "point", "raise", "chin", "shrug", "present", "holdUp"] as const).forEach((n, i) =>
  cell(i, 4, KYLE, { face: n === "point" ? "talk" : "smug", turn: 0.2, handR: GEST[n](1), handL: n === "shrug" ? GEST.shrug(-1) : null }, n));
