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
    look: { eyes: "b", top: "#6b7a3a", topStyle: "zip", accent: "#3e4622", hairStyle: "bald", hat: { kind: "beanie", color: "#7a2a35" }, seed: 7, build: "heavy" },
  },
  hollis: {
    name: "Mr. Hollis", who: "long torso - grumpy shopkeeper",
    look: { eyes: "b", top: "#2f3e6b", topStyle: "vest", accent: "#e9e2d2", tie: "#8a2b2b", hairStyle: "bald", cut: "sides", hair: "#9a9590", mustache: "#8f8a84", seed: 11, build: "long" },
  },
};
