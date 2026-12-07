// Character kit (engine piece): person(seed) builds a deterministic random character from the toon kit (hair style,
// hair colour, skin tone, clothing top, colours, face extras, build), so crowds and new casts never repeat one look.
// Override anything: person(7, { hairStyle: "bun", glasses: "round" }).
import { Outfit, HAIR_STYLES, TOPS, HairStyle, Top, shade } from "./toon";

const rr = (seed: number, k: number) => { const x = Math.sin(seed * 91.7 + k * 47.3 + 3.1) * 43758.5453; return x - Math.floor(x); };
const pick = <T,>(a: readonly T[], seed: number, k: number) => a[Math.floor(rr(seed, k) * a.length) % a.length];

export const SKIN_TONES = ["#ffe2c2", "#f5c9a0", "#ecd0b6", "#d9a77c", "#b97a52", "#8a5a3a"];
export const HAIR_COLS = ["#1e1a22", "#2e2230", "#3a2a22", "#5a3b2a", "#8a5a34", "#c8963e", "#e0c070", "#b0442e", "#9a9aa0", "#e6e6ea", "#3f6fb5"];
export const COATS = ["#e0703a", "#3f6fb5", "#8c3b4a", "#5d7a3a", "#2f5f6a", "#7b5ac9", "#d9a441", "#c25a7a", "#4a8a8a", "#a8433a", "#5a6a8a", "#e8c45a"];
const SUITS = ["#2e3a52", "#45454e", "#5a4636", "#3a4a3a"];
const PANTS = ["#3b3f52", "#2e3a52", "#4a3a30", "#5d6282", "#3a4a3a", "#6a5a4a"];
const SHOES = ["#4a3426", "#2a2230", "#7a4a2a", "#f4f1ea", "#a8433a"];
const ACCENTS = ["#f3ead8", "#ffd84a", "#e0453c", "#4a8ac0", "#8ac07a", "#f0a0c0"];
const LONGISH: HairStyle[] = ["bob", "long", "ponytail", "bun", "pigtails", "wavy"];

/** Ricks-like construction on top of any person(): white head, small close eyes + short thick brows (faceStyle "ricks"),
 *  narrow bean torso, long legs, thin plain ink-stroke limbs with dot hands (no tube limbs) */
/** no curly / afro hair in the new cast look: swap them for a smooth side part */
const noCurls = (o: Outfit): Outfit => (o.hairStyle === "curly" || o.hairStyle === "afro" ? { ...o, hairStyle: "side" } : o);

export const ricksLook = (o: Outfit, over: Partial<Outfit> = {}): Outfit => ({
  ...noCurls(o), sideHair: true, skin: "#fbf3e6", faceStyle: "ricks", cheeks: false, freckles: false, faceK: 1, browK: 1,
  limbs: undefined, arms: "#241726", armW: 4, legW: 4.2, inkK: 0.72,   // reference outline ~3.5 % of head width
  body: { torso: 1.0, legs: 1.6, tw: 0.7, egg: 0.14 }, ...over,
});

/** Ricks-style light and detail only, on our own character (face and body stay ours): rim lines, clothes that wrap
 *  round the body when turning, hair strands, nub feet, no round gloss, thinner outline */
export const ricksLight = (o: Outfit, over: Partial<Outfit> = {}): Outfit => ({ ...noCurls(o), lightStyle: "ricks", sideHair: true, inkK: 0.8, ...over });

export const person = (seed: number, over: Partial<Outfit> = {}): Outfit => {
  const kid = rr(seed, 1) < 0.12, stout = !kid && rr(seed, 2) < 0.2;
  const hairStyle: HairStyle = over.hairStyle ?? pick(HAIR_STYLES, seed, 3);
  const old = !kid && rr(seed, 4) < 0.18;
  const hair = old ? pick(["#9a9aa0", "#e6e6ea", "#c8c8cc"], seed, 5) : pick(HAIR_COLS.slice(0, 8), seed, 5) ;
  const tops: Top[] = kid ? ["tee", "hoodie", "sweater", "school"] : TOPS;
  const top: Top = over.top ?? pick(tops, seed, 6);
  const coat = pick(COATS, seed, 7);
  let jacket = coat, pants = pick(PANTS, seed, 8), topCol: string | undefined = pick(ACCENTS, seed, 9);
  if (top === "doctor") { jacket = "#f4f6f8"; topCol = pick(["#7fb0d8", "#8ac0a0", "#c8a0d8"], seed, 9); }
  else if (top === "school") { jacket = "#f4f1ea"; pants = "#2e3a52"; topCol = pick(["#2b3f7a", "#3a5a3a", "#6a2a3a"], seed, 9); }
  else if (top === "suit") { jacket = pick(SUITS, seed, 7); pants = jacket; }
  else if (top === "apron") topCol = pick(["#f3ead8", "#c8463a", "#3f6fb5", "#5d7a3a"], seed, 9);
  const dress = !kid && LONGISH.includes(hairStyle) && rr(seed, 10) < 0.25 && top !== "suit" && top !== "doctor" ? pick(COATS, seed, 11) : undefined;
  const o: Outfit = {
    jacket, pants, boots: pick(SHOES, seed, 12), hat: "hair", hair, hairStyle, top, topCol, dress, skin: pick(SKIN_TONES, seed, 13),
    build: kid ? "kid" : stout ? "stout" : "adult",
    arms: "#1e1820", armW: 5.2, inkK: 1.25, limbs: { arm: "#3a2b30", leg: "#3a2b30" },   // dark tubes: ink rim + a slightly lighter core (reference look)
    faceK: 1.2 + 0.15 * rr(seed, 14), browK: 0.85 + 0.3 * rr(seed, 15),
    body: kid ? undefined : { torso: 1.05 + 0.15 * rr(seed, 16), legs: 1.3 + 0.2 * rr(seed, 17), egg: 0.1 + 0.12 * rr(seed, 18) },
    glasses: rr(seed, 19) < 0.25 ? pick(["round", "square", "shades"] as const, seed, 20) : undefined,
    beard: !kid && !dress && rr(seed, 21) < (old ? 0.4 : 0.15) ? shade(hair, 0.95) : undefined,
    freckles: rr(seed, 22) < 0.15, cheeks: rr(seed, 23) < 0.25,
  };
  return { ...o, ...over };
};
