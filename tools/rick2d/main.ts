// Local look check for bridge/rick2d.ts: a sheet of turns, faces, walk phases and gestures on a flat background
// (http://127.0.0.1:5181 via serve.mjs), or ?close for three chest-up close-ups at the reference's close-up size.
import { drawRick, FACES, GEST, walkPose, Look, Pose , PROP_GRIP, propHands, shakeAt } from "../../src/videos/bridge/rick2d";

const MAN: Look = { top: "#c8282a", topStyle: "zip", hair: "#7c4821", hairStyle: "short", seed: 3 };
const WOMAN: Look = { top: "#2f8a84", topStyle: "vest", accent: "#dfe8e4", buttons: 4, hair: "#6e3f22", hairStyle: "bun", glasses: "cat", seed: 7 };
const KYLE: Look = { top: "#d8302c", topStyle: "shirt", badge: "#f4f1ea", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle" };

const cv = document.getElementById("c") as HTMLCanvasElement, g = cv.getContext("2d")!;
g.fillStyle = "#cfd8de"; g.fillRect(0, 0, cv.width, cv.height);
const cell = (col: number, row: number, lk: Look, po: Pose, label: string, k = 0.36) => {
  g.save(); g.translate(130 + col * 250, 420 + row * 430); g.scale(k, k); drawRick(g, lk, po); g.restore();
  g.fillStyle = "#222"; g.font = "16px sans-serif"; g.textAlign = "center"; g.fillText(label, 130 + col * 250, 440 + row * 430);
};
if (location.search.includes("gturn")) {   // ?gturn: the old lady and Kyle turning, big
  const GR: Look = { top: "#9a7fc4", topStyle: "vest", accent: "#f1e8d6", buttons: 4, hair: "#d9d4cf", hairStyle: "bun", glasses: "round", seed: 7 };
  const KY: Look = { top: "#d8302c", topStyle: "shirt", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle" };
  g.fillStyle = "#e9e4da"; g.fillRect(0, 0, 1800, 2200);
  [0, 0.3, 0.55, 0.8, 1].forEach((t, i) => { for (const [r, lk] of [[0, GR], [1, KY]] as [number, Look][]) { g.save(); g.translate(180 + i * 360, 1050 + r * 1050); g.scale(0.85, 0.85); drawRick(g, lk, { face: "deadpan", turn: t }); g.restore(); } });
} else if (location.search.includes("cast2")) {   // ?cast2: the story cast, big, for side-by-side with the originals
  const L: [Look, Pose][] = [
    [{ top: "#d8302c", topStyle: "shirt", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle", nameTag: "KYLE", patch: "#2f7fd0" }, { face: "talk", turn: 0.1, mouth: 2, prop: { kind: "ticket", hand: -1 }, handL: [-0.3 * 316, -1010 + 0.55 * 316] }],
    [{ top: "#9a7fc4", topStyle: "vest", accent: "#f1e8d6", buttons: 4, hair: "#d9d4cf", hairStyle: "bun", glasses: "round", seed: 7 }, { face: "grin", turn: 0.3 }],
    [{ top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1d2a52" }, mustache: "#3a2418", hair: "#5a3422", seed: 21, belt: "#2a2a30", nameTag: "SECURITY" }, { face: "angry", turn: -0.2 }],
    [{ top: "#f1ede4", topStyle: "vest", accent: "#d8302c", buttons: 3, hat: { kind: "tophat", color: "#f4f1ea", accent: "#2b2a30" }, mustache: "#3a2418", seed: 24 }, { face: "closed", turn: 0.15 }],
  ];
  g.fillStyle = "#e9e4da"; g.fillRect(0, 0, 1800, 2200);
  L.forEach(([lk, po], i) => { g.save(); g.translate(225 + i * 450, 2050); g.scale(1.05, 1.05); drawRick(g, lk, po); g.restore(); });
  // the old lady small (as in the wide shots): she must still read as hair + glasses, not a helmet and a band
  [0, 0.4, -0.45, 0.7].forEach((t, i) => { g.save(); g.translate(150 + i * 140, 330); g.scale(0.22, 0.22); drawRick(g, L[1][0], { face: i % 2 ? "deadpan" : "dots", turn: t }, 1.5); g.restore(); });
  [0, 0.4].forEach((t, i) => { g.save(); g.translate(800 + i * 260, 520); g.scale(0.4, 0.4); drawRick(g, L[1][0], { face: "deadpan", turn: t }, 1.25); g.restore(); });
} else if (location.search.includes("costume")) {   // ?costume: costume details + hats on turned heads
  const L: [Look, Pose][] = [
    [{ top: "#d8302c", topStyle: "shirt", hair: "#8a5228", hairStyle: "side", seed: 11, tmpl: "kyle", nameTag: "KYLE", patch: "#2f7fd0" }, { face: "smug", turn: 0.1 }],
    [{ top: "#e0a12a", topStyle: "shirt", hair: "#6a3a1e", hairStyle: "side", seed: 12, lanyard: "#d8302c", tie: "#2f4f8f" }, { face: "deadpan", turn: -0.2 }],
    [{ top: "#b8323e", topStyle: "plain", quilt: true, belt: "#5a3422", hat: { kind: "peaked", color: "#273a6e", accent: "#1d2a52" }, mustache: "#3a2418", seed: 21 }, { face: "angry", turn: 0.35 }],
    [{ top: "#2f8a5a", topStyle: "zip", hat: { kind: "cap", color: "#f2b33d", accent: "#d9902a" }, hair: "#4a2e1e", seed: 31 }, { face: "grin", turn: 0.55 }],
    [{ top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1d2a52" }, mustache: "#3a2418", hair: "#5a3422", seed: 21, belt: "#2a2a30" }, { face: "deadpan", turn: -0.45 }],
  ];
  L.forEach(([lk, po], i) => { g.save(); g.translate(180 + i * 360, 1500); g.scale(0.8, 0.8); drawRick(g, lk, po); g.restore(); });
} else if (location.search.includes("hatturn")) {   // ?hatturn: hats on turned heads
  const GU: Look = { top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1c1c22" }, mustache: "#3a2418", hair: "#5a3422", seed: 21 };
  const CU: Look = location.search.includes("bowler") ? { top: "#8c3b4a", topStyle: "vest", accent: "#efe6d4", buttons: 3, hat: { kind: "bowler", color: "#2b2a30" }, mustache: "#3a2418", seed: 24 } : { top: "#d9a441", topStyle: "zip", hat: { kind: "flatcap", color: "#6a5a4a", accent: "#4a3e34" }, hair: "#3a2a22", seed: 22 };
  [0, 0.2, 0.35, 0.55, 0.8].forEach((t, i) => { for (const [r, lk] of [[0, GU], [1, CU]] as [number, Look][]) { g.save(); g.translate(180 + i * 360, 1000 + r * 1050); g.scale(0.55, 0.55);
    drawRick(g, lk, { face: "deadpan", turn: t }); g.restore(); g.fillStyle = "#222"; g.font = "28px sans-serif"; g.textAlign = "center"; g.fillText("turn " + t, 180 + i * 360, 1040 + r * 1050); } });
} else if (location.search.includes("shock")) {   // ?shock: the hat flying off at t = 0..40 f, with the tremble
  const HM: Look = { ...MAN, hat: { kind: "bowler", color: "#2b2b30" } };
  [0, 3, 6, 10, 16, 24, 32, 44].forEach((t, i) => { const x = 140 + (i % 4) * 450, y = 1000 + Math.floor(i / 4) * 1050; g.save(); g.translate(x, y); g.scale(0.55, 0.55);
    drawRick(g, HM, { face: "shock", handL: GEST.raise(-1), handR: GEST.raise(1), hatOff: { t, dir: 1 }, jitter: shakeAt(t, 1), shakeLines: true }); g.restore();
    g.fillStyle = "#222"; g.font = "28px sans-serif"; g.textAlign = "center"; g.fillText("t=" + t, x, y + 40); });
} else if (location.search.includes("props")) {   // ?props: each held prop with its grip, sizes from the originals
  const kinds = ["ticket", "phone", "money", "wallet", "camera", "mug", "magnifier", "dynamite", "clipboard", "newspaper", "box"] as const;
  kinds.forEach((kind, i) => { const s = (i % 2 ? -1 : 1) as 1 | -1, both = PROP_GRIP[kind] === "both", x = 120 + (i % 4) * 470, y = 980 + Math.floor(i / 4) * 720;
    g.save(); g.translate(x, y); g.scale(0.5, 0.5);
    drawRick(g, MAN, { face: "smug", ...propHands(kind, s), prop: { kind, hand: both ? 0 : s } }); g.restore();
    g.fillStyle = "#222"; g.font = "28px sans-serif"; g.textAlign = "center"; g.fillText(kind, x, y + 36); });
} else if (location.search.includes("cast")) {   // ?cast: a lineup told apart by head marker + garment colour (P063)
  const cast: [Look, Pose, string][] = [
    [{ top: "#2f4f8f", topStyle: "shirt", hat: { kind: "peaked", color: "#273a6e", accent: "#1c1c22" }, hair: "#5a3422", seed: 21 }, { face: "smug" }, "guard"],
    [{ top: "#d9a441", topStyle: "zip", hat: { kind: "beanie", color: "#5e6066", accent: "#4a4c52" }, hair: "#3a2a22", seed: 22 }, { face: "deadpan" }, "beanie"],
    [{ top: "#e0c45a", topStyle: "plain", hat: { kind: "cap", color: "#d83a32", accent: "#b02a24" }, hair: "#7c4821", seed: 23 }, { face: "dots" }, "cap"],
    [{ top: "#8c3b4a", topStyle: "vest", accent: "#efe6d4", buttons: 3, hat: { kind: "bowler", color: "#2b2a30" }, mustache: "#3a2418", seed: 24 }, { face: "angry" }, "bowler"],
    [{ top: "#2f8a84", topStyle: "zip", hat: { kind: "flatcap", color: "#3d5fa8", accent: "#e8e8f0" }, seed: 25 }, { face: "deadpan" }, "flat cap"],
    [{ top: "#7b5ac9", topStyle: "shirt", hat: { kind: "visor", color: "#2f8a4a", accent: "#2a6b3a" }, hair: "#5a3422", seed: 26 }, { face: "grin" }, "visor"],
    [{ top: "#f08a2c", topStyle: "plain", hat: { kind: "capBack", color: "#f05a28", accent: "#c8441c" }, glasses: "shades", seed: 27 }, { face: "happy" }, "cap back"],
    [{ top: "#5a3a28", topStyle: "vest", accent: "#2f8a84", hat: { kind: "cowboy", color: "#d9c08a", accent: "#7a5030" }, mustache: "#2e1c14", seed: 28 }, { face: "frown" }, "cowboy"],
    [{ top: "#eeeae2", topStyle: "suit", hat: { kind: "tophat", color: "#2a2a30", accent: "#8c3b4a" }, glasses: "round", seed: 29 }, { face: "smug" }, "top hat"],
  ];
  cast.forEach(([lk, po, name], i) => { g.save(); g.translate(130 + (i % 5) * 380, 1000 + Math.floor(i / 5) * 1050); g.scale(0.6, 0.6); drawRick(g, lk, po); g.restore(); g.fillStyle = "#222"; g.font = "28px sans-serif"; g.textAlign = "center"; g.fillText(name, 130 + (i % 5) * 380, 1040 + Math.floor(i / 5) * 1050); });
} else if (location.search.includes("talk")) {   // ?talk: the six talking mouth shapes on a close-up, plus the startle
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
