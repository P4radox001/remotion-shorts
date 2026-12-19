// Our own cast for the rick2d figures (designed 2026-12-19 on the measured base figure; names, haircuts, hats and
// outfits are ours). Haircuts picked by the user from the options board (study/hair_options_v2.jpg):
// Dale B (side part), Ollie A (swoop), Sid C (spikes), Mr. Hollis C (comb-over). Lou keeps his beanie.
import type { Look } from "./rick2d";

export type CastName = "dale" | "ollie" | "lou" | "sid" | "hollis";

export const RICK_CAST: Record<CastName, { name: string; who: string; look: Look }> = {
  dale: {
    name: "Dale", who: "average build - dry, unbothered",
    look: { top: "#d9a53a", topStyle: "shirt", accent: "#f3ead8", buttons: 3, hairStyle: "bald", cut: "part", hairVol: 0.03, hair: "#3d2a20", seed: 3 },
  },
  ollie: {
    name: "Ollie", who: "slim - anxious overthinker",
    look: { top: "#2f8f8a", topStyle: "vest", accent: "#f3ead8", hairStyle: "bald", cut: "swoop", hair: "#c4662d", glasses: "round", seed: 5, build: "slim" },
  },
  lou: {
    name: "Lou", who: "heavy - calm gentle giant",
    look: { top: "#6b7a3a", topStyle: "zip", accent: "#3e4622", hairStyle: "bald", hat: { kind: "beanie", color: "#7a2a35" }, seed: 7, build: "heavy" },
  },
  sid: {
    name: "Sid", who: "tall - loud show-off",
    look: { top: "#c8423a", topStyle: "zip", accent: "#f6f2ea", hairStyle: "bald", cut: "spiky", hairVol: 0.03, hair: "#1f1a1a", seed: 9, build: "tall" },
  },
  hollis: {
    name: "Mr. Hollis", who: "long torso - grumpy shopkeeper",
    look: { top: "#2f3e6b", topStyle: "vest", accent: "#e9e2d2", tie: "#8a2b2b", hairStyle: "bald", cut: "combover", hair: "#9a9590", mustache: "#8f8a84", seed: 11, build: "long" },
  },
};
