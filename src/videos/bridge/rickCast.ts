// Our own cast for the rick2d figures (designed 2026-12-19 on the measured base figure; names, haircuts, hats and
// outfits are ours). Haircuts as on the hair sheet the user picked (study/work/hair_before.png): Dale crop,
// Ollie swoop, Mr. Hollis sides. Lou keeps his beanie. Faces: style b, front hairline raised 0.07 W (user, 2026-12-20).
import type { Look } from "./rick2d";

export type CastName = "dale" | "ollie" | "lou" | "hollis";   // Sid (tall) removed by the user, 2026-12-20

export const RICK_CAST: Record<CastName, { name: string; who: string; look: Look }> = {
  dale: {
    name: "Dale", who: "average build - dry, unbothered",
    look: { eyes: "b", hairUp: 0.07, top: "#d9a53a", topStyle: "shirt", accent: "#f3ead8", buttons: 3, hairStyle: "bald", cut: "crop", hair: "#3d2a20", seed: 3 },
  },
  ollie: {
    name: "Ollie", who: "slim - anxious overthinker",
    look: { eyes: "b", hairUp: 0.07, top: "#2f8f8a", topStyle: "vest", accent: "#f3ead8", hairStyle: "bald", cut: "swoop", hair: "#c4662d", glasses: "round", seed: 5, build: "slim" },
  },
  lou: {
    name: "Lou", who: "heavy - calm gentle giant",
    look: { eyes: "b", top: "#6b7a3a", topStyle: "zip", accent: "#3e4622", hairStyle: "bald", hat: { kind: "beanie", color: "#7a2a35" }, cut: "crop", hair: "#7a4a2a", seed: 7, build: "heavy" },
  },
  hollis: {
    name: "Mr. Hollis", who: "long torso - grumpy shopkeeper",
    look: { eyes: "b", top: "#2f3e6b", topStyle: "vest", accent: "#e9e2d2", tie: "#8a2b2b", hairStyle: "bald", cut: "sides", hair: "#9a9590", mustache: "#8f8a84", seed: 11, build: "long" },
  },
};

/** story outfits for "The Umbrella That Always Came Back" (our own story, study/scripts/umbrella_script.md) */
export const UMBRELLA_LOOKS: Record<string, Look> = {
  hollisShop: { ...RICK_CAST.hollis.look, apron: "#8c6a48" },                                         // canvas shop apron over the vest and tie
  olliePJ: { ...RICK_CAST.ollie.look, top: "#9fc0e6", topStyle: "stripes", accent: "#f4f7fb", hat: { kind: "nightcap", color: "#9fc0e6", accent: "#f4f7fb" } },   // striped pyjamas, nightcap
  oldMan: { eyes: "b", top: "#a5865f", topStyle: "zip", accent: "#7d6343", hairStyle: "bald", cut: "sides", hair: "#e7e3dc", mustache: "#ece8e1", glasses: "round", seed: 17, build: "small" },   // shot 12: the old man the umbrella walks home
  customer: { eyes: "b", top: "#3f6e9e", topStyle: "zip", accent: "#2c4f74", hairStyle: "bald", hat: { kind: "flatcap", color: "#6b6460" }, cut: "crop", hair: "#4a3a30", mustache: "#5a4a3e", seed: 13, build: "slim" },   // a rainy-morning customer
};
