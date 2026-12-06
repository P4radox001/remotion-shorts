// Market/heist cast in the white-face style (used with the creator's permission, per the user): pale egg heads, hair caps
// with comb lines, thin lines, short bean bodies. Built from person() so the toon kit draws them; override as needed.
import { Outfit } from "./toon";
import { person } from "./people";

const LOOK: Partial<Outfit> = {
  skin: "#f8f5f0", hairLines: true,   // base round head: theirs is near-circular with a slight tilt, not wide
  faceK: 1.1, inkK: 0.8, armW: 3, legW: 3.2, faceStyle: "dots", matte: true, browK: 1.0,   // outline ~4 % of head width, bold brows (measured on their hair-style grid)
  limbs: { arm: "#271c22", leg: "#3a2224" }, armOut: -3,   // solid stick limbs hugging the body, dark brown legs (their 38-pose sheet)
  glasses: undefined, cheeks: false, freckles: false, beard: undefined, dress: undefined, moustache: undefined,
};
const mk = (seed: number, over: Partial<Outfit>): Outfit => {
  const o = person(seed, { ...LOOK, ...over });
  return { ...o, body: { ...o.body, torso: 0.95, legs: 1.4 } };
};

export const MARKET_CAST: Record<string, Outfit> = {
  suitMan: mk(9, { build: "adult", hairStyle: "side", hair: "#1e1a22", top: "suit", jacket: "#2f4f8f", pants: "#2a3550", tie: "#d6302a", square: "#f2c230" }),
  teller: mk(4, { build: "adult", hairStyle: "bob", hair: "#8a5a34", top: "shirt", jacket: "#3fa8a0", pants: "#2e3a52", glasses: "round" }),
  auntie: mk(6, { build: "adult", hairStyle: "bun", hair: "#b8b8bc", top: "tee", jacket: "#3fb0b0", pattern: "dots", patternCol: "#f2c230", skirt: "#8a4a2a", topCol: undefined }),
  boy: mk(12, { build: "kid", hairStyle: "side", hair: "#8a5a34", top: "tee", jacket: "#f08a3a", pattern: "stripes", patternCol: "#f6e8d2", pants: "#3b3f52", topCol: undefined }),
  sabaiLady: mk(21, { build: "adult", hairStyle: "bun", hair: "#1e1a22", top: "sabai", jacket: "#3fa070", topCol: "#e0607a", skirt: "#3f5fa8" }),
  waterMan: mk(33, { build: "adult", hairStyle: "side", hair: "#1e1a22", top: "shirt", jacket: "#3a5a8a", pants: "#4a3a30", moustache: "#1e1a22" }),
};
